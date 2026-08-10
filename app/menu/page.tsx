import MenuPlannerClient from '@/components/menu/MenuPlannerClient';
import { readBaseData, readUserData } from '@/lib/storage';
import type { DayMenu, DishItem, MealItem, NutritionNeedsItem, Profile, WeekMenu } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Thực Đơn - Quản Lý Dinh Dưỡng',
};

export default async function MenuPage() {
  const [meals, dayMenus, weekMenus, needs, baseDishes, customDishes, profiles] =
    await Promise.all([
      readUserData<MealItem[]>('meals.json', []),
      readUserData<DayMenu[]>('day_menus.json', []),
      readUserData<WeekMenu[]>('week_menus.json', []),
      readBaseData<NutritionNeedsItem[]>('needs.json', []),
      readBaseData<DishItem[]>('dish.json', []),
      readUserData<DishItem[]>('custom_dish.json', []),
      readUserData<Profile[]>('profiles.json', []),
    ]);

  return (
    <MenuPlannerClient
      initialData={{
        meals,
        dayMenus,
        weekMenus,
        needs,
        dishes: [...customDishes, ...baseDishes],
        activeProfile: profiles.length > 0 ? profiles[0] : null,
      }}
    />
  );
}
