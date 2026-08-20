import type { MacroTargets, NutritionNeedsItem, Profile } from './types';

export function parseNutrient(val: unknown): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  const parts = String(val).split('#');
  const num = parseFloat(parts[0]);
  return Number.isNaN(num) ? 0 : num;
}

export function normalizeImagePath(imgPath?: string): string | null {
  if (!imgPath) return null;
  if (
    imgPath.startsWith('http://') ||
    imgPath.startsWith('https://') ||
    imgPath.startsWith('data:') ||
    imgPath.startsWith('blob:') ||
    imgPath.startsWith('/')
  ) {
    return imgPath;
  }
  return `/${imgPath}`;
}

const NON_NUTRIENT_KEYS = new Set([
  'id',
  'name',
  'name_vn',
  'name_en',
  'category',
  'portion',
  'img_path',
  'is_custom',
  'ingredients',
  'dishes',
  'time_of_day',
]);

export function hasMissingNutrition(item: Record<string, unknown>): boolean {
  let sawAnyNutrientField = false;
  for (const [key, val] of Object.entries(item)) {
    if (NON_NUTRIENT_KEYS.has(key)) continue;
    if (val === undefined || val === null || val === '') continue;
    sawAnyNutrientField = true;
    if (parseNutrient(val) > 0) {
      return false;
    }
  }
  return true || !sawAnyNutrientField;
}

export function formatNutrientValue(rawVal: unknown): string {
  if (rawVal === undefined || rawVal === null) return '';
  const str = String(rawVal);
  const parts = str.split('#');
  if (parts.length === 3) {
    return `${parts[0]} ${parts[1]}/${parts[2]}`;
  }
  return str.replaceAll('#', ' ');
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateAge(
  dob: string,
  refDate: Date = new Date()
): { years: number; months: number; totalMonths: number } | null {
  if (!dob) return null;
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return null;

  let years = refDate.getFullYear() - birthDate.getFullYear();
  let months = refDate.getMonth() - birthDate.getMonth();

  if (months < 0 || (months === 0 && refDate.getDate() < birthDate.getDate())) {
    years--;
    months += 12;
  }
  if (refDate.getDate() < birthDate.getDate()) {
    months--;
    if (months < 0) {
      months = 11;
      years--;
    }
  }

  if (years < 0) return { years: 0, months: 0, totalMonths: 0 };
  return { years, months, totalMonths: years * 12 + months };
}

export function getAgeGroup(years: number, totalMonths: number): string {
  if (totalMonths < 6) return '0-5 tháng';
  if (totalMonths >= 6 && totalMonths <= 8) return '6-8 tháng';
  if (totalMonths >= 9 && totalMonths <= 11) return '9-11 tháng';
  if (years >= 1 && years <= 2) return '1-2 tuổi';
  if (years >= 3 && years <= 5) return '3-5 tuổi';
  if (years >= 6 && years <= 7) return '6-7 tuổi';
  if (years >= 8 && years <= 9) return '8-9 tuổi';
  if (years >= 10 && years <= 11) return '10-11 tuổi';
  if (years >= 12 && years <= 14) return '12-14 tuổi';
  if (years >= 15 && years <= 17) return '15-17 tuổi';
  if (years >= 18 && years <= 29) return '18-29 tuổi';
  if (years >= 30 && years <= 49) return '30-49 tuổi';
  if (years >= 50 && years <= 64) return '50-64 tuổi';
  if (years >= 65 && years <= 74) return '65-74 tuổi';
  return '≥75 tuổi';
}

export function getFieldRules(
  totalMonths: number | null,
  gender: string
): { disableLabor: boolean; disablePhys: boolean } {
  if (totalMonths === null || totalMonths < 72) {
    return { disableLabor: true, disablePhys: true };
  }
  if (totalMonths < 96) {
    return { disableLabor: false, disablePhys: true };
  }
  if (gender === 'Nam') {
    return { disableLabor: false, disablePhys: true };
  }
  return { disableLabor: false, disablePhys: false };
}

export function shouldHideBMI(athlete: boolean, physVal: string, pathology: string): boolean {
  const isPregnantOrLactating = Boolean(
    physVal && (physVal.includes('thai') || physVal.includes('con bú'))
  );
  const hasPathology = Boolean(pathology && pathology !== 'Không');
  return athlete || isPregnantOrLactating || hasPathology;
}

export function calculateBMI(
  heightCm: number,
  weightKg: number
): { value: string; evaluation: string } | null {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);

  let evaluation = '';
  if (bmi < 16) evaluation = 'Gầy độ 3';
  else if (bmi < 17) evaluation = 'Gầy độ 2';
  else if (bmi < 18.5) evaluation = 'Gầy độ 1';
  else if (bmi < 25) evaluation = 'Bình thường';
  else if (bmi < 30) evaluation = 'Tiền béo phì';
  else if (bmi < 35) evaluation = 'Béo phì độ 1';
  else if (bmi < 40) evaluation = 'Béo phì độ 2';
  else evaluation = 'Béo phì độ 3';

  return { value: bmi.toFixed(2), evaluation };
}

