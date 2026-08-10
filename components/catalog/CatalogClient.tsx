'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import {
  formatNutrientValue,
  getDailyNeedsSummary,
  getNutrientDailyProgress,
  normalizeImagePath,
  parseNutrient,
} from '@/lib/nutrition';
import type {
  CategoriesData,
  DishItem,
  IngredientItem,
  MealItem,
  NutritionNeedsItem,
  Profile,
} from '@/lib/types';
import { useTopBar } from '@/components/layout/TopBarContext';
import { useToast } from '@/components/ui/ToastProvider';
import IngredientModal from '@/components/catalog/IngredientModal';
import DishModal from '@/components/catalog/DishModal';
import MealModal from '@/components/catalog/MealModal';
import CategoryModal from '@/components/catalog/CategoryModal';

type CatalogTab = 'ingredient' | 'dish' | 'meal';

type DetailItem = (IngredientItem | DishItem | MealItem) & {
  is_custom?: boolean;
  name_vn?: string;
  name_en?: string;
  category?: string;
  img_path?: string;
  dishes?: { id: string | number; amount_g: number }[];
};

export interface CatalogInitialData {
  ingredients: IngredientItem[];
  dishes: DishItem[];
  meals: MealItem[];
  categories: CategoriesData;
  needs: NutritionNeedsItem[];
  activeProfile: Profile | null;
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

