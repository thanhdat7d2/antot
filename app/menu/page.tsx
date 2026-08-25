import MenuPlannerClient from '@/components/menu/MenuPlannerClient';
import { readBaseData } from '@/lib/storage';
import type { DishItem, IngredientItem, NutritionNeedsItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Thực Đơn - Quản Lý Dinh Dưỡng',
};

export default async function MenuPage() {
  const [needs, baseIngredients, baseDishes] = await Promise.all([
    readBaseData<NutritionNeedsItem[]>('needs.json', []),
    readBaseData<IngredientItem[]>('ingredient.json', []),
    readBaseData<DishItem[]>('dish.json', []),
  ]);

  return (
    <MenuPlannerClient
      initialData={{
        needs,
        baseIngredients,
        baseDishes,
      }}
    />
  );
}
