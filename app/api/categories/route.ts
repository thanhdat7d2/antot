import { NextResponse } from 'next/server';
import {
  getCategories,
  isDevDatabaseWritable,
  readBaseData,
  readUserData,
  writeBaseData,
  writeUserData,
} from '@/lib/storage';
import type { DishItem, IngredientItem } from '@/lib/types';

interface SaveCategoriesBody {
  type: 'ingredient' | 'dish';
  categories: string[];
  rename_map?: Record<string, string>;
  deleted?: string[];
}

export async function GET() {
  const cats = await getCategories();
  return NextResponse.json(cats);
}

export async function POST(request: Request) {
  if (!isDevDatabaseWritable()) {
    return NextResponse.json(
      { status: 'error', message: 'Category updates are restricted to developer mode.' },
      { status: 403 }
    );
  }
  const body = (await request.json()) as SaveCategoriesBody;
  const { type: catType, categories: newCats = [], rename_map: renameMap = {}, deleted = [] } = body;

  if (catType !== 'ingredient' && catType !== 'dish') {
    return NextResponse.json({ status: 'error', message: 'Invalid category type' }, { status: 400 });
  }

  const cats = await getCategories();
  cats[catType] = newCats;
  await writeUserData('categories.json', cats);

  const hasChanges = Object.keys(renameMap).length > 0 || deleted.length > 0;
  if (hasChanges) {
    const updateList = <T extends { category?: string }>(items: T[]): { items: T[]; modified: boolean } => {
      let modified = false;
      const updated = items.map((item) => {
        const cat = item.category;
        if (cat && renameMap[cat]) {
          modified = true;
          return { ...item, category: renameMap[cat] };
        }
        if (cat && deleted.includes(cat)) {
          modified = true;
          return { ...item, category: 'Chưa phân loại' };
        }
        return item;
      });
      return { items: updated, modified };
    };

    if (catType === 'ingredient') {
      const base = await readBaseData<IngredientItem[]>('ingredient.json', []);
      const baseRes = updateList(base);
      if (baseRes.modified) await writeBaseData('ingredient.json', baseRes.items);

      const custom = await readUserData<IngredientItem[]>('custom_ingredient.json', []);
      const customRes = updateList(custom);
      if (customRes.modified) await writeUserData('custom_ingredient.json', customRes.items);
    } else {
      const base = await readBaseData<DishItem[]>('dish.json', []);
      const baseRes = updateList(base);
      if (baseRes.modified) await writeBaseData('dish.json', baseRes.items);

      const custom = await readUserData<DishItem[]>('custom_dish.json', []);
      const customRes = updateList(custom);
      if (customRes.modified) await writeUserData('custom_dish.json', customRes.items);
    }
  }

  return NextResponse.json({ status: 'success', message: 'Categories saved successfully' });
}