export function estimateGoalDate(
  goal: string,
  kg: number,
  speed: number,
  refDate: Date = new Date()
): string {
  if (goal === 'Duy trì' || !kg || !speed || speed <= 0) {
    return '--/--/----';
  }
  const weeks = kg / speed;
  const days = Math.round(weeks * 7);
  const estDate = new Date(refDate);
  estDate.setDate(estDate.getDate() + days);

  const d = String(estDate.getDate()).padStart(2, '0');
  const m = String(estDate.getMonth() + 1).padStart(2, '0');
  const y = estDate.getFullYear();
  return `${d}/${m}/${y}`;
}

export function matchNeedsRecord(
  needsDb: NutritionNeedsItem[],
  ageGroup: string,
  gender: string,
  labor: string,
  phys: string,
  disableLabor: boolean,
  disablePhys: boolean
): NutritionNeedsItem | null {
  if (!ageGroup || !needsDb.length) return null;
  return (
    needsDb.find((item) =>
      item.target.some((t) => {
        const ageMatch = t.age_group === ageGroup;
        const genderMatch = t.gender === gender;
        const physMatch =
          t.physiological_condition === phys ||
          (t.physiological_condition === 'N/A' && disablePhys);
        const laborMatch =
          t.labor_level === labor || (t.labor_level === 'N/A' && disableLabor);
        return ageMatch && genderMatch && physMatch && laborMatch;
      })
    ) ?? null
  );
}

export function calculateGoalDiffs(goal: string, speed: number) {
  let eDiff = 0;
  if (goal === 'Tăng cân') {
    eDiff = 1100 * speed;
  } else if (goal === 'Giảm cân') {
    eDiff = -1100 * speed;
  }
  return {
    eDiff,
    proteinDiff: (eDiff * 0.15) / 4,
    fatDiff: (eDiff * 0.25) / 9,
    carbDiff: (eDiff * 0.6) / 4,
  };
}

export function adjustNutrientRange(
  rawVal: string,
  diff: number
): { original: string; adjusted: string } | null {
  const parts = rawVal.split('#');
  if (parts.length < 2) return null;

  const [rangeStr, unit, freq = ''] = parts;
  const rangeParts = rangeStr.split('-');
  if (rangeParts.length !== 2) return null;

  const min = parseFloat(rangeParts[0]);
  const max = parseFloat(rangeParts[1]);
  if (Number.isNaN(min) || Number.isNaN(max)) return null;

  const newMin = Math.max(0, min + diff).toFixed(1);
  const newMax = Math.max(0, max + diff).toFixed(1);

  const suffix = freq ? ` ${unit}/${freq}` : ` ${unit}`;
  return {
    original: formatNutrientValue(rawVal),
    adjusted: `${newMin}-${newMax}${suffix}`,
  };
}

