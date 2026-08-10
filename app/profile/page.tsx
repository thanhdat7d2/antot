import ProfileClient from '@/components/profile/ProfileClient';
import { readBaseData, readUserData } from '@/lib/storage';
import type { NutritionNeedsItem, Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Hồ Sơ Cá Nhân - Quản Lý Dinh Dưỡng',
};

export default async function ProfilePage() {
  const [needs, profiles] = await Promise.all([
    readBaseData<NutritionNeedsItem[]>('needs.json', []),
    readUserData<Profile[]>('profiles.json', []),
  ]);

  return (
    <ProfileClient
      initialData={{
        needs,
        activeProfile: profiles.length > 0 ? profiles[0] : null,
      }}
    />
  );
}
