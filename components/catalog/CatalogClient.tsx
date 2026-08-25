'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import {
  formatNutrientValue,
  getDailyNeedsSummary,
  getNutrientDailyProgress,
  hasMissingNutrition,
  normalizeImagePath,
  parseNutrient,
} from '@/lib/nutrition';
import { compressImageToDataUrl } from '@/lib/userStore';
import type {
  CategoriesData,
  DishItem,
  IngredientItem,
  MealItem,
  NutritionNeedsItem,
} from '@/lib/types';
import { useTopBar } from '@/components/layout/TopBarContext';
import { useUserData } from '@/components/providers/UserDataProvider';
import { useToast } from '@/components/ui/ToastProvider';
import IngredientModal from '@/components/catalog/IngredientModal';
import DishModal from '@/components/catalog/DishModal';
import MealModal from '@/components/catalog/MealModal';
import CategoryModal from '@/components/catalog/CategoryModal';
import CategoryPickerDropdown from '@/components/catalog/CategoryPickerDropdown';

type CatalogTab = 'ingredient' | 'dish' | 'meal';

type DetailItem = (IngredientItem | DishItem | MealItem) & {
  is_custom?: boolean;
  is_user_edited?: boolean;
  name_vn?: string;
  name_en?: string;
  category?: string;
  img_path?: string;
  dishes?: { id: string | number; amount_g: number }[];
};

export interface CatalogInitialData {
  baseIngredients: IngredientItem[];
  baseDishes: DishItem[];
  categories: CategoriesData;
  categoryImages: Record<string, string>;
  needs: NutritionNeedsItem[];
  isDevMode: boolean;
}

const CATALOG_TABS = [
  { id: 'ingredient', label: 'Nguyên liệu' },
  { id: 'dish', label: 'Món ăn' },
  { id: 'meal', label: 'Bữa ăn' },
];

const EXCLUDED_DETAIL_KEYS = new Set([
  'id',
  'name',
  'name_vn',
  'name_en',
  'category',
  'img_path',
  'is_custom',
  'is_user_edited',
  'ingredients',
  'dishes',
  'time_of_day',
]);

const PAGE_SIZE = 60;

function formatTargetNumber(val: number): string {
  if (val >= 100) return Math.round(val).toString();
  return Number(val.toFixed(1)).toString();
}

