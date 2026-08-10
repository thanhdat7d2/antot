import CatalogClient from '@/components/catalog/CatalogClient';
import { getCategories, readBaseData, readUserData } from '@/lib/storage';
import type { DishItem, IngredientItem, MealItem, NutritionNeedsItem, Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Danh Mục - Quản Lý Dinh Dưỡng',
};

export default async function CatalogPage() {
  const [baseIngs, customIngs, baseDishes, customDishes, meals, categories, needs, profiles] =
    await Promise.all([
      readBaseData<IngredientItem[]>('ingredient.json', []),
      readUserData<IngredientItem[]>('custom_ingredient.json', []),
      readBaseData<DishItem[]>('dish.json', []),
      readUserData<DishItem[]>('custom_dish.json', []),
      readUserData<MealItem[]>('meals.json', []),
      getCategories(),
      readBaseData<NutritionNeedsItem[]>('needs.json', []),
      readUserData<Profile[]>('profiles.json', []),
    ]);

  return (
    <CatalogClient
      initialData={{
        ingredients: [
          ...customIngs.map((i) => ({ ...i, is_custom: true })),
          ...baseIngs.map((i) => ({ ...i, is_custom: false })),
        ],
        dishes: [
          ...customDishes.map((d) => ({ ...d, is_custom: true })),
          ...baseDishes.map((d) => ({ ...d, is_custom: false })),
        ],
        meals,
        categories,
        needs,
        activeProfile: profiles.length > 0 ? profiles[0] : null,
      }}
    />
  );
}
