export type Gender = 'Nam' | 'Nữ';
export type GoalType = 'Duy trì' | 'Tăng cân' | 'Giảm cân';
export type TimeOfDay = 'Sáng' | 'Trưa' | 'Chiều' | 'Tối' | 'Xế';

export interface Profile {
  name: string;
  dob: string;
  gender: Gender;
  labor_level: string;
  physiological_condition: string;
  pathology: string;
  athlete: boolean;
  measure_date: string;
  height: number;
  weight: number;
  goal: GoalType;
  goal_weight: number | null;
  goal_speed: number | null;
}

export interface NutritionTarget {
  age_group: string;
  gender: string;
  physiological_condition: string;
  labor_level: string;
}

export interface NutritionNeedsItem {
  target: NutritionTarget[];
  [nutrient: string]: string | NutritionTarget[];
}

export interface IngredientItem {
  id: string | number;
  category?: string;
  name_vn?: string;
  name_en?: string;
  portion?: string;
  img_path?: string;
  is_custom?: boolean;
  energy?: string;
  'Chất đạm'?: string;
  'Chất béo (Fat)'?: string;
  'Chất bột đường'?: string;
  Natri?: string;
  Canxi?: string;
  [key: string]: unknown;
}

export interface DishIngredientRef {
  id: string | number;
  amount_g: number;
}

export interface DishItem {
  id: string | number;
  category?: string;
  name_vn?: string;
  name_en?: string;
  img_path?: string;
  is_custom?: boolean;
  ingredients?: DishIngredientRef[];
  energy?: string;
  'Chất đạm'?: string;
  'Chất béo (Fat)'?: string;
  'Chất bột đường'?: string;
  Natri?: string;
  Canxi?: string;
  [key: string]: unknown;
}

export interface MealDishRef {
  id: string | number;
  amount_g: number;
}

export interface MealItem {
  id: string;
  name: string;
  time_of_day: TimeOfDay | string;
  dishes: MealDishRef[];
  img_path?: string;
  energy?: string;
  'Chất đạm'?: string;
  'Chất béo (Fat)'?: string;
  'Chất bột đường'?: string;
  Natri?: string;
  Canxi?: string;
  [key: string]: unknown;
}

export interface DayMenuMealRef {
  id: string;
  time_of_day: string;
}

export interface DayMenu {
  id: string;
  name: string;
  meals: DayMenuMealRef[];
}

export interface WeekMenuDays {
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  sun: string;
}

export interface WeekMenu {
  id: string;
  name: string;
  days: WeekMenuDays;
}

export interface CategoriesData {
  ingredient: string[];
  dish: string[];
}

export interface MacroTargets {
  energy: number;
  protein: number;
  fat: number;
  carb: number;
}

export interface UserWorkspaceData {
  version: number;
  exportedAt?: string;
  profile: Profile | null;
  customIngredients: IngredientItem[];
  customDishes: DishItem[];
  ingredientOverrides: Record<string, Partial<IngredientItem>>;
  dishOverrides: Record<string, Partial<DishItem>>;
  meals: MealItem[];
  dayMenus: DayMenu[];
  weekMenus: WeekMenu[];
}