export default function CatalogClient({ initialData }: { initialData: CatalogInitialData }) {
  const { showToast } = useToast();
  const { setConfig } = useTopBar();
  const {
    workspace,
    toggleFamiliarIngredient,
    toggleFamiliarDish,
    setCustomIngredients,
    setCustomDishes,
    upsertIngredientOverride,
    upsertDishOverride,
    setMeals,
  } = useUserData();

  const isDevMode = initialData.isDevMode;

  const [activeTab, setActiveTab] = useState<CatalogTab>('ingredient');
  const [baseIngredients, setBaseIngredients] = useState<IngredientItem[]>(
    initialData.baseIngredients
  );
  const [baseDishes, setBaseDishes] = useState<DishItem[]>(initialData.baseDishes);
  const [categories, setCategories] = useState<CategoriesData>(initialData.categories);
  const [needsDatabase] = useState<NutritionNeedsItem[]>(initialData.needs);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [onlyFamiliar, setOnlyFamiliar] = useState(false);
  const [onlyMissingNutrition, setOnlyMissingNutrition] = useState(false);
  const [selectedId, setSelectedId] = useState<string | number | null>(
    initialData.baseIngredients.find((i) => Boolean(i.img_path))?.id ??
      initialData.baseIngredients[0]?.id ??
      null
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [imgVersions, setImgVersions] = useState<Record<string, number>>({});
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [editMode, setEditMode] = useState(false);

  // Image focus & paste state
  const [imgFocused, setImgFocused] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [optimisticPreview, setOptimisticPreview] = useState<string | null>(null);
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Modal states
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [dishModalOpen, setDishModalOpen] = useState(false);
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DetailItem | null>(null);

  // Merged ingredients & dishes (official DB + user local overrides + user custom items)
  const ingredients = useMemo<DetailItem[]>(() => {
    const mergedOfficial = baseIngredients.map((item) => {
      const override = workspace.ingredientOverrides[String(item.id)];
      return override
        ? { ...item, ...override, is_custom: false, is_user_edited: true }
        : { ...item, is_custom: false, is_user_edited: false };
    });
    const customList = workspace.customIngredients.map((item) => ({
      ...item,
      is_custom: true,
      is_user_edited: false,
    }));
    return [...customList, ...mergedOfficial];
  }, [baseIngredients, workspace.ingredientOverrides, workspace.customIngredients]);

  const dishes = useMemo<DetailItem[]>(() => {
    const mergedOfficial = baseDishes.map((item) => {
      const override = workspace.dishOverrides[String(item.id)];
      return override
        ? { ...item, ...override, is_custom: false, is_user_edited: true }
        : { ...item, is_custom: false, is_user_edited: false };
    });
    const customList = workspace.customDishes.map((item) => ({
      ...item,
      is_custom: true,
      is_user_edited: false,
    }));
    return [...customList, ...mergedOfficial];
  }, [baseDishes, workspace.dishOverrides, workspace.customDishes]);

  const meals = workspace.meals;
  const activeProfile = workspace.profile;

  const selectedItem = useMemo<DetailItem | null>(() => {
    if (selectedId === null) return null;
    if (activeTab === 'ingredient') {
      return ingredients.find((i) => String(i.id) === String(selectedId)) ?? null;
    }
    if (activeTab === 'dish') {
      return dishes.find((d) => String(d.id) === String(selectedId)) ?? null;
    }
    const foundMeal = meals.find((m) => String(m.id) === String(selectedId));
    if (!foundMeal) return null;
    return {
      ...foundMeal,
      is_custom: true,
      category: 'Bữa ăn',
      name_vn: foundMeal.name,
      name_en: `Thời điểm: ${foundMeal.time_of_day}`,
    };
  }, [activeTab, selectedId, ingredients, dishes, meals]);

  const switchTab = useCallback(
    (tabId: string) => {
      const next = tabId as CatalogTab;
      setActiveTab(next);
      setSearch('');
      setCategoryFilter('');
      setOnlyFamiliar(false);
      setOnlyMissingNutrition(false);
      setVisibleCount(PAGE_SIZE);
      setImgFocused(false);
      setOptimisticPreview(null);
      if (next === 'ingredient') {
        setSelectedId(ingredients[0]?.id ?? null);
      } else if (next === 'dish') {
        setSelectedId(dishes[0]?.id ?? null);
      } else {
        setSelectedId(meals[0]?.id ?? null);
      }
    },
    [ingredients, dishes, meals]
  );

  useEffect(() => {
    setConfig({
      tabs: CATALOG_TABS,
      activeTab,
      onSelect: switchTab,
    });
    return () => setConfig(null);
  }, [activeTab, setConfig, switchTab]);

  const reloadOfficialData = useCallback(async () => {
    try {
      const [ingsData, dishesData, catsData] = await Promise.all([
        api.get<IngredientItem[]>('/ingredients'),
        api.get<DishItem[]>('/dishes'),
        api.get<CategoriesData>('/categories'),
      ]);
      setBaseIngredients(ingsData.map((i) => ({ ...i, is_custom: false })));
      setBaseDishes(dishesData.map((d) => ({ ...d, is_custom: false })));
      setCategories(catsData);
    } catch (error) {
      console.error('Error reloading official data:', error);
      showToast('Không thể tải lại dữ liệu gốc', 'danger');
    }
  }, [showToast]);

  const dailyNeedsSummary = useMemo(
    () => getDailyNeedsSummary(activeProfile, needsDatabase),
    [activeProfile, needsDatabase]
  );

  const familiarIngSet = useMemo(
    () => new Set(workspace.familiarIngredientIds.map(String)),
    [workspace.familiarIngredientIds]
  );
  const familiarDishSet = useMemo(
    () => new Set(workspace.familiarDishIds.map(String)),
    [workspace.familiarDishIds]
  );

  const familiarCount =
    activeTab === 'ingredient'
      ? familiarIngSet.size
      : activeTab === 'dish'
        ? familiarDishSet.size
        : 0;

  const missingNutritionCount = useMemo(() => {
    const list = activeTab === 'ingredient' ? ingredients : activeTab === 'dish' ? dishes : [];
    return list.filter((item) => hasMissingNutrition(item)).length;
  }, [activeTab, ingredients, dishes]);

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = activeTab === 'ingredient' ? ingredients : activeTab === 'dish' ? dishes : [];
    const famSet = activeTab === 'ingredient' ? familiarIngSet : familiarDishSet;
    return list.filter((item) => {
      if (onlyFamiliar && !famSet.has(String(item.id))) return false;
      if (onlyMissingNutrition && !hasMissingNutrition(item)) return false;
      const matchesSearch =
        !q ||
        (item.name_vn && item.name_vn.toLowerCase().includes(q)) ||
        (item.name_en && item.name_en.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q));
      const matchesCat = !categoryFilter || item.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [
    activeTab,
    ingredients,
    dishes,
    familiarIngSet,
    familiarDishSet,
    onlyFamiliar,
    search,
    categoryFilter,
    onlyMissingNutrition,
  ]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, categoryFilter, activeTab, onlyMissingNutrition, onlyFamiliar]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || visibleCount >= filteredItems.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredItems.length));
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, filteredItems.length]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  // Shared image save handler: Dev mode writes to official public/ + data/; User mode saves compressed dataURL to local profile
  const saveImageFile = useCallback(
    async (file: File, source: 'paste' | 'upload') => {
      if (!selectedItem || !editMode) return;

      const uploadType: 'dish' | 'ingredient' | 'meal' =
        activeTab === 'dish' ? 'dish' : activeTab === 'meal' ? 'meal' : 'ingredient';
      const targetId = selectedItem.id;
      const isCustom = Boolean(selectedItem.is_custom);

      const previewUrl = URL.createObjectURL(file);
      setOptimisticPreview(previewUrl);
      setUploadingImage(true);

      try {
        // Developer mode updating official ingredient or dish
        if (isDevMode && uploadType !== 'meal' && !isCustom) {
          const res = await api.uploadImage(file, uploadType, targetId);
          if (res.status !== 'success' || !res.img_path) {
            throw new Error(res.message || 'Upload failed');
          }

          await api.post('/update_item', {
            id: targetId,
            type: uploadType,
            is_custom: false,
            fields: { img_path: res.img_path },
          });

          const newPath = res.img_path;
          const version = Date.now();
          const key = `${uploadType}-${targetId}`;

          setImgVersions((prev) => ({ ...prev, [key]: version }));
          setBrokenImages((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });

          if (uploadType === 'dish') {
            setBaseDishes((prev) =>
              prev.map((d) =>
                String(d.id) === String(targetId) ? { ...d, img_path: newPath } : d
              )
            );
          } else {
            setBaseIngredients((prev) =>
              prev.map((i) =>
                String(i.id) === String(targetId) ? { ...i, img_path: newPath } : i
              )
            );
          }

          showToast(
            source === 'paste'
              ? 'Đã dán và lưu ảnh vào cơ sở dữ liệu gốc!'
              : 'Đã cập nhật ảnh vào cơ sở dữ liệu gốc!'
          );
          return;
        }

        // User mode (or Meal / custom user item): compress and store locally inside user profile workspace
        const dataUrl = await compressImageToDataUrl(file, 480);
        const key = `${uploadType}-${targetId}`;
        setBrokenImages((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });

        if (uploadType === 'meal') {
          setMeals(
            meals.map((m) => (String(m.id) === String(targetId) ? { ...m, img_path: dataUrl } : m))
          );
        } else if (uploadType === 'ingredient') {
          if (isCustom) {
            setCustomIngredients(
              workspace.customIngredients.map((i) =>
                String(i.id) === String(targetId) ? { ...i, img_path: dataUrl } : i
              )
            );
          } else {
            upsertIngredientOverride(targetId, { img_path: dataUrl });
          }
        } else {
          if (isCustom) {
            setCustomDishes(
              workspace.customDishes.map((d) =>
                String(d.id) === String(targetId) ? { ...d, img_path: dataUrl } : d
              )
            );
          } else {
            upsertDishOverride(targetId, { img_path: dataUrl });
          }
        }

        showToast(
          source === 'paste'
            ? 'Đã dán ảnh vào hồ sơ cá nhân của bạn!'
            : 'Đã lưu ảnh vào hồ sơ cá nhân của bạn!'
        );
      } catch (err) {
        console.error(err);
        showToast('Không thể lưu ảnh. Vui lòng thử lại.', 'danger');
      } finally {
        setUploadingImage(false);
        setOptimisticPreview(null);
        URL.revokeObjectURL(previewUrl);
      }
    },
    [
      activeTab,
      editMode,
      isDevMode,
      meals,
      selectedItem,
      setCustomDishes,
      setCustomIngredients,
      setMeals,
      showToast,
      upsertDishOverride,
      upsertIngredientOverride,
      workspace.customDishes,
      workspace.customIngredients,
    ]
  );

  // Listen for clipboard paste when Edit Mode is ON and the detail image is focused
  useEffect(() => {
    if (!editMode || !imgFocused || !selectedItem) return;

    const handleWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = item.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
            const file = new File([blob], `pasted.${ext}`, { type: item.type });
            void saveImageFile(file, 'paste');
            return;
          }
        }
      }
      showToast('Clipboard không chứa hình ảnh. Hãy copy ảnh rồi nhấn Ctrl+V.', 'danger');
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [editMode, imgFocused, selectedItem, saveImageFile, showToast]);

  const handleImageFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void saveImageFile(file, 'upload');
    }
    e.target.value = '';
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    if (activeTab === 'ingredient') setIngModalOpen(true);
    else if (activeTab === 'dish') setDishModalOpen(true);
    else setMealModalOpen(true);
  };

  const handleOpenEdit = () => {
    if (!editMode || !selectedItem) return;
    setEditingItem(selectedItem);
    if (activeTab === 'ingredient') setIngModalOpen(true);
    else if (activeTab === 'dish') setDishModalOpen(true);
    else setMealModalOpen(true);
  };

  const handleDeleteSelected = async () => {
    if (!editMode || !selectedItem) return;
    const label = selectedItem.name_vn || (selectedItem as MealItem).name || 'mục này';
    if (!confirm(`Bạn có chắc chắn muốn xóa "${label}" không?`)) return;

    try {
      if (activeTab === 'meal') {
        setMeals(meals.filter((m) => String(m.id) !== String(selectedItem.id)));
        showToast('Đã xóa bữa ăn khỏi hồ sơ cá nhân');
        setSelectedId(null);
        return;
      }

      if (selectedItem.is_custom) {
        if (activeTab === 'ingredient') {
          setCustomIngredients(
            workspace.customIngredients.filter((i) => String(i.id) !== String(selectedItem.id))
          );
          showToast('Đã xóa nguyên liệu tự tạo');
        } else {
          setCustomDishes(
            workspace.customDishes.filter((d) => String(d.id) !== String(selectedItem.id))
          );
          showToast('Đã xóa món ăn tự tạo');
        }
        setSelectedId(null);
        return;
      }

      // Official item deletion only allowed in Dev mode
      if (isDevMode) {
        await api.post('/dev_db', {
          action: 'delete',
          type: activeTab,
          id: selectedItem.id,
        });
        if (activeTab === 'ingredient') {
          setBaseIngredients((prev) =>
            prev.filter((i) => String(i.id) !== String(selectedItem.id))
          );
        } else {
          setBaseDishes((prev) => prev.filter((d) => String(d.id) !== String(selectedItem.id)));
        }
        showToast('Đã xóa khỏi cơ sở dữ liệu gốc');
        setSelectedId(null);
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa mục này', 'danger');
    }
  };

  const handleSaveIngredient = async (ingData: IngredientItem) => {
    const isEdit = Boolean(editingItem);

    try {
      // Developer mode: create or edit directly in official ingredient.json (not marked Tự tạo)
      if (isDevMode && (!isEdit || !editingItem?.is_custom)) {
        if (isEdit) {
          const { id, is_custom: _u1, ...fields } = ingData;
          void _u1;
          await api.post('/dev_db', {
            action: 'update',
            type: 'ingredient',
            id,
            fields,
          });
          setBaseIngredients((prev) =>
            prev.map((i) => (String(i.id) === String(id) ? { ...i, ...fields } : i))
          );
          showToast('Đã cập nhật nguyên liệu trong cơ sở dữ liệu gốc!');
        } else {
          const res = await api.post<{ status: string; item: IngredientItem }>('/dev_db', {
            action: 'create',
            type: 'ingredient',
            item: ingData,
          });
          const created = { ...res.item, is_custom: false };
          setBaseIngredients((prev) => [...prev, created]);
          setSelectedId(created.id);
          showToast('Đã thêm nguyên liệu mới vào cơ sở dữ liệu gốc!');
        }
        setIngModalOpen(false);
        return;
      }

      // User mode: save new item as custom OR save edits to official item as personal override
      if (isEdit && !editingItem?.is_custom) {
        const { id, is_custom: _u2, ...fields } = ingData;
        void _u2;
        upsertIngredientOverride(id, fields);
        showToast('Đã lưu chỉnh sửa nguyên liệu vào hồ sơ cá nhân!');
      } else {
        const updatedList = isEdit
          ? workspace.customIngredients.map((i) =>
              String(i.id) === String(ingData.id) ? { ...ingData, is_custom: true } : i
            )
          : [...workspace.customIngredients, { ...ingData, is_custom: true }];
        setCustomIngredients(updatedList);
        setSelectedId(ingData.id);
        showToast('Đã lưu nguyên liệu vào hồ sơ cá nhân!');
      }
      setIngModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu nguyên liệu', 'danger');
    }
  };

  const handleSaveDish = async (dishData: DishItem) => {
    const isEdit = Boolean(editingItem);

    try {
      // Developer mode: create or edit directly in official dish.json
      if (isDevMode && (!isEdit || !editingItem?.is_custom)) {
        if (isEdit) {
          const { id, is_custom: _u1, ...fields } = dishData;
          void _u1;
          await api.post('/dev_db', {
            action: 'update',
            type: 'dish',
            id,
            fields,
          });
          setBaseDishes((prev) =>
            prev.map((d) => (String(d.id) === String(id) ? { ...d, ...fields } : d))
          );
          showToast('Đã cập nhật món ăn trong cơ sở dữ liệu gốc!');
        } else {
          const res = await api.post<{ status: string; item: DishItem }>('/dev_db', {
            action: 'create',
            type: 'dish',
            item: dishData,
          });
          const created = { ...res.item, is_custom: false };
          setBaseDishes((prev) => [...prev, created]);
          setSelectedId(created.id);
          showToast('Đã thêm món ăn mới vào cơ sở dữ liệu gốc!');
        }
        setDishModalOpen(false);
        return;
      }

      // User mode: save to personal workspace
      if (isEdit && !editingItem?.is_custom) {
        const { id, is_custom: _u2, ...fields } = dishData;
        void _u2;
        upsertDishOverride(id, fields);
        showToast('Đã lưu chỉnh sửa món ăn vào hồ sơ cá nhân!');
      } else {
        const updatedList = isEdit
          ? workspace.customDishes.map((d) =>
              String(d.id) === String(dishData.id) ? { ...dishData, is_custom: true } : d
            )
          : [...workspace.customDishes, { ...dishData, is_custom: true }];
        setCustomDishes(updatedList);
        setSelectedId(dishData.id);
        showToast('Đã lưu món ăn vào hồ sơ cá nhân!');
      }
      setDishModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu món ăn', 'danger');
    }
  };

  const handleSaveMeal = async (mealData: MealItem) => {
    const isEdit = Boolean(editingItem);
    const updatedList = isEdit
      ? meals.map((m) => (m.id === mealData.id ? mealData : m))
      : [...meals, mealData];

    setMeals(updatedList);
    setSelectedId(mealData.id);
    setMealModalOpen(false);
    showToast('Đã lưu bữa ăn vào hồ sơ cá nhân!');
  };

  const handleSaveCategories = async (payload: {
    type: 'ingredient' | 'dish';
    categories: string[];
    rename_map: Record<string, string>;
    deleted: string[];
  }) => {
    try {
      await api.post('/categories', payload);
      showToast('Đã lưu danh mục và cập nhật cơ sở dữ liệu gốc!');
      setCatModalOpen(false);
      await reloadOfficialData();
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi lưu danh mục', 'danger');
    }
  };

  const detailFields = useMemo(() => {
    if (!selectedItem) return [];
    return Object.entries(selectedItem)
      .filter(([key, val]) => !EXCLUDED_DETAIL_KEYS.has(key) && val !== undefined && val !== null)
      .map(([key, val]) => {
        const isPortion = key === 'portion';
        const progress = isPortion
          ? null
          : getNutrientDailyProgress(key, val, dailyNeedsSummary);
        return {
          key,
          isPortion,
          formattedVal: formatNutrientValue(val),
          progress,
        };
      });
  }, [selectedItem, dailyNeedsSummary]);

  const macroHighlights = useMemo(() => {
    if (!selectedItem) return [];
    const defs = [
      { key: 'energy', label: 'Năng lượng', unit: 'kcal', raw: selectedItem.energy },
      { key: 'Chất đạm', label: 'Chất đạm', unit: 'g', raw: selectedItem['Chất đạm'] },
      { key: 'Chất béo (Fat)', label: 'Chất béo', unit: 'g', raw: selectedItem['Chất béo (Fat)'] },
      {
        key: 'Chất bột đường',
        label: 'Tinh bột',
        unit: 'g',
        raw: selectedItem['Chất bột đường'],
      },
    ];
    return defs.map((d) => {
      const val = parseNutrient(d.raw);
      const prog = getNutrientDailyProgress(d.key, d.raw, dailyNeedsSummary);
      return {
        label: d.label,
        displayVal: `${Number(val.toFixed(1))} ${d.unit}`,
        pct: prog ? Math.round(prog.pct) : 0,
      };
    });
  }, [selectedItem, dailyNeedsSummary]);

  const selectedImgKey = selectedItem ? `${activeTab}-${selectedItem.id}` : '';
  const baseDetailImgUrl = normalizeImagePath(selectedItem?.img_path);
  const detailImgUrl = optimisticPreview
    ? optimisticPreview
    : baseDetailImgUrl
      ? `${baseDetailImgUrl}${
          !baseDetailImgUrl.startsWith('data:') && imgVersions[selectedImgKey]
            ? `?v=${imgVersions[selectedImgKey]}`
            : ''
        }`
      : null;

  const selectedMissingNutrition =
    selectedItem && activeTab !== 'meal' ? hasMissingNutrition(selectedItem) : false;

  const toggleEditMode = () => {
    setEditMode((prev) => {
      if (prev) setImgFocused(false);
      return !prev;
    });
  };

  return (
    <div className="catalog-shell">
      {/* Toolbar */}
      {activeTab !== 'meal' ? (
        <div className="search-container">
          <div className="search-input-wrap">
            <span className="search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              type="text"
              className="search-bar"
              placeholder={
                activeTab === 'ingredient'
                  ? `Tìm trong ${ingredients.length} nguyên liệu...`
                  : `Tìm trong ${dishes.length} món ăn...`
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearch('')}
                aria-label="Xóa tìm kiếm"
              >
                ×
              </button>
            )}
          </div>

          <CategoryPickerDropdown
            categories={categories[activeTab] || []}
            categoryImages={initialData.categoryImages}
            selectedCategory={categoryFilter}
            onSelect={(cat) => setCategoryFilter(cat)}
          />

          <button
            type="button"
            className={`familiar-filter-btn${onlyFamiliar ? ' active' : ''}`}
            onClick={() => setOnlyFamiliar((prev) => !prev)}
            title="Lọc danh sách nguyên liệu/món ăn quen thuộc của hồ sơ hiện tại"
          >
            ★ Quen thuộc ({familiarCount})
          </button>

          {missingNutritionCount > 0 && (
            <button
              type="button"
              className={`missing-filter-btn${onlyMissingNutrition ? ' active' : ''}`}
              onClick={() => setOnlyMissingNutrition((prev) => !prev)}
              title="Lọc các mục chưa có dữ liệu dinh dưỡng (tất cả = 0)"
            >
              Thiếu dinh dưỡng ({missingNutritionCount})
            </button>
          )}

          {editMode && (
            <>
              {isDevMode && (
                <button
                  type="button"
                  className="btn btn-icon"
                  title="Quản lý danh mục (Dev DB)"
                  onClick={() => setCatModalOpen(true)}
                >
                  Danh mục
                </button>
              )}

              <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
                {activeTab === 'ingredient' ? '+ Nguyên liệu' : '+ Món ăn'}
              </button>
            </>
          )}

          <button
            type="button"
            className={`edit-toggle-btn${editMode ? ' active' : ''}`}
            aria-pressed={editMode}
            onClick={toggleEditMode}
            title={
              isDevMode
                ? 'Chế độ phát triển: chỉnh sửa sẽ cập nhật trực tiếp cơ sở dữ liệu gốc'
                : 'Chế độ người dùng: chỉnh sửa được lưu vào hồ sơ cá nhân của bạn'
            }
          >
            <span className="edit-toggle-dot" />
            <span>
              {editMode
                ? isDevMode
                  ? 'Đang sửa (Dev DB)'
                  : 'Đang sửa (Hồ sơ)'
                : 'Chỉnh sửa'}
            </span>
          </button>
        </div>
      ) : (
        <div className="meal-horizontal-selector">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div className="meal-list">
              {meals.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: 14 }}>
                  {editMode
                    ? 'Chưa có bữa ăn nào. Nhấn "+ Bữa ăn mới" để tạo!'
                    : 'Chưa có bữa ăn nào. Bật "Chỉnh sửa" để tạo bữa ăn mới.'}
                </div>
              ) : (
                meals.map((meal) => (
                  <div
                    key={meal.id}
                    className={`meal-item${selectedItem?.id === meal.id ? ' active' : ''}`}
                    onClick={() => setSelectedId(meal.id)}
                  >
                    {meal.name}
                  </div>
                ))
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {editMode && (
                <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
                  + Bữa ăn mới
                </button>
              )}
              <button
                type="button"
                className={`edit-toggle-btn${editMode ? ' active' : ''}`}
                aria-pressed={editMode}
                onClick={toggleEditMode}
              >
                <span className="edit-toggle-dot" />
                <span>{editMode ? 'Đang chỉnh sửa' : 'Chỉnh sửa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Split Screen Layout */}
      <div className="catalog-layout">
        {/* Left: Results Grid */}
        <div className="results-zone">
          {activeTab === 'meal' ? (
            <div className="meal-guide-card">
              <h4 className="section-title">Danh sách bữa ăn của bạn</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                Chọn một bữa ăn từ thanh trượt phía trên để xem phân tích dinh dưỡng chi tiết so
                với nhu cầu hàng ngày của bạn. Bữa ăn được lưu cục bộ trong hồ sơ cá nhân.
              </p>
            </div>
          ) : (
            <>
              <div className="results-meta">
                <span>
                  Hiển thị <strong>{visibleItems.length}</strong> / {filteredItems.length} kết quả
                </span>
              </div>
              <div className="results-grid">
                {visibleItems.length === 0 ? (
                  <div className="empty-grid-state">Không tìm thấy kết quả phù hợp.</div>
                ) : (
                  visibleItems.map((item) => {
                    const rawImgUrl = normalizeImagePath(item.img_path);
                    const imgKey = `${activeTab}-${item.id}`;
                    const version = imgVersions[imgKey];
                    const imgUrl = rawImgUrl
                      ? `${rawImgUrl}${
                          !rawImgUrl.startsWith('data:') && version ? `?v=${version}` : ''
                        }`
                      : null;
                    const isSelected =
                      selectedItem && String(selectedItem.id) === String(item.id);
                    const kcal = Math.round(parseNutrient(item.energy));
                    const protein = Number(parseNutrient(item['Chất đạm']).toFixed(1));
                    const missingNut = hasMissingNutrition(item);
                    const isFamiliar =
                      activeTab === 'ingredient'
                        ? familiarIngSet.has(String(item.id))
                        : familiarDishSet.has(String(item.id));

                    return (
                      <div
                        key={String(item.id)}
                        className={`catalog-card${isSelected ? ' active' : ''}`}
                        onClick={() => {
                          setSelectedId(item.id);
                          setImgFocused(false);
                          setOptimisticPreview(null);
                        }}
                      >
                        {missingNut && (
                          <span className="card-badge card-badge-missing">Thiếu dinh dưỡng</span>
                        )}
                        {isFamiliar && !item.is_custom && (
                          <span className="card-badge card-badge-familiar" title="Quen thuộc">
                            ★
                          </span>
                        )}
                        {item.is_custom && <span className="card-badge">Tự tạo</span>}
                        {!item.is_custom && item.is_user_edited && (
                          <span className="card-badge card-badge-edited">Đã sửa</span>
                        )}
                        <div className="card-img-frame">
                          {imgUrl && !brokenImages[imgKey] ? (
                            <img
                              className="card-img"
                              src={imgUrl}
                              alt={item.name_vn || 'Food image'}
                              loading="lazy"
                              decoding="async"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                              }
                            />
                          ) : (
                            <div className="card-img img-placeholder">Chưa có ảnh</div>
                          )}
                        </div>
                        <div className="card-body">
                          <span className="card-name-vn">{item.name_vn || 'Chưa đặt tên'}</span>
                          <span className="card-macro-pill">
                            {missingNut ? 'Chưa cập nhật dinh dưỡng' : `${kcal} kcal · ${protein}g đạm`}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              {visibleCount < filteredItems.length && (
                <div ref={loadMoreRef} className="load-more-sentinel">
                  Đang tải thêm...
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Detail Panel */}
        <div className="detail-panel">
          {!selectedItem ? (
            <div className="empty-detail-state">
              Chọn một mặt hàng để xem giá trị dinh dưỡng chi tiết.
            </div>
          ) : (
            <div className="detail-inner">
              <div className="detail-header-info">
                <div
                  ref={imgBoxRef}
                  tabIndex={editMode ? 0 : -1}
                  role={editMode ? 'button' : undefined}
                  aria-label={
                    editMode
                      ? 'Nhấn để chọn ảnh, sau đó dán (Ctrl+V) để thay ảnh'
                      : undefined
                  }
                  className={`detail-img-container${editMode ? ' editable' : ''}${
                    editMode && imgFocused ? ' focused' : ''
                  }${uploadingImage ? ' uploading' : ''}`}
                  onClick={() => {
                    if (editMode) {
                      imgBoxRef.current?.focus();
                      setImgFocused(true);
                    }
                  }}
                  onFocus={() => {
                    if (editMode) setImgFocused(true);
                  }}
                  onBlur={() => setImgFocused(false)}
                >
                  {detailImgUrl && !brokenImages[selectedImgKey] ? (
                    <img
                      src={detailImgUrl}
                      alt={selectedItem.name_vn || 'Item'}
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [selectedImgKey]: true }))
                      }
                    />
                  ) : (
                    <div className="img-placeholder" style={{ width: '100%', height: '100%' }}>
                      Chưa có ảnh
                    </div>
                  )}

                  {editMode && (
                    <>
                      {uploadingImage ? (
                        <div className="paste-status-badge">Đang lưu ảnh...</div>
                      ) : imgFocused ? (
                        <div className="paste-status-badge active">Ctrl+V để dán ảnh</div>
                      ) : (
                        <div className="paste-hover-hint">Nhấn chọn · Ctrl+V</div>
                      )}
                      <button
                        type="button"
                        className="img-file-trigger"
                        title="Chọn tệp ảnh từ máy"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                      >
                        ↑
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        style={{ display: 'none' }}
                        accept="image/*"
                        onChange={handleImageFileInput}
                      />
                    </>
                  )}
                </div>

                <div className="detail-names">
                  {selectedItem.category && (
                    <span className="detail-category">{selectedItem.category}</span>
                  )}
                  <h2 className="detail-name-vn">{selectedItem.name_vn || ''}</h2>
                  {selectedItem.name_en && (
                    <p className="detail-name-en">{selectedItem.name_en}</p>
                  )}
                  <div className="detail-meta-row">
                    <span className="detail-id">ID: {String(selectedItem.id)}</span>
                    {activeTab !== 'meal' && (
                      <button
                        type="button"
                        className={`familiar-item-toggle${
                          (activeTab === 'ingredient' ? familiarIngSet : familiarDishSet).has(
                            String(selectedItem.id)
                          )
                            ? ' active'
                            : ''
                        }`}
                        onClick={() => {
                          if (activeTab === 'ingredient') {
                            toggleFamiliarIngredient(selectedItem.id);
                          } else {
                            toggleFamiliarDish(selectedItem.id);
                          }
                        }}
                      >
                        {(activeTab === 'ingredient' ? familiarIngSet : familiarDishSet).has(
                          String(selectedItem.id)
                        )
                          ? '★ Quen thuộc'
                          : '☆ Đánh dấu quen thuộc'}
                      </button>
                    )}
                    {editMode && (
                      <span className="detail-paste-tip">
                        Nhấn vào ảnh rồi <strong>Ctrl+V</strong> để dán ảnh mới
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {selectedMissingNutrition && (
                <div className="missing-nutrition-alert">
                  <strong>Thiếu thông tin dinh dưỡng:</strong> Tất cả giá trị dinh dưỡng hiện đang
                  bằng 0 — cần tra cứu và cập nhật lại.
                </div>
              )}

              {editMode && (
                <div className="detail-actions">
                  <button type="button" className="btn" onClick={handleOpenEdit}>
                    Chỉnh sửa chi tiết
                  </button>
                  {(selectedItem.is_custom || isDevMode) && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={handleDeleteSelected}
                    >
                      Xóa
                    </button>
                  )}
                </div>
              )}

              {/* 4 Macro Summary Tiles */}
              <div className="macro-tiles-grid">
                {macroHighlights.map((m) => (
                  <div key={m.label} className="macro-tile">
                    <span className="macro-tile-label">{m.label}</span>
                    <strong className="macro-tile-val">{m.displayVal}</strong>
                    <div className="macro-tile-bar">
                      <div
                        className="macro-tile-fill"
                        style={{ width: `${Math.min(100, m.pct)}%` }}
                      />
                    </div>
                    <span className="macro-tile-pct">{m.pct}% / ngày</span>
                  </div>
                ))}
              </div>

              {activeTab === 'meal' && (
                <div style={{ marginBottom: 20 }}>
                  <h4 className="section-title" style={{ fontSize: 14, marginBottom: 12 }}>
                    Danh sách món ăn trong bữa
                  </h4>
                  <ul className="dish-list">
                    {(selectedItem.dishes || []).map((md, idx) => {
                      const dishObj = dishes.find((d) => String(d.id) === String(md.id));
                      return (
                        <li key={`${md.id}-${idx}`} className="dish-list-item">
                          <span>
                            <strong>{dishObj ? dishObj.name_vn : 'Món ăn không tồn tại'}</strong>
                          </span>
                          <span style={{ color: 'var(--text-secondary)' }}>{md.amount_g}g</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Daily Need Reference Banner */}
              <div className="nutrition-daily-banner">
                <span>Định mức tham chiếu hàng ngày</span>
                <strong>{dailyNeedsSummary.label}</strong>
              </div>

              {/* Nutrient List with Daily Progress Bars */}
              <div className="nutrition-grid">
                {detailFields.map((field) => {
                  if (field.isPortion) {
                    return (
                      <div key={field.key} className="nutrition-row nutrition-portion-row">
                        <span>
                          <strong>Định lượng (portion)</strong>
                        </span>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                          {field.formattedVal}
                        </span>
                      </div>
                    );
                  }

                  const p = field.progress;
                  const fillWidth = p ? Math.min(100, Math.max(0, p.pct)) : 0;
                  const pctDisplay = p
                    ? p.pct > 0 && p.pct < 1
                      ? '<1%'
                      : `${Math.round(p.pct)}%`
                    : '—';

                  let fillClass = 'nutrition-progress-fill';
                  if (p) {
                    if (p.isLimit) {
                      if (p.pct > 100) fillClass += ' danger';
                      else if (p.pct >= 75) fillClass += ' warning';
                    } else if (p.pct >= 100) {
                      fillClass += ' success';
                    }
                  }

                  return (
                    <div key={field.key} className="nutrition-progress-row">
                      <div className="nutrition-progress-top">
                        <span className="nutrition-field-name">{field.key}</span>
                        <span className="nutrition-field-meta">
                          <strong>{field.formattedVal}</strong>
                          {p && (
                            <span className="nutrition-target-ref">
                              {' '}
                              / {formatTargetNumber(p.target)} {p.unit}
                            </span>
                          )}
                          <span className="nutrition-pct-pill">{pctDisplay}</span>
                        </span>
                      </div>
                      <div className="nutrition-progress-track">
                        <div className={fillClass} style={{ width: `${fillWidth}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <IngredientModal
        open={ingModalOpen}
        editingItem={activeTab === 'ingredient' ? (editingItem as IngredientItem | null) : null}
        onClose={() => setIngModalOpen(false)}
        onSave={handleSaveIngredient}
      />

      <DishModal
        open={dishModalOpen}
        editingItem={activeTab === 'dish' ? (editingItem as DishItem | null) : null}
        allIngredients={ingredients}
        onClose={() => setDishModalOpen(false)}
        onSave={handleSaveDish}
      />

      <MealModal
        open={mealModalOpen}
        editingItem={activeTab === 'meal' ? (editingItem as MealItem | null) : null}
        allDishes={dishes}
        onClose={() => setMealModalOpen(false)}
        onSave={handleSaveMeal}
      />

      {activeTab !== 'meal' && isDevMode && (
        <CategoryModal
          open={catModalOpen}
          type={activeTab}
          categories={categories[activeTab] || []}
          onClose={() => setCatModalOpen(false)}
          onSave={handleSaveCategories}
        />
      )}
    </div>
  );
}
