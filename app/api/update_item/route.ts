import { NextResponse } from 'next/server';
import { readBaseData, readUserData, writeBaseData, writeUserData } from '@/lib/storage';

interface UpdateItemBody {
  id?: string | number;
  type?: 'dish' | 'ingredient';
  is_custom?: boolean;
  fields?: Record<string, unknown>;
}

export async function POST(request: Request) {
  const data = (await request.json()) as UpdateItemBody;
  const { id: itemId, type: itemType, is_custom: isCustom = false, fields: updatedFields = {} } = data;

  if (!itemId || !itemType) {
    return NextResponse.json(
      { status: 'error', message: 'Missing item ID or type' },
      { status: 400 }
    );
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
    if (String(item.id) === String(itemId) && 'img_path' in updatedFields) {
      found = true;
      return { ...item, img_path: updatedFields.img_path };
    }
    return item;
  });

  if (!found) {
    return NextResponse.json({ status: 'error', message: 'Standard item not found' }, { status: 404 });
  }

  await writeBaseData(filename, updated);
  return NextResponse.json({ status: 'success', message: 'Standard item image updated successfully' });
}
