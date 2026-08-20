import { NextResponse } from 'next/server';
import { isDevDatabaseWritable, readBaseData, readUserData, writeBaseData, writeUserData } from '@/lib/storage';

interface UpdateItemBody {
  id?: string | number;
  type?: 'dish' | 'ingredient' | 'meal';
  is_custom?: boolean;
  fields?: Record<string, unknown>;
}

export async function POST(request: Request) {
  if (!isDevDatabaseWritable()) {
    return NextResponse.json(
      { status: 'error', message: 'Official database updates are restricted to developer mode.' },
      { status: 403 }
    );
  }
  const data = (await request.json()) as UpdateItemBody;
  const { id: itemId, type: itemType, is_custom: isCustom = false, fields: updatedFields = {} } = data;

  if (!itemId || !itemType) {
    return NextResponse.json(
      { status: 'error', message: 'Missing item ID or type' },
      { status: 400 }
    );
  }

  if (itemType === 'meal') {
    const meals = await readUserData<Array<Record<string, unknown>>>('meals.json', []);
    let found = false;
    const updated = meals.map((item) => {
      if (String(item.id) === String(itemId)) {
        found = true;
        return { ...item, ...updatedFields };
      }
      return item;
    });
    if (!found) {
      return NextResponse.json({ status: 'error', message: 'Meal not found' }, { status: 404 });
    }
    await writeUserData('meals.json', updated);
    return NextResponse.json({ status: 'success', message: 'Meal updated successfully' });
  }

  if (isCustom) {
    const filename = itemType === 'dish' ? 'custom_dish.json' : 'custom_ingredient.json';
    const items = await readUserData<Array<Record<string, unknown>>>(filename, []);
    let found = false;

    const updated = items.map((item) => {
      if (String(item.id) === String(itemId)) {
        found = true;
        return { ...item, ...updatedFields };
      }
      return item;
    });

    if (!found) {
      updated.push({ ...updatedFields, id: itemId });
    }

    await writeUserData(filename, updated);
    return NextResponse.json({ status: 'success', message: 'Custom item updated successfully' });
  }

  const filename = itemType === 'dish' ? 'dish.json' : 'ingredient.json';
  const items = await readBaseData<Array<Record<string, unknown>>>(filename, []);
  let found = false;

  const updated = items.map((item) => {
    if (String(item.id) === String(itemId)) {
      found = true;
      return { ...item, ...updatedFields };
    }
    return item;
  });

  if (!found) {
    return NextResponse.json({ status: 'error', message: 'Standard item not found' }, { status: 404 });
  }

  await writeBaseData(filename, updated);
  return NextResponse.json({ status: 'success', message: 'Item updated successfully' });
}
