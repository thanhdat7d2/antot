import MenuPlannerClient from '@/components/menu/MenuPlannerClient';
import { readBaseData } from '@/lib/storage';
import type { DishItem, NutritionNeedsItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Thực Đơn - Quản Lý Dinh Dưỡng',
};

export default async function MenuPage() {
  const [needs, baseDishes] = await Promise.all([
    readBaseData<NutritionNeedsItem[]>('needs.json', []),
    readBaseData<DishItem[]>('dish.json', []),
  ]);

  return (
    <MenuPlannerClient
      initialData={{
        needs,
        baseDishes,
      }}
    />
  );
}
