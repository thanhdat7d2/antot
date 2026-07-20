import { NextResponse } from 'next/server';
import { readUserData, writeUserData } from '@/lib/storage';
import type { MealItem } from '@/lib/types';

export async function GET() {
  const data = await readUserData<MealItem[]>('meals.json', []);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const data = await request.json();
  await writeUserData('meals.json', data);
  return NextResponse.json({ status: 'success', message: 'Meals updated successfully' });
}
