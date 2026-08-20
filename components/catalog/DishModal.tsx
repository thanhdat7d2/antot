'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import ItemSelectorModal from '@/components/catalog/ItemSelectorModal';
import { useToast } from '@/components/ui/ToastProvider';
import { parseNutrient } from '@/lib/nutrition';
import type { DishItem, IngredientItem } from '@/lib/types';

interface BuilderEntry {
  id: string | number;
  name: string;
  amount_g: number;
  energy: number;
  protein: number;
  fat: number;
  carb: number;
  sodium: number;
  calcium: number;
}

interface DishModalProps {
  open: boolean;
  editingItem: DishItem | null;
  allIngredients: IngredientItem[];
  onClose: () => void;
  onSave: (item: DishItem) => Promise<void>;
}

export default function DishModal({
  open,
  editingItem,
  allIngredients,
  onClose,
  onSave,
}: DishModalProps) {
  const { showToast } = useToast();
  const [nameVn, setNameVn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState('');
  const [builderIngredients, setBuilderIngredients] = useState<BuilderEntry[]>([]);
  const [selectorOpen, setSelectorOpen] = useState(false);

  // Direct nutrition fields for editing standard dishes (without ingredient composition)
  const [energy, setEnergy] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carb, setCarb] = useState('');
  const [sodium, setSodium] = useState('0');
  const [calcium, setCalcium] = useState('0');

  const isDirectNutritionEdit = Boolean(
    editingItem && (!editingItem.is_custom || !editingItem.ingredients?.length)
  );

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setNameVn(editingItem.name_vn || '');
      setNameEn(editingItem.name_en || '');
      setCategory(editingItem.category || '');
      setEnergy(String(parseNutrient(editingItem.energy)));
      setProtein(String(parseNutrient(editingItem['Chất đạm'])));
      setFat(String(parseNutrient(editingItem['Chất béo (Fat)'])));
      setCarb(String(parseNutrient(editingItem['Chất bột đường'])));
      setSodium(String(parseNutrient(editingItem.Natri)));
      setCalcium(String(parseNutrient(editingItem.Canxi)));

      const restored: BuilderEntry[] = [];
      for (const li of editingItem.ingredients || []) {
        const ingObj = allIngredients.find((ig) => String(ig.id) === String(li.id));
        if (ingObj) {
          restored.push({
            id: ingObj.id,
            name: ingObj.name_vn || 'Nguyên liệu',
            amount_g: li.amount_g,
            energy: parseNutrient(ingObj.energy),
            protein: parseNutrient(ingObj['Chất đạm']),
            fat: parseNutrient(ingObj['Chất béo (Fat)']),
            carb: parseNutrient(ingObj['Chất bột đường']),
            sodium: parseNutrient(ingObj.Natri),
            calcium: parseNutrient(ingObj.Canxi),
          });
        }
      }
      setBuilderIngredients(restored);
    } else {
      setNameVn('');
      setNameEn('');
      setCategory('');
      setBuilderIngredients([]);
      setEnergy('');
      setProtein('');
      setFat('');
      setCarb('');
      setSodium('0');
      setCalcium('0');
    }
  }, [open, editingItem, allIngredients]);

  const totals = useMemo(() => {
    return builderIngredients.reduce(
      (acc, bi) => {
        const factor = bi.amount_g / 100;
        return {
          energy: acc.energy + bi.energy * factor,
          protein: acc.protein + bi.protein * factor,
          fat: acc.fat + bi.fat * factor,
          carb: acc.carb + bi.carb * factor,
          sodium: acc.sodium + bi.sodium * factor,
          calcium: acc.calcium + bi.calcium * factor,
        };
      },
      { energy: 0, protein: 0, fat: 0, carb: 0, sodium: 0, calcium: 0 }
    );
  }, [builderIngredients]);

  const handleAddIngredient = (item: IngredientItem) => {
    if (builderIngredients.some((bi) => String(bi.id) === String(item.id))) {
      showToast('Nguyên liệu này đã có trong danh sách', 'danger');
      return;
    }
    setBuilderIngredients((prev) => [
      ...prev,
      {
        id: item.id,
        name: item.name_vn || 'Nguyên liệu',
        amount_g: 100,
        energy: parseNutrient(item.energy),
        protein: parseNutrient(item['Chất đạm']),
        fat: parseNutrient(item['Chất béo (Fat)']),
        carb: parseNutrient(item['Chất bột đường']),
        sodium: parseNutrient(item.Natri),
        calcium: parseNutrient(item.Canxi),
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isDirectNutritionEdit && editingItem) {
      const updatedDish: DishItem = {
        ...editingItem,
        category,
        name_vn: nameVn,
        name_en: nameEn,
        energy: `${(parseFloat(energy) || 0).toFixed(1)}#kcal`,
        'Chất đạm': `${(parseFloat(protein) || 0).toFixed(1)}#g`,
        'Chất béo (Fat)': `${(parseFloat(fat) || 0).toFixed(1)}#g`,
        'Chất bột đường': `${(parseFloat(carb) || 0).toFixed(1)}#g`,
        Natri: `${(parseFloat(sodium) || 0).toFixed(1)}#mg`,
        Canxi: `${(parseFloat(calcium) || 0).toFixed(1)}#mg`,
      };
      await onSave(updatedDish);
      return;
    }

    if (builderIngredients.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 nguyên liệu cho món ăn!', 'danger');
      return;
    }

    const dishData: DishItem = {
      id: editingItem ? editingItem.id : `CUST-DISH-${Date.now()}`,
      category,
      name_vn: nameVn,
      name_en: nameEn,
      ingredients: builderIngredients.map((bi) => ({ id: bi.id, amount_g: bi.amount_g })),
      energy: `${totals.energy.toFixed(1)}#kcal`,
      'Chất đạm': `${totals.protein.toFixed(1)}#g`,
      'Chất béo (Fat)': `${totals.fat.toFixed(1)}#g`,
      'Chất bột đường': `${totals.carb.toFixed(1)}#g`,
      Natri: `${totals.sodium.toFixed(1)}#mg`,
      Canxi: `${totals.calcium.toFixed(1)}#mg`,
      ...(editingItem?.img_path ? { img_path: editingItem.img_path } : {}),
    };
    await onSave(dishData);
  };

  return (
    <>
      <Modal
        open={open}
        title={editingItem ? 'Chỉnh sửa món ăn' : 'Tạo món ăn tùy chỉnh'}
        onClose={onClose}
        maxWidth={700}
      >
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Tên món ăn (Tiếng Việt)</label>
            <input
              type="text"
              className="form-control"
              value={nameVn}
              onChange={(e) => setNameVn(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Tên món ăn (Tiếng Anh)</label>
            <input
              type="text"
              className="form-control"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Danh mục món</label>
            <input
              type="text"
              className="form-control"
              placeholder="Món canh, món mặn..."
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            />
          </div>

          {isDirectNutritionEdit ? (
            <>
              <h4 style={{ margin: '18px 0 10px 0', fontSize: 13, textTransform: 'uppercase' }}>
                Giá trị dinh dưỡng
              </h4>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Năng lượng (kcal)</label>
                  <input
                    type="number"
                    className="form-control"
                    step="0.1"
                    value={energy}
                    onChange={(e) => setEnergy(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Chất đạm (g)</label>
                  <input
                    type="number"
                    className="form-control"
                    step="0.1"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Chất béo (g)</label>
                  <input
                    type="number"
                    className="form-control"
                    step="0.1"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Chất bột đường (g)</label>
                  <input
                    type="number"
                    className="form-control"
                    step="0.1"
                    value={carb}
                    onChange={(e) => setCarb(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Natri (mg)</label>
                  <input
                    type="number"
                    className="form-control"
                    step="0.1"
                    value={sodium}
                    onChange={(e) => setSodium(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Canxi (mg)</label>
                  <input
                    type="number"
                    className="form-control"
                    step="0.1"
                    value={calcium}
                    onChange={(e) => setCalcium(e.target.value)}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <h4 style={{ margin: '20px 0 10px 0', fontSize: 13, textTransform: 'uppercase' }}>
                Nguyên liệu tạo thành
              </h4>
              <div className="builder-list">
                {builderIngredients.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      color: 'var(--text-secondary)',
                      padding: 10,
                      fontStyle: 'italic',
                      fontSize: 13,
                    }}
                  >
                    Chưa chọn nguyên liệu nào.
                  </div>
                ) : (
                  builderIngredients.map((bi, idx) => (
                    <div key={String(bi.id)} className="builder-row">
                      <span className="builder-name">{bi.name}</span>
                      <input
                        type="number"
                        className="form-control builder-input"
                        min={1}
                        value={bi.amount_g}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setBuilderIngredients((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, amount_g: val } : item))
                          );
                        }}
                      />
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>g</span>
                      <button
                        type="button"
                        className="builder-remove"
                        onClick={() =>
                          setBuilderIngredients((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Xóa
                      </button>
                    </div>
                  ))
                )}
              </div>
              <button
                type="button"
                className="btn"
                style={{ marginTop: 10, width: '100%' }}
                onClick={() => setSelectorOpen(true)}
              >
                + THÊM NGUYÊN LIỆU
              </button>

              <div className="nutrition-preview" style={{ marginTop: 20 }}>
                <strong>Dự kiến giá trị dinh dưỡng của món ăn:</strong>
                <div className="preview-grid">
                  <div className="preview-item">
                    Kcal: <strong>{totals.energy.toFixed(1)}</strong>
                  </div>
                  <div className="preview-item">
                    Đạm: <strong>{totals.protein.toFixed(1)}g</strong>
                  </div>
                  <div className="preview-item">
                    Béo: <strong>{totals.fat.toFixed(1)}g</strong>
                  </div>
                  <div className="preview-item">
                    Carb: <strong>{totals.carb.toFixed(1)}g</strong>
                  </div>
                </div>
              </div>
            </>
          )}

          <div style={{ marginTop: 25, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              HỦY
            </button>
            <button type="submit" className="btn btn-primary">
              LƯU MÓN ĂN
            </button>
          </div>
        </form>
      </Modal>

      <ItemSelectorModal
        open={selectorOpen}
        title="Chọn nguyên liệu"
        items={allIngredients}
        onSelect={handleAddIngredient}
        onClose={() => setSelectorOpen(false)}
      />
    </>
  );
}