export function getProfileTargetMacros(
  profile: Profile,
  needsDb: NutritionNeedsItem[]
): MacroTargets | null {
  const age = calculateAge(profile.dob);
  if (!age) return null;

  const ageGroup = getAgeGroup(age.years, age.totalMonths);
  const rules = getFieldRules(age.totalMonths, profile.gender);
  const matched = matchNeedsRecord(
    needsDb,
    ageGroup,
    profile.gender,
    profile.labor_level || 'N/A',
    profile.physiological_condition || 'N/A',
    rules.disableLabor,
    rules.disablePhys
  );

  if (!matched) return null;

  const speed = Number(profile.goal_speed) || 0;
  const { eDiff, proteinDiff, fatDiff, carbDiff } = calculateGoalDiffs(profile.goal, speed);

  const getMidPoint = (val: unknown, diff = 0): number => {
    if (typeof val !== 'string') return 0;
    const rangeStr = val.split('#')[0];
    const parts = rangeStr.split('-');
    if (parts.length !== 2) return 0;
    const min = parseFloat(parts[0]) + diff;
    const max = parseFloat(parts[1]) + diff;
    if (Number.isNaN(min) || Number.isNaN(max)) return 0;
    return Math.max(0, (min + max) / 2);
  };

  return {
    energy: getMidPoint(matched['Năng lượng'], eDiff),
    protein: getMidPoint(matched['Chất đạm'], proteinDiff),
    fat: getMidPoint(matched['Chất béo'] ?? matched['Chất béo (Fat)'], fatDiff),
    carb: getMidPoint(matched['Chất bột đường'], carbDiff),
  };
}

export interface DailyNutrientTarget {
  target: number;
  unit: string;
  isLimit?: boolean;
}

export interface DailyNeedsSummary {
  isProfileBased: boolean;
  label: string;
  needsByCanonical: Record<string, DailyNutrientTarget>;
}

const UPPER_LIMIT_KEYS = new Set([
  'Natri',
  'Muối',
  'Cholesterol',
  'Axit béo bão hòa tổng số',
  'Sugars, total',
  'Transfat',
]);

// Standard adult daily reference values (Vietnamese / WHO RDI) for nutrients not in needs.json
const FALLBACK_ADULT_EXTRAS: Record<string, DailyNutrientTarget> = {
  Kali: { target: 3500, unit: 'mg' },
  Xơ: { target: 25, unit: 'g' },
  Cholesterol: { target: 300, unit: 'mg', isLimit: true },
  Nước: { target: 2500, unit: 'g' },
  Photpho: { target: 700, unit: 'mg' },
  'Vitamin B2': { target: 1.3, unit: 'mg' },
  'Vitamin B3': { target: 16, unit: 'mg' },
  'Vitamin B5': { target: 5, unit: 'mg' },
  'Vitamin B12': { target: 2.4, unit: 'mcg' },
  'Vitamin E': { target: 15, unit: 'mg' },
  'Vitamin K': { target: 90, unit: 'mcg' },
  Đồng: { target: 0.9, unit: 'mg' },
  Mangan: { target: 2.3, unit: 'mg' },
  Selen: { target: 55, unit: 'mcg' },
  'Axit béo bão hòa tổng số': { target: 20, unit: 'g', isLimit: true },
  'Axit béo không bão hòa đơn tổng số': { target: 30, unit: 'g' },
  'Axit béo không bão hòa đa tổng số': { target: 18, unit: 'g' },
  'Sugars, total': { target: 50, unit: 'g', isLimit: true },
  'ß-carotene': { target: 4800, unit: 'mcg' },
  Retinol: { target: 800, unit: 'mcg' },
  // Essential amino acids (WHO adult ~60kg daily requirement)
  Tryptophan: { target: 240, unit: 'mg' },
  Threonine: { target: 900, unit: 'mg' },
  Isoleucine: { target: 1200, unit: 'mg' },
  Leucine: { target: 2340, unit: 'mg' },
  Lysine: { target: 1800, unit: 'mg' },
  Methionine: { target: 624, unit: 'mg' },
  Cystine: { target: 246, unit: 'mg' },
  Phenylalanine: { target: 750, unit: 'mg' },
  Tyrosine: { target: 750, unit: 'mg' },
  Valine: { target: 1560, unit: 'mg' },
  Histidine: { target: 600, unit: 'mg' },
};

