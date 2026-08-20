import CatalogClient from '@/components/catalog/CatalogClient';
import {
  getCategories,
  getCategoryImages,
  isDevDatabaseWritable,
  readBaseData,
} from '@/lib/storage';
import type { DishItem, IngredientItem, NutritionNeedsItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Danh Mục - Quản Lý Dinh Dưỡng',
};

export default async function CatalogPage() {
  const [baseIngs, baseDishes, categories, categoryImages, needs] = await Promise.all([
    readBaseData<IngredientItem[]>('ingredient.json', []),
    readBaseData<DishItem[]>('dish.json', []),
    getCategories(),
    getCategoryImages(),
    readBaseData<NutritionNeedsItem[]>('needs.json', []),
  ]);

  return (
    <CatalogClient
      initialData={{
        baseIngredients: baseIngs.map((i) => ({ ...i, is_custom: false })),
        baseDishes: baseDishes.map((d) => ({ ...d, is_custom: false })),
        categories,
        categoryImages,
        needs,
        isDevMode: isDevDatabaseWritable(),
      }}
    />
  );
}
