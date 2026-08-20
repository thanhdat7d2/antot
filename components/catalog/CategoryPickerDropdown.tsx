'use client';

import React, { useEffect, useRef, useState } from 'react';

interface CategoryPickerDropdownProps {
  categories: string[];
  categoryImages: Record<string, string>;
  selectedCategory: string;
  onSelect: (category: string) => void;
}

export default function CategoryPickerDropdown({
  categories,
  categoryImages,
  selectedCategory,
  onSelect,
}: CategoryPickerDropdownProps) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handlePick = (cat: string) => {
    onSelect(cat);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="category-dropdown-wrap">
      <button
        type="button"
        className={`category-picker-trigger${selectedCategory ? ' has-filter' : ''}${
          open ? ' open' : ''
        }`}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        title="Chọn danh mục"
      >
        <span className="category-trigger-label">
          {selectedCategory || 'Tất cả danh mục'}
        </span>
        <span className="category-trigger-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className="category-dropdown-panel" role="listbox" aria-label="Danh mục">
          <div className="category-picker-grid">
            <button
              type="button"
              className={`category-tile${selectedCategory === '' ? ' active' : ''}`}
              onClick={() => handlePick('')}
            >
              <div className="category-tile-img-wrap category-tile-all">
                <span>Tất cả</span>
              </div>
              <span className="category-tile-title">Tất cả danh mục</span>
            </button>

            {categories.map((cat) => {
              const imgSrc = categoryImages[cat.normalize('NFC')];
              const isBroken = broken[cat];
              const isActive = selectedCategory === cat;

              return (
                <button
                  key={cat}
                  type="button"
                  className={`category-tile${isActive ? ' active' : ''}`}
                  onClick={() => handlePick(cat)}
                >
                  <div className="category-tile-img-wrap">
                    {imgSrc && !isBroken ? (
                      <img
                        src={imgSrc}
                        alt={cat}
                        className="category-tile-img"
                        loading="lazy"
                        decoding="async"
                        onError={() => setBroken((prev) => ({ ...prev, [cat]: true }))}
                      />
                    ) : (
                      <div className="category-tile-placeholder">
                        <span>{cat.charAt(0).toUpperCase()}</span>
                      </div>
                    )}
                  </div>
                  <span className="category-tile-title">{cat}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