const NUTRIENT_KEY_ALIASES: Record<string, string> = {
  energy: 'Năng lượng',
  energy_kcal: 'Năng lượng',
  'Năng lượng': 'Năng lượng',
  protein: 'Chất đạm',
  'Chất đạm': 'Chất đạm',
  fat: 'Chất béo',
  Lipid: 'Chất béo',
  'Chất béo': 'Chất béo',
  'Chất béo (Fat)': 'Chất béo',
  carb: 'Chất bột đường',
  Carbohydrate: 'Chất bột đường',
  CarbGlucid: 'Chất bột đường',
  'Chất bột đường': 'Chất bột đường',
  Canxi: 'Canxi',
  'Sắt': 'Sắt',
  Natri: 'Natri',
  'Kẽm': 'Kẽm',
  Magie: 'Magie',
  'Magỉ': 'Magie',
  'Muối': 'Muối',
  'Vit A-RAE': 'Vitamin A',
  'Vit A- RE': 'Vitamin A',
  'Vitamin A': 'Vitamin A',
  'Vit C': 'Vitamin C',
  'Vitamin C': 'Vitamin C',
  'Vit D (D2 +D3)': 'Vitamin D',
  'Vit D3 (cholecalciferol)': 'Vitamin D',
  'Vit D2 (ergocalciferol)': 'Vitamin D',
  'Vitamin D': 'Vitamin D',
  'Vitamin B1 (Thiamin)': 'Vitamin B1',
  'Vitamin B1': 'Vitamin B1',
  'Vit B6': 'Vitamin B6',
  'Vitamin B6': 'Vitamin B6',
  'Folate tổng số': 'Axit folic',
  'Folate, food': 'Axit folic',
  'Folate, DFE': 'Axit folic',
  'Axit folic': 'Axit folic',
  Kali: 'Kali',
  Potassium: 'Kali',
  'Xơ': 'Xơ',
  'Chất xơ': 'Xơ',
  Cholesterol: 'Cholesterol',
  'Nước': 'Nước',
  Photpho: 'Photpho',
  'Vitamin B2 (Riboflavin)': 'Vitamin B2',
  'Vitamin B3 (Niacin)': 'Vitamin B3',
  'Vitamin B5 (axit pantothenic)': 'Vitamin B5',
  'Vit B12': 'Vitamin B12',
  'Vit E': 'Vitamin E',
  'Vit K (phylloquinone)': 'Vitamin K',
  'Đồng': 'Đồng',
  Mangan: 'Mangan',
  Selen: 'Selen',
  'Axit béo bão hòa tổng số': 'Axit béo bão hòa tổng số',
  'Axit béo không bão hòa đơn tổng số': 'Axit béo không bão hòa đơn tổng số',
  'Axit béo không bão hòa đa tổng số': 'Axit béo không bão hòa đa tổng số',
  'MUFA+PUFA': 'Axit béo không bão hòa đơn tổng số',
  'Sugars, total': 'Sugars, total',
  'ß-carotene': 'ß-carotene',
  'Beta-carote': 'ß-carotene',
  Retinol: 'Retinol',
  Tryptophan: 'Tryptophan',
  Threonine: 'Threonine',
  Isoleucine: 'Isoleucine',
  Leucine: 'Leucine',
  Lysine: 'Lysine',
  Methionine: 'Methionine',
  Cystine: 'Cystine',
  Phenylalanine: 'Phenylalanine',
  Tyrosine: 'Tyrosine',
  Valine: 'Valine',
  Histidine: 'Histidine',
};

function parseNeedsTarget(rawVal: unknown, diff = 0): { value: number; unit: string } | null {
  if (typeof rawVal !== 'string') return null;
  const parts = rawVal.split('#');
  const rangeStr = parts[0] || '';
  const unit = (parts[1] || '').trim();
  const rangeParts = rangeStr.split('-');
  if (rangeParts.length !== 2) return null;

  const min = parseFloat(rangeParts[0]);
  const max = parseFloat(rangeParts[1]);
  if (Number.isNaN(min) || Number.isNaN(max)) return null;

  // For upper-limit ranges like "0-2000.0" (Natri) or "0-5.0" (Muối), use max as the daily limit
  const baseVal = min === 0 && max > 0 ? max : (min + max) / 2;
  const adjusted = Math.max(0, baseVal + diff);
  return adjusted > 0 ? { value: adjusted, unit } : null;
}

