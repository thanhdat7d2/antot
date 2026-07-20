'use client';

import React, { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';

interface CategoryEntry {
  original: string | null;
  value: string;
}

interface CategoryModalProps {
  open: boolean;
  type: 'ingredient' | 'dish';
  categories: string[];
  onClose: () => void;
  onSave: (payload: {
    type: 'ingredient' | 'dish';
    categories: string[];
    rename_map: Record<string, string>;
    deleted: string[];
  }) => Promise<void>;
}

export default function CategoryModal({
  open,
  type,
  categories,
  onClose,
  onSave,
}: CategoryModalProps) {
  const { showToast } = useToast();
  const [entries, setEntries] = useState<CategoryEntry[]>([]);
  const [deleted, setDeleted] = useState<string[]>([]);
  const [newCat, setNewCat] = useState('');

  useEffect(() => {
    if (!open) return;
    setEntries(categories.map((c) => ({ original: c, value: c })));
    setDeleted([]);
    setNewCat('');
  }, [open, categories]);

  const handleAdd = () => {
    const val = newCat.trim();
    if (!val) return;
    if (entries.some((e) => e.value.trim() === val)) {
      showToast('Danh mục này đã tồn tại', 'danger');
      return;
    }
    setEntries((prev) => [...prev, { original: null, value: val }]);
    setNewCat('');
  };

  const handleDelete = (idx: number) => {
    const entry = entries[idx];
    if (entry.original) {
      setDeleted((prev) => [...prev, entry.original!]);
    }
    setEntries((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    const renameMap: Record<string, string> = {};
    for (const entry of entries) {
      const trimmed = entry.value.trim();
      if (entry.original && trimmed && trimmed !== entry.original) {
        renameMap[entry.original] = trimmed;
      }
    }
    const cleanCats = entries.map((e) => e.value.trim()).filter(Boolean);
    await onSave({
      type,
      categories: cleanCats,
      rename_map: renameMap,
      deleted,
    });
  };

  return (
    <Modal
      open={open}
      title={`Quản lý danh mục (${type === 'ingredient' ? 'Nguyên liệu' : 'Món ăn'})`}
      onClose={onClose}
      maxWidth={550}
      zIndex={1050}
    >
      <div style={{ maxHeight: 300, overflowY: 'auto', marginBottom: 20 }}>
        {entries.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--text-secondary)',
              padding: 10,
              fontStyle: 'italic',
              fontSize: 13,
            }}
          >
            Chưa có danh mục nào.
          </div>
        ) : (
          entries.map((entry, idx) => (
            <div key={idx} className="builder-row" style={{ gap: 10 }}>
              <input
                type="text"
                className="form-control"
                style={{ flex: 1 }}
                value={entry.value}
                onChange={(e) => {
                  const next = e.target.value;
                  setEntries((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, value: next } : item))
                  );
                }}
              />
              <button
                type="button"
                className="btn btn-danger"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => handleDelete(idx)}
              >
                XÓA
              </button>
            </div>
          ))
        )}
      </div>

      <div className="form-group" style={{ display: 'flex', gap: 10 }}>
        <input
          type="text"
          className="form-control"
          placeholder="Tên danh mục mới..."
          value={newCat}
          onChange={(e) => setNewCat(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-primary"
          style={{ whiteSpace: 'nowrap' }}
          onClick={handleAdd}
        >
          THÊM MỚI
        </button>
      </div>

      <div style={{ marginTop: 25, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" className="btn" onClick={onClose}>
          HỦY
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          LƯU THAY ĐỔI
        </button>
      </div>
    </Modal>
  );
}
