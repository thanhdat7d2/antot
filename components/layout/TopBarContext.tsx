'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';

export interface TopBarTab {
  id: string;
  label: string;
}

interface TopBarTabConfig {
  tabs: TopBarTab[];
  activeTab: string;
  onSelect: (id: string) => void;
}

interface TopBarContextValue {
  config: TopBarTabConfig | null;
  setConfig: (config: TopBarTabConfig | null) => void;
}

const TopBarContext = createContext<TopBarContextValue | undefined>(undefined);

export function TopBarProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfigState] = useState<TopBarTabConfig | null>(null);

  const setConfig = useCallback((next: TopBarTabConfig | null) => {
    setConfigState(next);
  }, []);

  return (
    <TopBarContext.Provider value={{ config, setConfig }}>
      {children}
    </TopBarContext.Provider>
  );
}

export function useTopBar() {
  const ctx = useContext(TopBarContext);
  if (!ctx) {
    throw new Error('useTopBar must be used within TopBarProvider');
  }
  return ctx;
}
