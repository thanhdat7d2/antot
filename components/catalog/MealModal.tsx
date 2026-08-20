'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import ItemSelectorModal from '@/components/catalog/ItemSelectorModal';
import { useToast } from '@/components/ui/ToastProvider';
import { parseNutrient } from '@/lib/nutrition';
import type { DishItem, MealItem } from '@/lib/types';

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

interface MealModalProps {
  open: boolean;
  editingItem: MealItem | null;
  allDishes: DishItem[];
  onClose: () => void;
  onSave: (item: MealItem) => Promise<void>;
}

export default function MealModal({
  open,
  editingItem,
  allDishes,
  onClose,
  onSave,
}: MealModalProps) {
  const { showToast } = useToast();
  const [mealName, setMealName] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('Sáng');
  const [builderDishes, setBuilderDishes] = useState<BuilderEntry[]>([]);
  const [selectorOpen, setSelectorOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setMealName(editingItem.name || '');
      setTimeOfDay(editingItem.time_of_day || 'Sáng');
      const restored: BuilderEntry[] = [];
      for (const ld of editingItem.dishes || []) {
        const dishObj = allDishes.find((dh) => String(dh.id) === String(ld.id));
        if (dishObj) {
          restored.push({
            id: dishObj.id,
            name: dishObj.name_vn || 'Món ăn',
            amount_g: ld.amount_g,
            energy: parseNutrient(dishObj.energy),
            protein: parseNutrient(dishObj['Chất đạm']),
            fat: parseNutrient(dishObj['Chất béo (Fat)']),
            carb: parseNutrient(dishObj['Chất bột đường']),
            sodium: parseNutrient(dishObj.Natri),
            calcium: parseNutrient(dishObj.Canxi),
          });
        }
      }
      setBuilderDishes(restored);
    } else {
      setMealName('');
      setTimeOfDay('Sáng');
      setBuilderDishes([]);
    }
  }, [open, editingItem, allDishes]);

  const totals = useMemo(() => {
    return builderDishes.reduce(
      (acc, bd) => {
        const factor = bd.amount_g / 100;
        return {
          energy: acc.energy + bd.energy * factor,
          protein: acc.protein + bd.protein * factor,
          fat: acc.fat + bd.fat * factor,
          carb: acc.carb + bd.carb * factor,
          sodium: acc.sodium + bd.sodium * factor,
          calcium: acc.calcium + bd.calcium * factor,
        };
      },
      { energy: 0, protein: 0, fat: 0, carb: 0, sodium: 0, calcium: 0 }
    );
  }, [builderDishes]);

  const handleAddDish = (item: DishItem) => {
    if (builderDishes.some((bd) => String(bd.id) === String(item.id))) {
      showToast('Món ăn này đã có trong danh sách', 'danger');
      return;
    }
    setBuilderDishes((prev) => [
      ...prev,
      {
        id: item.id,
        name: item.name_vn || 'Món ăn',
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
    if (builderDishes.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 món ăn cho bữa ăn!', 'danger');
      return;
    }

    const mealData: MealItem = {
      id: editingItem ? editingItem.id : `CUST-MEAL-${Date.now()}`,
      name: mealName,
      time_of_day: timeOfDay,
      dishes: builderDishes.map((bd) => ({ id: bd.id, amount_g: bd.amount_g })),
      energy: `${totals.energy.toFixed(1)}#kcal`,
      'Chất đạm': `${totals.protein.toFixed(1)}#g`,
      'Chất béo (Fat)': `${totals.fat.toFixed(1)}#g`,
      'Chất bột đường': `${totals.carb.toFixed(1)}#g`,
      Natri: `${totals.sodium.toFixed(1)}#mg`,
      Canxi: `${totals.calcium.toFixed(1)}#mg`,
      ...(editingItem?.img_path ? { img_path: editingItem.img_path } : {}),
    };
    await onSave(mealData);
  };

  return (
    <>
      <Modal
        open={open}
        title={editingItem ? 'Chỉnh sửa bữa ăn' : 'Tạo bữa ăn tùy chỉnh'}
        onClose={onClose}
        maxWidth={700}
      >
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Tên bữa ăn</label>
            <input
              type="text"
              className="form-control"
              placeholder="BỮA SÁNG MÙA HÈ, COMBO TẬP THỂ HÌNH..."
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Thời gian trong ngày</label>
            <select
              className="form-control"
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value)}
              required
            >
              <option value="Sáng">Sáng</option>
              <option value="Trưa">Trưa</option>
              <option value="Chiều">Chiều</option>
              <option value="Tối">Tối</option>
              <option value="Xế">Xế</option>
            </select>
          </div>

          <h4 style={{ margin: '20px 0 10px 0', fontSize: 13, textTransform: 'uppercase' }}>
            Món ăn tạo thành
          </h4>
          <div className="builder-list">
            {builderDishes.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  color: 'var(--text-secondary)',
                  padding: 10,
                  fontStyle: 'italic',
                  fontSize: 13,
                }}
              >
                Chưa chọn món ăn nào.
              </div>
            ) : (
              builderDishes.map((bd, idx) => (
                <div key={String(bd.id)} className="builder-row">
                  <span className="builder-name">{bd.name}</span>
                  <input
                    type="number"
                    className="form-control builder-input"
                    min={1}
                    value={bd.amount_g}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setBuilderDishes((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, amount_g: val } : item))
                      );
                    }}
                  />
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>g</span>
                  <button
                    type="button"
                    className="builder-remove"
                    onClick={() => setBuilderDishes((prev) => prev.filter((_, i) => i !== idx))}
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
            + THÊM MÓN ĂN
          </button>

          <div className="nutrition-preview" style={{ marginTop: 20 }}>
            <strong>Dự kiến giá trị dinh dưỡng của bữa ăn:</strong>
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

          <div style={{ marginTop: 25, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              HỦY
            </button>
            <button type="submit" className="btn btn-primary">
              LƯU BỮA ĂN
            </button>
          </div>
        </form>
      </Modal>

      <ItemSelectorModal
        open={selectorOpen}
        title="Chọn món ăn"
        items={allDishes}
        onSelect={handleAddDish}
        onClose={() => setSelectorOpen(false)}
      />
    </>
  );
}
