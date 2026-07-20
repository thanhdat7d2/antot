'use client';

import React, { useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';

export interface SelectableItem {
  id: string | number;
  name_vn?: string;
  name_en?: string;
  category?: string;
}

interface ItemSelectorModalProps<T extends SelectableItem> {
  open: boolean;
  title: string;
  items: T[];
  onSelect: (item: T) => void;
  onClose: () => void;
}

export default function ItemSelectorModal<T extends SelectableItem>({
  open,
  title,
  items,
  onSelect,
  onClose,
}: ItemSelectorModalProps<T>) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return items
      .filter(
        (item) =>
          (item.name_vn && item.name_vn.toLowerCase().includes(q)) ||
          (item.name_en && item.name_en.toLowerCase().includes(q)) ||
          (item.category && item.category.toLowerCase().includes(q))
      )
      .slice(0, 50);
  }, [items, search]);

  return (
    <Modal open={open} title={title} onClose={onClose} maxWidth={500} zIndex={1100}>
      <div className="form-group">
        <input
          type="text"
          className="form-control"
          placeholder="Tìm kiếm..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="selector-list">
        {filtered.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--text-secondary)',
              padding: 20,
              fontStyle: 'italic',
              fontSize: 13,
            }}
          >
            Không thấy kết quả nào.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={String(item.id)}
              className="selector-row"
              onClick={() => {
                onSelect(item);
                setSearch('');
                onClose();
              }}
            >
              <div>
                <div className="selector-name">{item.name_vn || 'Chưa đặt tên'}</div>
                <div className="selector-cat">{item.category || ''}</div>
              </div>
              <button
                type="button"
                className="btn"
                style={{ padding: '4px 10px', fontSize: 11 }}
              >
                CHỌN
              </button>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
