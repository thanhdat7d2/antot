import ProfileClient from '@/components/profile/ProfileClient';
import { readBaseData } from '@/lib/storage';
import type { NutritionNeedsItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Hồ Sơ Cá Nhân - Quản Lý Dinh Dưỡng',
};

export default async function ProfilePage() {
  const needs = await readBaseData<NutritionNeedsItem[]>('needs.json', []);

  return (
    <ProfileClient
      initialData={{
        needs,
      }}
    />
  );
}
