import { NextResponse } from 'next/server';
import { readUserData, writeUserData } from '@/lib/storage';
import type { WeekMenu } from '@/lib/types';

export async function GET() {
  const data = await readUserData<WeekMenu[]>('week_menus.json', []);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const data = await request.json();
  await writeUserData('week_menus.json', data);
  return NextResponse.json({ status: 'success', message: 'Week menus updated successfully' });
}
