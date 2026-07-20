import { NextResponse } from 'next/server';
import { readUserData, writeUserData } from '@/lib/storage';
import type { DishItem } from '@/lib/types';

export async function GET() {
  const data = await readUserData<DishItem[]>('custom_dish.json', []);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const data = await request.json();
  await writeUserData('custom_dish.json', data);
  return NextResponse.json({ status: 'success', message: 'Custom dishes updated successfully' });
}
