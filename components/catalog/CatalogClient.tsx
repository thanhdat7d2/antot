'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { formatNutrientValue, normalizeImagePath, parseNutrient } from '@/lib/nutrition';
import type { CategoriesData, DishItem, IngredientItem, MealItem } from '@/lib/types';
import { useToast } from '@/components/ui/ToastProvider';
import NutritionChart from '@/components/catalog/NutritionChart';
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

export default function CatalogClient() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<CatalogTab>('ingredient');
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [meals, setMeals] = useState<MealItem[]>([]);
  const [categories, setCategories] = useState<CategoriesData>({ ingredient: [], dish: [] });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedItem, setSelectedItem] = useState<DetailItem | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Modal states
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [dishModalOpen, setDishModalOpen] = useState(false);
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DetailItem | null>(null);

  const loadData = useCallback(async () => {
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
      console.error('Error loading catalog data:', error);
      showToast('Không thể tải danh mục dữ liệu', 'danger');
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const switchTab = (tab: CatalogTab) => {
    setActiveTab(tab);
    setSearch('');
    setCategoryFilter('');
    setSelectedItem(null);
  };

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
      await loadData();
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
      await loadData();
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
      await loadData();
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
      await loadData();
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
      await loadData();
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi lưu danh mục', 'danger');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedItem) return;

    const uploadType: 'dish' | 'ingredient' = activeTab === 'dish' ? 'dish' : 'ingredient';
    try {
      const res = await api.uploadImage(file, uploadType, selectedItem.id);
      if (res.status === 'success' && res.img_path) {
        await api.post('/update_item', {
          id: selectedItem.id,
          type: uploadType,
          is_custom: Boolean(selectedItem.is_custom),
          fields: { img_path: res.img_path },
        });
        showToast('Cập nhật ảnh thành công!');
        setSelectedItem((prev) => (prev ? { ...prev, img_path: res.img_path } : null));
        await loadData();
      } else {
        showToast('Lỗi tải tệp ảnh lên', 'danger');
      }
    } catch (err) {
      console.error(err);
      showToast('Lỗi kết nối khi tải ảnh', 'danger');
    }
  };

  const detailMacros = useMemo(() => {
    if (!selectedItem) return { energy: 0, protein: 0, fat: 0, carb: 0 };
    return {
      energy: parseNutrient(selectedItem.energy ?? selectedItem.energy_kcal),
      protein: parseNutrient(selectedItem['Chất đạm'] ?? selectedItem.protein),
      fat: parseNutrient(selectedItem['Chất béo (Fat)'] ?? selectedItem.fat),
      carb: parseNutrient(selectedItem['Chất bột đường'] ?? selectedItem.carb),
    };
  }, [selectedItem]);

  const detailFields = useMemo(() => {
    if (!selectedItem) return [];
    return Object.entries(selectedItem)
      .filter(([key, val]) => !EXCLUDED_DETAIL_KEYS.has(key) && val !== undefined && val !== null)
      .map(([key, val]) => ({ key, value: formatNutrientValue(val) }));
  }, [selectedItem]);

  const detailImgUrl = normalizeImagePath(selectedItem?.img_path);
  const detailImgKey = selectedItem ? `detail-${selectedItem.id}-${detailImgUrl}` : '';

  return (
    <div className="catalog-shell">
      {/* Tabs */}
      <div className="catalog-top">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn${activeTab === 'ingredient' ? ' active' : ''}`}
            onClick={() => switchTab('ingredient')}
          >
            Nguyên liệu
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'dish' ? ' active' : ''}`}
            onClick={() => switchTab('dish')}
          >
            Món ăn
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'meal' ? ' active' : ''}`}
            onClick={() => switchTab('meal')}
          >
            Bữa ăn
          </button>
        </div>
      </div>

      {/* Search & Filter Bar (for Ingredients & Dishes) */}
      {activeTab !== 'meal' ? (
        <div className="search-container">
          <input
            type="text"
            className="search-bar"
            placeholder={
              activeTab === 'ingredient' ? 'Tìm kiếm nguyên liệu...' : 'Tìm kiếm món ăn...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-control"
            style={{ maxWidth: 250 }}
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
            className="btn"
            title="Quản lý danh mục"
            style={{ padding: '10px 15px', fontSize: 16 }}
            onClick={() => setCatModalOpen(true)}
          >
            ✏️
          </button>
          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            {activeTab === 'ingredient' ? 'TẠO NGUYÊN LIỆU MỚI' : 'TẠO MÓN ĂN MỚI'}
          </button>
        </div>
      ) : (
        <div className="meal-horizontal-selector">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div className="meal-list">
              {meals.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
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
              TẠO BỮA ĂN MỚI
            </button>
          </div>
        </div>
      )}

      {/* Split Screen Layout */}
      <div className="catalog-layout">
        {/* Left: Results Grid */}
        <div className="results-zone">
          {activeTab === 'meal' ? (
            <div style={{ padding: 20 }}>
              <h4 className="section-title">Chọn bữa ăn từ thanh trượt ở trên</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                Bữa ăn hiển thị dưới dạng chữ in hoa. Khi chọn, bữa ăn được phóng lớn và hiển thị
                chi tiết dinh dưỡng ở khung bên phải.
              </p>
            </div>
          ) : (
            <div className="results-grid">
              {filteredItems.length === 0 ? (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    textAlign: 'center',
                    color: 'var(--text-secondary)',
                    padding: 40,
                    fontStyle: 'italic',
                  }}
                >
                  Không tìm thấy kết quả phù hợp.
                </div>
              ) : (
                filteredItems.map((item) => {
                  const imgUrl = normalizeImagePath(item.img_path);
                  const imgKey = `${activeTab}-${item.id}`;
                  const isSelected = selectedItem && String(selectedItem.id) === String(item.id);
                  return (
                    <div
                      key={String(item.id)}
                      className={`catalog-card${isSelected ? ' active' : ''}`}
                      onClick={() => setSelectedItem(item)}
                    >
                      {item.is_custom && <span className="card-badge">Tự tạo</span>}
                      {imgUrl && !brokenImages[imgKey] ? (
                        <img
                          className="card-img"
                          src={imgUrl}
                          alt={item.name_vn || 'Food image'}
                          loading="lazy"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                          }
                        />
                      ) : (
                        <div className="card-img img-placeholder">No image</div>
                      )}
                      <span className="card-name-vn">{item.name_vn || 'Chưa đặt tên'}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right: Detail Panel */}
        <div className="detail-panel">
          {!selectedItem ? (
            <div className="empty-detail-state">
              Chọn một mặt hàng để xem giá trị dinh dưỡng chi tiết.
            </div>
          ) : (
            <div>
              <div className="detail-header-info">
                <div className="detail-img-container">
                  {detailImgUrl && !brokenImages[detailImgKey] ? (
                    <img
                      src={detailImgUrl}
                      alt={selectedItem.name_vn || 'Item'}
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [detailImgKey]: true }))
                      }
                    />
                  ) : (
                    <div className="img-placeholder" style={{ width: '100%', height: '100%' }}>
                      No image
                    </div>
                  )}
                  {activeTab !== 'meal' && (
                    <div className="upload-overlay">
                      <label htmlFor="img-upload-input" className="upload-label">
                        Thay đổi ảnh
                      </label>
                      <input
                        type="file"
                        id="img-upload-input"
                        style={{ display: 'none' }}
                        accept="image/*"
                        onChange={handleImageUpload}
                      />
                    </div>
                  )}
                </div>

                <div className="detail-names">
                  <span className="detail-category">{selectedItem.category || ''}</span>
                  <h3 className="detail-name-vn">{selectedItem.name_vn || ''}</h3>
                  <h4 className="detail-name-en">{selectedItem.name_en || ''}</h4>
                  <span className="detail-id">ID: {String(selectedItem.id)}</span>
                </div>
              </div>

              {selectedItem.is_custom && (
                <div className="detail-actions">
                  <button type="button" className="btn" onClick={handleOpenEdit}>
                    CHỈNH SỬA CHI TIẾT
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleDeleteSelected}
                  >
                    XÓA
                  </button>
                </div>
              )}

              {activeTab === 'meal' && (
                <div style={{ marginTop: 20 }}>
                  <h4 className="section-title">Danh sách món ăn trong bữa</h4>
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

              <NutritionChart
                energy={detailMacros.energy}
                protein={detailMacros.protein}
                fat={detailMacros.fat}
                carb={detailMacros.carb}
              />

              <div className="nutrition-grid">
                {detailFields.map((field) => (
                  <div key={field.key} className="nutrition-row">
                    <span>
                      <strong>{field.key}</strong>
                    </span>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                      {field.value}
                    </span>
                  </div>
                ))}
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
