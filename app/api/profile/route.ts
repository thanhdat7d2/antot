import { NextResponse } from 'next/server';
import { readUserData, writeUserData } from '@/lib/storage';
import type { Profile } from '@/lib/types';

export async function GET() {
  const data = await readUserData<Profile[]>('profiles.json', []);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const data = await request.json();
  await writeUserData('profiles.json', data);
  return NextResponse.json({ status: 'success', message: 'Profile updated successfully' });
}
