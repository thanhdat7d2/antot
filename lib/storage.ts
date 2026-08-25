import fs from 'fs/promises';
import path from 'path';
import type { CategoriesData, DishItem, IngredientItem } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const USER_DATA_DIR = path.join(DATA_DIR, 'user_data');

export function isDevDatabaseWritable(): boolean {
  return process.env.NODE_ENV === 'development' || process.env.ENABLE_DEV_DB === 'true';
}

export async function readBaseData<T>(filename: string, fallback: T): Promise<T> {
  const filepath = path.join(DATA_DIR, filename);
  try {
    const content = await fs.readFile(filepath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return fallback;
  }
}

export async function writeBaseData<T>(filename: string, data: T): Promise<void> {
  const filepath = path.join(DATA_DIR, filename);
  await fs.mkdir(path.dirname(filepath), { recursive: true });
  await fs.writeFile(filepath, JSON.stringify(data, null, 4), 'utf-8');
}

export async function readUserData<T>(filename: string, fallback: T): Promise<T> {
  const filepath = path.join(USER_DATA_DIR, filename);
  try {
    const content = await fs.readFile(filepath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return fallback;
  }
}

export async function writeUserData<T>(filename: string, data: T): Promise<void> {
  const filepath = path.join(USER_DATA_DIR, filename);
  await fs.mkdir(path.dirname(filepath), { recursive: true });
  await fs.writeFile(filepath, JSON.stringify(data, null, 4), 'utf-8');
}

export async function getCategories(): Promise<CategoriesData> {
  const filepath = path.join(USER_DATA_DIR, 'categories.json');
  try {
    const content = await fs.readFile(filepath, 'utf-8');
    return JSON.parse(content) as CategoriesData;
  } catch {
    const ingCats = new Set<string>();
    const [baseIngs, customIngs, baseDishes, customDishes] = await Promise.all([
      readBaseData<IngredientItem[]>('ingredient.json', []),
      readUserData<IngredientItem[]>('custom_ingredient.json', []),
      readBaseData<DishItem[]>('dish.json', []),
      readUserData<DishItem[]>('custom_dish.json', []),
    ]);

    for (const item of [...baseIngs, ...customIngs]) {
      if (item.category) ingCats.add(item.category);
    }

    const dishCats = new Set<string>();
    for (const item of [...baseDishes, ...customDishes]) {
      if (item.category) dishCats.add(item.category);
    }

    const cats: CategoriesData = {
      ingredient: Array.from(ingCats).sort(),
      dish: Array.from(dishCats).sort(),
    };
    await writeUserData('categories.json', cats);
    return cats;
  }
}

export async function getCategoryImages(): Promise<Record<string, string>> {
  const dir = path.join(process.cwd(), 'public', 'category_img');
  try {
    const files = await fs.readdir(dir);
    const map: Record<string, string> = {};
    for (const file of files) {
      const ext = path.extname(file);
      if (!ext) continue;
      const base = path.basename(file, ext).normalize('NFC');
      map[base] = `/category_img/${encodeURIComponent(file)}`;
    }
    return map;
  } catch {
    return {};
  }
}

export async function getPicturedIngredientIds(): Promise<string[]> {
  const ingredients = await readBaseData<IngredientItem[]>('ingredient.json', []);
  const results = await Promise.all(
    ingredients.map(async (item) => {
      if (!item.img_path) return null;
      const fullPath = path.join(process.cwd(), 'public', item.img_path);
      try {
        await fs.access(fullPath);
        return String(item.id);
      } catch {
        return null;
      }
    })
  );
  return results.filter((id): id is string => id !== null);
}
