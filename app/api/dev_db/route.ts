import { NextResponse } from 'next/server';
import { isDevDatabaseWritable, readBaseData, writeBaseData } from '@/lib/storage';

interface DevDbBody {
  action: 'create' | 'update' | 'delete';
  type: 'ingredient' | 'dish';
  id?: string | number;
  item?: Record<string, unknown>;
  fields?: Record<string, unknown>;
}

export async function POST(request: Request) {
  if (!isDevDatabaseWritable()) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Official database updates are restricted to developer mode.',
      },
      { status: 403 }
    );
  }

  const body = (await request.json()) as DevDbBody;
  const { action, type, id, item, fields } = body;

  if (type !== 'ingredient' && type !== 'dish') {
    return NextResponse.json({ status: 'error', message: 'Invalid type' }, { status: 400 });
  }

  const filename = type === 'dish' ? 'dish.json' : 'ingredient.json';
  const items = await readBaseData<Array<Record<string, unknown>>>(filename, []);

  if (action === 'create') {
    if (!item) {
      return NextResponse.json({ status: 'error', message: 'Missing item payload' }, { status: 400 });
    }
    const clean = { ...item };
    delete clean.is_custom;

    if (type === 'ingredient') {
      const numericIds = items.map((i) => Number(i.id)).filter((n) => !Number.isNaN(n));
      const nextId = (numericIds.length > 0 ? Math.max(...numericIds) : 10000) + 1;
      clean.id = nextId;
    } else {
      clean.id = `VPF-${Date.now()}`;
    }

    items.push(clean);
    await writeBaseData(filename, items);
    return NextResponse.json({ status: 'success', item: clean });
  }

  if (action === 'update') {
    if (id === undefined || !fields) {
      return NextResponse.json({ status: 'error', message: 'Missing id or fields' }, { status: 400 });
    }
    const cleanFields = { ...fields };
    delete cleanFields.is_custom;

    let updatedItem: Record<string, unknown> | null = null;
    const nextItems = items.map((entry) => {
      if (String(entry.id) === String(id)) {
        updatedItem = { ...entry, ...cleanFields };
        return updatedItem;
      }
      return entry;
    });

    if (!updatedItem) {
      return NextResponse.json({ status: 'error', message: 'Item not found' }, { status: 404 });
    }

    await writeBaseData(filename, nextItems);
    return NextResponse.json({ status: 'success', item: updatedItem });
  }

  if (action === 'delete') {
    if (id === undefined) {
      return NextResponse.json({ status: 'error', message: 'Missing id' }, { status: 400 });
    }
    const nextItems = items.filter((entry) => String(entry.id) !== String(id));
    await writeBaseData(filename, nextItems);
    return NextResponse.json({ status: 'success' });
  }

  return NextResponse.json({ status: 'error', message: 'Invalid action' }, { status: 400 });
}
