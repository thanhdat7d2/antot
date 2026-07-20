import { NextResponse } from 'next/server';
import { readUserData, writeUserData } from '@/lib/storage';
import type { DayMenu } from '@/lib/types';

export async function GET() {
  const data = await readUserData<DayMenu[]>('day_menus.json', []);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const data = await request.json();
  await writeUserData('day_menus.json', data);
  return NextResponse.json({ status: 'success', message: 'Day menus updated successfully' });
}