export function getDailyNeedsSummary(
  profile: Profile | null,
  needsDb: NutritionNeedsItem[]
): DailyNeedsSummary {
  const needsByCanonical: Record<string, DailyNutrientTarget> = { ...FALLBACK_ADULT_EXTRAS };

  // Try matching active profile first
  if (profile && needsDb.length > 0) {
    const age = calculateAge(profile.dob);
    if (age) {
      const ageGroup = getAgeGroup(age.years, age.totalMonths);
      const rules = getFieldRules(age.totalMonths, profile.gender);
      const matched = matchNeedsRecord(
        needsDb,
        ageGroup,
        profile.gender,
        profile.labor_level || 'N/A',
        profile.physiological_condition || 'N/A',
        rules.disableLabor,
        rules.disablePhys
      );

      if (matched) {
        const speed = Number(profile.goal_speed) || 0;
        const diffs = calculateGoalDiffs(profile.goal, speed);

        for (const [key, val] of Object.entries(matched)) {
          if (key === 'target') continue;
          let diff = 0;
          if (key === 'Năng lượng') diff = diffs.eDiff;
          else if (key === 'Chất đạm') diff = diffs.proteinDiff;
          else if (key === 'Chất béo') diff = diffs.fatDiff;
          else if (key === 'Chất bột đường') diff = diffs.carbDiff;

          const parsed = parseNeedsTarget(val, diff);
          if (parsed) {
            needsByCanonical[key] = {
              target: parsed.value,
              unit: parsed.unit,
              isLimit: UPPER_LIMIT_KEYS.has(key),
            };
          }
        }

        return {
          isProfileBased: true,
          label: `Hồ sơ của bạn (${profile.name || ageGroup})`,
          needsByCanonical,
        };
      }
    }
  }

  // Fallback: average Vietnamese adult (mean of 18-29 Nam & Nữ, Trung bình labor level)
  const adultMale = needsDb.find((n) =>
    n.target.some(
      (t) => t.age_group === '18-29 tuổi' && t.gender === 'Nam' && t.labor_level === 'Trung bình'
    )
  );
  const adultFemale = needsDb.find((n) =>
    n.target.some(
      (t) =>
        t.age_group === '18-29 tuổi' &&
        t.gender === 'Nữ' &&
        t.labor_level === 'Trung bình' &&
        t.physiological_condition === 'Không có thai'
    )
  );

  const records = [adultMale, adultFemale].filter(Boolean) as NutritionNeedsItem[];
  if (records.length > 0) {
    const allKeys = Object.keys(records[0]).filter((k) => k !== 'target');
    for (const key of allKeys) {
      const parsedList = records
        .map((r) => parseNeedsTarget(r[key]))
        .filter(Boolean) as { value: number; unit: string }[];
      if (parsedList.length > 0) {
        const avg = parsedList.reduce((sum, p) => sum + p.value, 0) / parsedList.length;
        needsByCanonical[key] = {
          target: avg,
          unit: parsedList[0].unit,
          isLimit: UPPER_LIMIT_KEYS.has(key),
        };
      }
    }
  }

  return {
    isProfileBased: false,
    label: 'Người Việt trưởng thành trung bình',
    needsByCanonical,
  };
}

export function getNutrientDailyProgress(
  fieldKey: string,
  rawVal: unknown,
  summary: DailyNeedsSummary
): {
  current: number;
  target: number;
  unit: string;
  pct: number;
  isLimit: boolean;
} | null {
  const canonical = NUTRIENT_KEY_ALIASES[fieldKey];
  if (!canonical) return null;
  const targetInfo = summary.needsByCanonical[canonical];
  if (!targetInfo || targetInfo.target <= 0) return null;

  const current = parseNutrient(rawVal);
  const pct = (current / targetInfo.target) * 100;

  return {
    current,
    target: targetInfo.target,
    unit: targetInfo.unit,
    pct,
    isLimit: Boolean(targetInfo.isLimit),
  };
}
