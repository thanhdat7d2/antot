import { NextResponse } from 'next/server';
import { readUserData, writeUserData } from '@/lib/storage';
import type { IngredientItem } from '@/lib/types';

export async function GET() {
  const data = await readUserData<IngredientItem[]>('custom_ingredient.json', []);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const data = await request.json();
  await writeUserData('custom_ingredient.json', data);
  return NextResponse.json({ status: 'success', message: 'Custom ingredients updated successfully' });
}
