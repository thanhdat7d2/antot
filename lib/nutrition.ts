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
  if (imgPath.startsWith('http://') || imgPath.startsWith('https://') || imgPath.startsWith('/')) {
    return imgPath;
  }
  return `/${imgPath}`;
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
