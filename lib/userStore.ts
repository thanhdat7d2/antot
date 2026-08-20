import type { UserWorkspaceData } from './types';

const STORAGE_KEY = 'antot_user_workspace_v1';

export const EMPTY_USER_WORKSPACE: UserWorkspaceData = {
  version: 1,
  profile: null,
  customIngredients: [],
  customDishes: [],
  ingredientOverrides: {},
  dishOverrides: {},
  meals: [],
  dayMenus: [],
  weekMenus: [],
};

export function loadUserWorkspace(): UserWorkspaceData {
  if (typeof window === 'undefined') return EMPTY_USER_WORKSPACE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_USER_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<UserWorkspaceData>;
    return {
      ...EMPTY_USER_WORKSPACE,
      ...parsed,
      version: 1,
      customIngredients: Array.isArray(parsed.customIngredients) ? parsed.customIngredients : [],
      customDishes: Array.isArray(parsed.customDishes) ? parsed.customDishes : [],
      ingredientOverrides:
        parsed.ingredientOverrides && typeof parsed.ingredientOverrides === 'object'
          ? parsed.ingredientOverrides
          : {},
      dishOverrides:
        parsed.dishOverrides && typeof parsed.dishOverrides === 'object'
          ? parsed.dishOverrides
          : {},
      meals: Array.isArray(parsed.meals) ? parsed.meals : [],
      dayMenus: Array.isArray(parsed.dayMenus) ? parsed.dayMenus : [],
      weekMenus: Array.isArray(parsed.weekMenus) ? parsed.weekMenus : [],
    };
  } catch {
    return EMPTY_USER_WORKSPACE;
  }
}

export function saveUserWorkspace(data: UserWorkspaceData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Failed to persist user workspace to localStorage:', err);
  }
}

export function exportUserWorkspaceToFile(data: UserWorkspaceData): void {
  const payload: UserWorkspaceData = {
    ...data,
    version: 1,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `antot-user-data-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function parseUserWorkspaceFile(file: File): Promise<UserWorkspaceData> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<UserWorkspaceData>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Định dạng tệp dữ liệu không hợp lệ');
  }
  return {
    ...EMPTY_USER_WORKSPACE,
    ...parsed,
    version: 1,
    customIngredients: Array.isArray(parsed.customIngredients) ? parsed.customIngredients : [],
    customDishes: Array.isArray(parsed.customDishes) ? parsed.customDishes : [],
    ingredientOverrides:
      parsed.ingredientOverrides && typeof parsed.ingredientOverrides === 'object'
        ? parsed.ingredientOverrides
        : {},
    dishOverrides:
      parsed.dishOverrides && typeof parsed.dishOverrides === 'object' ? parsed.dishOverrides : {},
    meals: Array.isArray(parsed.meals) ? parsed.meals : [],
    dayMenus: Array.isArray(parsed.dayMenus) ? parsed.dayMenus : [],
    weekMenus: Array.isArray(parsed.weekMenus) ? parsed.weekMenus : [],
  };
}

export async function compressImageToDataUrl(file: File, maxSize = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải hình ảnh hợp lệ'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/webp', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
