import { NextResponse } from 'next/server';
import { readBaseData } from '@/lib/storage';
import type { IngredientItem } from '@/lib/types';

export async function GET() {
  const data = await readBaseData<IngredientItem[]>('ingredient.json', []);
  return NextResponse.json(data);
}
