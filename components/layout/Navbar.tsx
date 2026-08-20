'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTopBar } from '@/components/layout/TopBarContext';

const NAV_ITEMS = [
  { href: '/catalog', label: 'Danh mục' },
  { href: '/menu', label: 'Thực đơn' },
  { href: '/profile', label: 'Hồ sơ' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { config } = useTopBar();

  return (
    <nav className="navbar">
      <div className="nav-primary-group">
        {NAV_ITEMS.map((item, idx) => {
          const isActive = pathname === item.href;
          return (
            <React.Fragment key={item.href}>
              {idx > 0 && <span className="nav-sep" aria-hidden="true">|</span>}
              <Link
                href={item.href}
                className={`nav-link${isActive ? ' active' : ''}`}
              >
                {item.label}
              </Link>
            </React.Fragment>
          );
        })}
      </div>

      {config && config.tabs.length > 0 && (
        <div className="nav-section-tabs" role="tablist">
          {config.tabs.map((tab) => {
            const isSelected = config.activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`nav-tab-btn${isSelected ? ' active' : ''}`}
                onClick={() => config.onSelect(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}
