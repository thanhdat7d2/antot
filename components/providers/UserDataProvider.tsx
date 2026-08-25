'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createDemoWorkspace,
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
  SavedGeneratedMenu,
  UserWorkspaceData,
  WeekMenu,
} from '@/lib/types';

interface UserDataContextValue {
  workspace: UserWorkspaceData;
  hydrated: boolean;
  setProfile: (profile: Profile | null) => void;
  toggleFamiliarIngredient: (id: string | number) => void;
  toggleFamiliarDish: (id: string | number) => void;
  setCustomIngredients: (items: IngredientItem[]) => void;
  setCustomDishes: (items: DishItem[]) => void;
  upsertIngredientOverride: (id: string | number, fields: Partial<IngredientItem>) => void;
  upsertDishOverride: (id: string | number, fields: Partial<DishItem>) => void;
  setMeals: (items: MealItem[]) => void;
  setDayMenus: (items: DayMenu[]) => void;
  setWeekMenus: (items: WeekMenu[]) => void;
  saveGeneratedMenu: (menu: SavedGeneratedMenu) => void;
  deleteSavedMenu: (id: string) => void;
  loadDemoProfile: () => void;
  exportToFile: () => void;
  importFromFile: (file: File) => Promise<void>;
  resetWorkspace: () => void;
}

const UserDataContext = createContext<UserDataContextValue | undefined>(undefined);

export function UserDataProvider({
  children,
  defaultFamiliarIngredientIds,
}: {
  children: React.ReactNode;
  defaultFamiliarIngredientIds: string[];
}) {
  const [workspace, setWorkspace] = useState<UserWorkspaceData>(() =>
    createDemoWorkspace(defaultFamiliarIngredientIds)
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setWorkspace(loadUserWorkspace(defaultFamiliarIngredientIds));
    setHydrated(true);
  }, [defaultFamiliarIngredientIds]);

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

  const toggleFamiliarIngredient = useCallback(
    (id: string | number) => {
      const key = String(id);
      updateWorkspace((prev) => {
        const exists = prev.familiarIngredientIds.includes(key);
        return {
          ...prev,
          familiarIngredientIds: exists
            ? prev.familiarIngredientIds.filter((x) => x !== key)
            : [...prev.familiarIngredientIds, key],
        };
      });
    },
    [updateWorkspace]
  );

  const toggleFamiliarDish = useCallback(
    (id: string | number) => {
      const key = String(id);
      updateWorkspace((prev) => {
        const exists = prev.familiarDishIds.includes(key);
        return {
          ...prev,
          familiarDishIds: exists
            ? prev.familiarDishIds.filter((x) => x !== key)
            : [...prev.familiarDishIds, key],
        };
      });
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

  const saveGeneratedMenu = useCallback(
    (menu: SavedGeneratedMenu) => {
      updateWorkspace((prev) => ({
        ...prev,
        savedMenus: [menu, ...prev.savedMenus.filter((m) => m.id !== menu.id)],
      }));
    },
    [updateWorkspace]
  );

  const deleteSavedMenu = useCallback(
    (id: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        savedMenus: prev.savedMenus.filter((m) => m.id !== id),
      }));
    },
    [updateWorkspace]
  );

  const loadDemoProfile = useCallback(() => {
    const demo = createDemoWorkspace(defaultFamiliarIngredientIds);
    saveUserWorkspace(demo);
    setWorkspace(demo);
  }, [defaultFamiliarIngredientIds]);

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
        toggleFamiliarIngredient,
        toggleFamiliarDish,
        setCustomIngredients,
        setCustomDishes,
        upsertIngredientOverride,
        upsertDishOverride,
        setMeals,
        setDayMenus,
        setWeekMenus,
        saveGeneratedMenu,
        deleteSavedMenu,
        loadDemoProfile,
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
