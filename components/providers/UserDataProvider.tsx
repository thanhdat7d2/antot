'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  EMPTY_USER_WORKSPACE,
  exportUserWorkspaceToFile,
  loadUserWorkspace,
  parseUserWorkspaceFile,
  saveUserWorkspace,
} from '@/lib/userStore';
import type {
  DayMenu,
  DishItem,
  IngredientItem,
  MealItem,
  Profile,
  UserWorkspaceData,
  WeekMenu,
} from '@/lib/types';

interface UserDataContextValue {
  workspace: UserWorkspaceData;
  hydrated: boolean;
  setProfile: (profile: Profile | null) => void;
  setCustomIngredients: (items: IngredientItem[]) => void;
  setCustomDishes: (items: DishItem[]) => void;
  upsertIngredientOverride: (id: string | number, fields: Partial<IngredientItem>) => void;
  upsertDishOverride: (id: string | number, fields: Partial<DishItem>) => void;
  setMeals: (items: MealItem[]) => void;
  setDayMenus: (items: DayMenu[]) => void;
  setWeekMenus: (items: WeekMenu[]) => void;
  exportToFile: () => void;
  importFromFile: (file: File) => Promise<void>;
  resetWorkspace: () => void;
}

const UserDataContext = createContext<UserDataContextValue | undefined>(undefined);

export function UserDataProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<UserWorkspaceData>(EMPTY_USER_WORKSPACE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setWorkspace(loadUserWorkspace());
    setHydrated(true);
  }, []);

  const updateWorkspace = useCallback(
    (updater: (prev: UserWorkspaceData) => UserWorkspaceData) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        saveUserWorkspace(next);
        return next;
      });
    },
    []
  );

  const setProfile = useCallback(
    (profile: Profile | null) => {
      updateWorkspace((prev) => ({ ...prev, profile }));
    },
    [updateWorkspace]
  );

  const setCustomIngredients = useCallback(
    (customIngredients: IngredientItem[]) => {
      updateWorkspace((prev) => ({ ...prev, customIngredients }));
    },
    [updateWorkspace]
  );

  const setCustomDishes = useCallback(
    (customDishes: DishItem[]) => {
      updateWorkspace((prev) => ({ ...prev, customDishes }));
    },
    [updateWorkspace]
  );

  const upsertIngredientOverride = useCallback(
    (id: string | number, fields: Partial<IngredientItem>) => {
      const key = String(id);
      updateWorkspace((prev) => ({
        ...prev,
        ingredientOverrides: {
          ...prev.ingredientOverrides,
          [key]: { ...(prev.ingredientOverrides[key] || {}), ...fields },
        },
      }));
    },
    [updateWorkspace]
  );

  const upsertDishOverride = useCallback(
    (id: string | number, fields: Partial<DishItem>) => {
      const key = String(id);
      updateWorkspace((prev) => ({
        ...prev,
        dishOverrides: {
          ...prev.dishOverrides,
          [key]: { ...(prev.dishOverrides[key] || {}), ...fields },
        },
      }));
    },
    [updateWorkspace]
  );

  const setMeals = useCallback(
    (meals: MealItem[]) => {
      updateWorkspace((prev) => ({ ...prev, meals }));
    },
    [updateWorkspace]
  );

  const setDayMenus = useCallback(
    (dayMenus: DayMenu[]) => {
      updateWorkspace((prev) => ({ ...prev, dayMenus }));
    },
    [updateWorkspace]
  );

  const setWeekMenus = useCallback(
    (weekMenus: WeekMenu[]) => {
      updateWorkspace((prev) => ({ ...prev, weekMenus }));
    },
    [updateWorkspace]
  );

  const exportToFile = useCallback(() => {
    exportUserWorkspaceToFile(workspace);
  }, [workspace]);

  const importFromFile = useCallback(async (file: File) => {
    const imported = await parseUserWorkspaceFile(file);
    saveUserWorkspace(imported);
    setWorkspace(imported);
  }, []);

  const resetWorkspace = useCallback(() => {
    saveUserWorkspace(EMPTY_USER_WORKSPACE);
    setWorkspace(EMPTY_USER_WORKSPACE);
  }, []);

  return (
    <UserDataContext.Provider
      value={{
        workspace,
        hydrated,
        setProfile,
        setCustomIngredients,
        setCustomDishes,
        upsertIngredientOverride,
        upsertDishOverride,
        setMeals,
        setDayMenus,
        setWeekMenus,
        exportToFile,
        importFromFile,
        resetWorkspace,
      }}
    >
      {children}
    </UserDataContext.Provider>
  );
}

export function useUserData() {
  const ctx = useContext(UserDataContext);
  if (!ctx) {
    throw new Error('useUserData must be used within UserDataProvider');
  }
  return ctx;
}
