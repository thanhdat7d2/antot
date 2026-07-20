import fs from 'fs/promises';
import path from 'path';
import type { CategoriesData, DishItem, IngredientItem } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const USER_DATA_DIR = path.join(DATA_DIR, 'user_data');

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
