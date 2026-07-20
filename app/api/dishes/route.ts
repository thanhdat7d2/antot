import { NextResponse } from 'next/server';
import { readBaseData } from '@/lib/storage';
import type { DishItem } from '@/lib/types';

export async function GET() {
  const data = await readBaseData<DishItem[]>('dish.json', []);
  return NextResponse.json(data);
}
