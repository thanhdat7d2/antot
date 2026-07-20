'use client';

import React from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: number;
  zIndex?: number;
  children: React.ReactNode;
}

export default function Modal({
  open,
  title,
  onClose,
  maxWidth = 600,
  zIndex = 1000,
  children,
}: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      style={{ zIndex }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-container" style={{ maxWidth }}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Đóng">
            &times;
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
