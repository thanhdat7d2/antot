import { NextResponse } from 'next/server';
import { readBaseData } from '@/lib/storage';
import type { NutritionNeedsItem } from '@/lib/types';

export async function GET() {
  const data = await readBaseData<NutritionNeedsItem[]>('needs.json', []);
  return NextResponse.json(data);
}