  const [activeTab, setActiveTab] = useState<CatalogTab>('dish');
  const [ingredients, setIngredients] = useState<IngredientItem[]>(initialData.ingredients);
  const [dishes, setDishes] = useState<DishItem[]>(initialData.dishes);
  const [meals, setMeals] = useState<MealItem[]>(initialData.meals);
  const [categories, setCategories] = useState<CategoriesData>(initialData.categories);
  const [needsDatabase] = useState<NutritionNeedsItem[]>(initialData.needs);
  const [activeProfile] = useState<Profile | null>(initialData.activeProfile);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedItem, setSelectedItem] = useState<DetailItem | null>(
    initialData.dishes[0] ?? initialData.ingredients[0] ?? null
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [imgVersions, setImgVersions] = useState<Record<string, number>>({});
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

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

  const switchTab = useCallback(
    (tabId: string) => {
      const next = tabId as CatalogTab;
      setActiveTab(next);
      setSearch('');
      setCategoryFilter('');
      setVisibleCount(PAGE_SIZE);
      setImgFocused(false);
      setOptimisticPreview(null);
      if (next === 'ingredient') {
        setSelectedItem(ingredients[0] ?? null);
      } else if (next === 'dish') {
        setSelectedItem(dishes[0] ?? null);
      } else {
        setSelectedItem(
          meals[0]
            ? {
                ...meals[0],
                is_custom: true,
                category: 'Bữa ăn',
                name_vn: meals[0].name,
                name_en: `Thời điểm: ${meals[0].time_of_day}`,
              }
            : null
        );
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

  const reloadData = useCallback(async () => {
    try {
      const [baseIngs, customIngs, baseDishes, customDishes, mealsData, catsData] =
        await Promise.all([
          api.get<IngredientItem[]>('/ingredients'),
          api.get<IngredientItem[]>('/custom_ingredients'),
          api.get<DishItem[]>('/dishes'),
          api.get<DishItem[]>('/custom_dishes'),
          api.get<MealItem[]>('/meals'),
          api.get<CategoriesData>('/categories'),
        ]);

      setIngredients([
        ...customIngs.map((i) => ({ ...i, is_custom: true })),
        ...baseIngs.map((i) => ({ ...i, is_custom: false })),
      ]);
      setDishes([
        ...customDishes.map((d) => ({ ...d, is_custom: true })),
        ...baseDishes.map((d) => ({ ...d, is_custom: false })),
      ]);
      setMeals(mealsData);
      setCategories(catsData);
    } catch (error) {
      console.error('Error reloading catalog data:', error);
      showToast('Không thể tải lại danh mục dữ liệu', 'danger');
    }
  }, [showToast]);

  const dailyNeedsSummary = useMemo(
    () => getDailyNeedsSummary(activeProfile, needsDatabase),
    [activeProfile, needsDatabase]
  );

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = activeTab === 'ingredient' ? ingredients : activeTab === 'dish' ? dishes : [];
    return list.filter((item) => {
      const matchesSearch =
        !q ||
        (item.name_vn && item.name_vn.toLowerCase().includes(q)) ||
        (item.name_en && item.name_en.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q));
      const matchesCat = !categoryFilter || item.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [activeTab, ingredients, dishes, search, categoryFilter]);

  // Reset pagination when filter/search changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, categoryFilter, activeTab]);

  // Progressive infinite scroll for 60fps smoothness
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

  // Shared image save handler (used by both file picker and clipboard paste)
  const saveImageFile = useCallback(
    async (file: File, source: 'paste' | 'upload') => {
      if (!selectedItem || activeTab === 'meal') return;

      const uploadType: 'dish' | 'ingredient' = activeTab === 'dish' ? 'dish' : 'ingredient';
      const targetId = selectedItem.id;
      const isCustom = Boolean(selectedItem.is_custom);

      const previewUrl = URL.createObjectURL(file);
      setOptimisticPreview(previewUrl);
      setUploadingImage(true);

      try {
        const res = await api.uploadImage(file, uploadType, targetId);
        if (res.status !== 'success' || !res.img_path) {
          throw new Error(res.message || 'Upload failed');
        }

        await api.post('/update_item', {
          id: targetId,
          type: uploadType,
          is_custom: isCustom,
          fields: { img_path: res.img_path },
        });

        const newPath = res.img_path;
        const version = Date.now();
        const key = `${uploadType}-${targetId}`;

        // Update local state immediately for instant feedback
        setImgVersions((prev) => ({ ...prev, [key]: version }));
        setBrokenImages((prev) => {
          const next = { ...prev };
          delete next[key];
          delete next[`detail-${targetId}-${normalizeImagePath(newPath)}`];
          return next;
        });

        if (uploadType === 'dish') {
          setDishes((prev) =>
            prev.map((d) => (String(d.id) === String(targetId) ? { ...d, img_path: newPath } : d))
          );
        } else {
          setIngredients((prev) =>
            prev.map((i) => (String(i.id) === String(targetId) ? { ...i, img_path: newPath } : i))
          );
        }

        setSelectedItem((prev) =>
          prev && String(prev.id) === String(targetId) ? { ...prev, img_path: newPath } : prev
        );

        showToast(
          source === 'paste'
            ? 'Đã dán và lưu ảnh vào cơ sở dữ liệu!'
            : 'Cập nhật ảnh thành công!'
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
    [activeTab, selectedItem, showToast]
  );

  // Listen for clipboard paste when the detail image is focused
  useEffect(() => {
    if (!imgFocused || activeTab === 'meal' || !selectedItem) return;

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
  }, [imgFocused, activeTab, selectedItem, saveImageFile, showToast]);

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
    if (!selectedItem || !selectedItem.is_custom) return;
    setEditingItem(selectedItem);
    if (activeTab === 'ingredient') setIngModalOpen(true);
    else if (activeTab === 'dish') setDishModalOpen(true);
    else setMealModalOpen(true);
  };

  const handleDeleteSelected = async () => {
    if (!selectedItem || !selectedItem.is_custom) return;
    const label = selectedItem.name_vn || (selectedItem as MealItem).name || 'mục này';
    if (!confirm(`Bạn có chắc chắn muốn xóa "${label}" không?`)) return;

    try {
      if (activeTab === 'ingredient') {
        const updated = ingredients.filter((i) => i.is_custom && i.id !== selectedItem.id);
        await api.post('/custom_ingredients', updated);
        showToast('Đã xóa nguyên liệu');
      } else if (activeTab === 'dish') {
        const updated = dishes.filter((d) => d.is_custom && d.id !== selectedItem.id);
        await api.post('/custom_dishes', updated);
        showToast('Đã xóa món ăn');
      } else {
        const updated = meals.filter((m) => m.id !== selectedItem.id);
        await api.post('/meals', updated);
        showToast('Đã xóa bữa ăn');
      }
      setSelectedItem(null);
      await reloadData();
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa mục này', 'danger');
    }
  };

  const handleSaveIngredient = async (ingData: IngredientItem) => {
    const existingCustoms = ingredients.filter((i) => i.is_custom);
    const isEdit = Boolean(editingItem);
    const updatedList = isEdit
      ? existingCustoms.map((i) => (String(i.id) === String(ingData.id) ? ingData : i))
      : [...existingCustoms, ingData];

    try {
      await api.post('/custom_ingredients', updatedList);
      showToast('Đã lưu nguyên liệu tùy chỉnh thành công!');
      setIngModalOpen(false);
      await reloadData();
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu nguyên liệu', 'danger');
    }
  };

  const handleSaveDish = async (dishData: DishItem) => {
    const existingCustoms = dishes.filter((d) => d.is_custom);
    const isEdit = Boolean(editingItem);
    const updatedList = isEdit
      ? existingCustoms.map((d) => (String(d.id) === String(dishData.id) ? dishData : d))
      : [...existingCustoms, dishData];

    try {
      await api.post('/custom_dishes', updatedList);
      showToast('Đã lưu món ăn tùy chỉnh thành công!');
      setDishModalOpen(false);
      await reloadData();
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

    try {
      await api.post('/meals', updatedList);
      showToast('Đã lưu bữa ăn thành công!');
      setMealModalOpen(false);
      await reloadData();
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu bữa ăn', 'danger');
    }
  };

  const handleSaveCategories = async (payload: {
    type: 'ingredient' | 'dish';
    categories: string[];
    rename_map: Record<string, string>;
    deleted: string[];
  }) => {
    try {
      await api.post('/categories', payload);
      showToast('Đã lưu danh mục và cập nhật các mặt hàng!');
      setCatModalOpen(false);
      await reloadData();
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

  const selectedImgKey =
    selectedItem && activeTab !== 'meal' ? `${activeTab}-${selectedItem.id}` : '';
  const baseDetailImgUrl = normalizeImagePath(selectedItem?.img_path);
  const detailImgUrl = optimisticPreview
    ? optimisticPreview
    : baseDetailImgUrl
      ? `${baseDetailImgUrl}${imgVersions[selectedImgKey] ? `?v=${imgVersions[selectedImgKey]}` : ''}`
      : null;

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

          <select
            className="form-control category-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">Tất cả danh mục</option>
            {(categories[activeTab] || []).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-icon"
            title="Quản lý danh mục"
            onClick={() => setCatModalOpen(true)}
          >
            Danh mục
          </button>

          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            {activeTab === 'ingredient' ? '+ Nguyên liệu' : '+ Món ăn'}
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
                  Chưa có bữa ăn tùy chỉnh nào được tạo. Nhấn nút tạo bữa ăn bên phải!
                </div>
              ) : (
                meals.map((meal) => (
                  <div
                    key={meal.id}
                    className={`meal-item${selectedItem?.id === meal.id ? ' active' : ''}`}
                    onClick={() =>
                      setSelectedItem({
                        ...meal,
                        is_custom: true,
                        category: 'Bữa ăn',
                        name_vn: meal.name,
                        name_en: `Thời điểm: ${meal.time_of_day}`,
                      })
                    }
                  >
                    {meal.name}
                  </div>
                ))
              )}
            </div>
            <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
              + Bữa ăn mới
            </button>
          </div>
        </div>
      )}

      {/* Split Screen Layout */}
      <div className="catalog-layout">
        {/* Left: Results Grid */}
        <div className="results-zone">
          {activeTab === 'meal' ? (
            <div className="meal-guide-card">
              <h4 className="section-title">Danh sách bữa ăn tùy chỉnh</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                Chọn một bữa ăn từ thanh trượt phía trên để xem phân tích dinh dưỡng chi tiết so
                với nhu cầu hàng ngày của bạn.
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
                      ? `${rawImgUrl}${version ? `?v=${version}` : ''}`
                      : null;
                    const isSelected =
                      selectedItem && String(selectedItem.id) === String(item.id);
                    const kcal = Math.round(parseNutrient(item.energy));
                    const protein = Number(parseNutrient(item['Chất đạm']).toFixed(1));

                    return (
                      <div
                        key={String(item.id)}
                        className={`catalog-card${isSelected ? ' active' : ''}`}
                        onClick={() => {
                          setSelectedItem(item);
                          setImgFocused(false);
                          setOptimisticPreview(null);
                        }}
                      >
                        {item.is_custom && <span className="card-badge">Tự tạo</span>}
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
                            {kcal} kcal · {protein}g đạm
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
                  tabIndex={activeTab !== 'meal' ? 0 : -1}
                  role={activeTab !== 'meal' ? 'button' : undefined}
                  aria-label={
                    activeTab !== 'meal'
                      ? 'Nhấn để chọn ảnh, sau đó dán (Ctrl+V) để thay ảnh'
                      : undefined
                  }
                  className={`detail-img-container${imgFocused ? ' focused' : ''}${
                    uploadingImage ? ' uploading' : ''
                  }`}
                  onClick={() => {
                    if (activeTab !== 'meal') {
                      imgBoxRef.current?.focus();
                      setImgFocused(true);
                    }
                  }}
                  onFocus={() => {
                    if (activeTab !== 'meal') setImgFocused(true);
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

                  {activeTab !== 'meal' && (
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
                      <span className="detail-paste-tip">
                        Nhấn vào ảnh rồi <strong>Ctrl+V</strong> để dán ảnh mới
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {selectedItem.is_custom && (
                <div className="detail-actions">
                  <button type="button" className="btn" onClick={handleOpenEdit}>
                    Chỉnh sửa chi tiết
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleDeleteSelected}
                  >
                    Xóa
                  </button>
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

      {activeTab !== 'meal' && (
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
