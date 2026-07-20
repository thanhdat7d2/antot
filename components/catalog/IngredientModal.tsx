'use client';

import React, { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { parseNutrient } from '@/lib/nutrition';
import type { IngredientItem } from '@/lib/types';

interface IngredientModalProps {
  open: boolean;
  editingItem: IngredientItem | null;
  onClose: () => void;
  onSave: (item: IngredientItem) => Promise<void>;
}

export default function IngredientModal({
  open,
  editingItem,
  onClose,
  onSave,
}: IngredientModalProps) {
  const [nameVn, setNameVn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState('');
  const [portion, setPortion] = useState('100#g');
  const [energy, setEnergy] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carb, setCarb] = useState('');
  const [sodium, setSodium] = useState('0');
  const [calcium, setCalcium] = useState('0');

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setNameVn(editingItem.name_vn || '');
      setNameEn(editingItem.name_en || '');
      setCategory(editingItem.category || '');
      setPortion(editingItem.portion || '100#g');
      setEnergy(String(parseNutrient(editingItem.energy)));
      setProtein(String(parseNutrient(editingItem['Chất đạm'])));
      setFat(String(parseNutrient(editingItem['Chất béo (Fat)'])));
      setCarb(String(parseNutrient(editingItem['Chất bột đường'])));
      setSodium(String(parseNutrient(editingItem.Natri)));
      setCalcium(String(parseNutrient(editingItem.Canxi)));
    } else {
      setNameVn('');
      setNameEn('');
      setCategory('');
      setPortion('100#g');
      setEnergy('');
      setProtein('');
      setFat('');
      setCarb('');
      setSodium('0');
      setCalcium('0');
    }
  }, [open, editingItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ingData: IngredientItem = {
      id: editingItem ? editingItem.id : `CUST-ING-${Date.now()}`,
      category,
      name_vn: nameVn,
      name_en: nameEn,
      portion,
      energy: `${(parseFloat(energy) || 0).toFixed(1)}#kcal`,
      'Chất đạm': `${(parseFloat(protein) || 0).toFixed(1)}#g`,
      'Chất béo (Fat)': `${(parseFloat(fat) || 0).toFixed(1)}#g`,
      'Chất bột đường': `${(parseFloat(carb) || 0).toFixed(1)}#g`,
      Natri: `${(parseFloat(sodium) || 0).toFixed(1)}#mg`,
      Canxi: `${(parseFloat(calcium) || 0).toFixed(1)}#mg`,
      ...(editingItem?.img_path ? { img_path: editingItem.img_path } : {}),
    };
    await onSave(ingData);
  };

  return (
    <Modal
      open={open}
      title={editingItem ? 'Chỉnh sửa nguyên liệu' : 'Tạo nguyên liệu tùy chỉnh'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Tên tiếng Việt</label>
          <input
            type="text"
            className="form-control"
            value={nameVn}
            onChange={(e) => setNameVn(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label className="form-label">Tên tiếng Anh</label>
          <input
            type="text"
            className="form-control"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Danh mục</label>
            <input
              type="text"
              className="form-control"
              placeholder="Sữa và sản phẩm..."
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Định lượng mẫu</label>
            <input
              type="text"
              className="form-control"
              placeholder="100#g"
              value={portion}
              onChange={(e) => setPortion(e.target.value)}
              required
            />
          </div>
        </div>

        <h4 style={{ margin: '15px 0 10px 0', fontSize: 13, textTransform: 'uppercase' }}>
          Giá trị dinh dưỡng (mỗi 100g)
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

        <div style={{ marginTop: 25, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn" onClick={onClose}>
            HỦY
          </button>
          <button type="submit" className="btn btn-primary">
            LƯU NGUYÊN LIỆU
          </button>
        </div>
      </form>
    </Modal>
  );
}
