import { parseNutrient } from './nutrition';
import type {
  GeneratedDayPlan,
  IngredientItem,
  MacroTargets,
  MenuPeriod,
  PlannedMealSlot,
  PlannedMenuItem,
} from './types';

type BucketKind =
  | 'breakfast'
  | 'carb'
  | 'protein'
  | 'vegetable'
  | 'fruit'
  | 'dairy'
  | 'snack'
  | 'fat';

interface CandidateIngredient {
  id: string;
  name_vn: string;
  category: string;
  img_path?: string;
  energy: number; // per 100g
  protein: number;
  fat: number;
  carb: number;
  buckets: BucketKind[];
  minG: number;
  maxG: number;
  stepG: number;
}

const EXCLUDED_STANDALONE_PATTERNS = [
  /^muối$/i,
  /nước mắm/i,
  /tương ớt/i,
  /^ớt tươi/i,
  /^đường cát/i,
  /bánh đa nem/i,
  /hành lá/i,
  /rau mùi/i,
  /rau răm/i,
  /kinh giới/i,
  /tía tô/i,
  /lá lốt/i,
  /thì là/i,
  /tỏi/i,
  /gừng/i,
  /sả/i,
  /chanh/i,
  /quất/i,
  /me chua/i,
  /khế chua/i,
  /húng/i,
  /ngò/i,
  /diếp cá/i,
  /mùi tàu/i,
];

const BREAKFAST_PATTERNS = [
  /phở/i,
  /bánh mì/i,
  /bánh mỳ/i,
  /bánh cuốn/i,
  /bánh bao/i,
  /bánh bột lọc/i,
  /mỳ ăn liền/i,
  /khoai lang/i,
  /ngô/i,
];

const CARB_STAPLE_PATTERNS = [
  /gạo/i,
  /khoai/i,
  /củ cái/i,
  /ngô/i,
  /bánh mỳ/i,
  /bánh mì/i,
  /mỳ ăn liền/i,
  /bánh cuốn/i,
  /bánh bao/i,
  /phở/i,
];

function classifyIngredient(item: IngredientItem): CandidateIngredient | null {
  const energy = parseNutrient(item.energy);
  const protein = parseNutrient(item['Chất đạm']);
  const fat = parseNutrient(item['Chất béo (Fat)']);
  const carb = parseNutrient(item['Chất bột đường']);

  if (energy <= 5 && protein <= 0 && fat <= 0 && carb <= 0) return null;

  const name = (item.name_vn || '').trim();
  const cat = (item.category || '').trim();
  if (!name) return null;

  if (cat === 'Gia vị, nước chấm') return null;
  if (EXCLUDED_STANDALONE_PATTERNS.some((re) => re.test(name))) return null;

  const buckets: BucketKind[] = [];
  let minG = 60;
  let maxG = 220;
  let stepG = 10;

  if (cat === 'Thịt và sản phẩm chế biến' || cat === 'Thủy sản và sản phẩm chế biến') {
    buckets.push('protein');
    minG = 90;
    maxG = 240;
    stepG = 10;
  } else if (cat === 'Trứng và sản phẩm chế biến') {
    buckets.push('protein', 'breakfast');
    minG = 60;
    maxG = 180;
    stepG = 10;
  } else if (cat === 'Hạt, quả giàu đạm, béo và sản phẩm chế biến') {
    if (/đậu phụ/i.test(name)) {
      buckets.push('protein');
      minG = 100;
      maxG = 240;
    } else if (/sữa đậu nành/i.test(name)) {
      buckets.push('dairy');
      minG = 200;
      maxG = 400;
    } else {
      buckets.push('snack');
      minG = 40;
      maxG = 120;
    }
  } else if (cat === 'Ngũ cốc và sản phẩm chế biến') {
    if (CARB_STAPLE_PATTERNS.some((re) => re.test(name))) buckets.push('carb');
    if (BREAKFAST_PATTERNS.some((re) => re.test(name))) buckets.push('breakfast');
    if (buckets.length === 0) buckets.push('carb');
    minG = /gạo/i.test(name) ? 80 : 80;
    maxG = /gạo/i.test(name) ? 240 : 260;
  } else if (cat === 'Khoai củ và sản phẩm chế biến') {
    buckets.push('carb');
    if (/khoai lang/i.test(name)) buckets.push('breakfast');
    minG = 120;
    maxG = 320;
  } else if (cat === 'Thức ăn truyền thống') {
    if (/phở|bánh cuốn|bánh mì|bánh mỳ|bánh bột lọc/i.test(name)) {
      buckets.push('breakfast', 'carb');
      minG = 140;
      maxG = /phở/i.test(name) ? 450 : 280;
    } else {
      buckets.push('snack', 'breakfast');
      minG = 60;
      maxG = 180;
    }
  } else if (cat === 'Sữa và sản phẩm chế biến') {
    buckets.push('dairy');
    if (/sữa đặc/i.test(name)) {
      buckets.push('snack');
      minG = 25;
      maxG = 75;
      stepG = 5;
    } else {
      minG = 120;
      maxG = 300;
    }
  } else if (cat === 'Nước giải khát') {
    buckets.push('dairy');
    minG = 200;
    maxG = 400;
  } else if (cat === 'Đồ ngọt (đường, bánh, mứt, kẹo)' || cat === 'Đồ hộp') {
    buckets.push('snack');
    minG = 40;
    maxG = 140;
    stepG = 5;
  } else if (cat === 'Rau, quả, củ dùng làm rau') {
    buckets.push('vegetable');
    minG = 100;
    maxG = 250;
  } else if (cat === 'Quả chín') {
    buckets.push('fruit');
    minG = 100;
    maxG = 260;
  } else if (cat === 'Dầu, mỡ, bơ') {
    buckets.push('fat');
    minG = 10;
    maxG = 40;
    stepG = 5;
  } else {
    // Generic fallback by dominant macro
    if (protein >= 12) buckets.push('protein');
    else if (fat >= 20) buckets.push('snack');
    else buckets.push('carb');
  }

  return {
    id: String(item.id),
    name_vn: name,
    category: cat,
    img_path: item.img_path,
    energy,
    protein,
    fat,
    carb,
    buckets,
    minG,
    maxG,
    stepG,
  };
}

function weightedRandomPick<T>(items: T[], weights: number[]): T | null {
  if (items.length === 0) return null;
  let total = 0;
  for (const w of weights) total += Math.max(0.0001, w);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0.0001, weights[i]);
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function roundToStep(val: number, step: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, val));
  return Math.max(min, Math.min(max, Math.round(clamped / step) * step));
}

function toPlannedItem(c: CandidateIngredient, amountG: number): PlannedMenuItem {
  const factor = amountG / 100;
  return {
    id: c.id,
    kind: 'ingredient',
    name_vn: c.name_vn,
    category: c.category,
    img_path: c.img_path,
    amount_g: amountG,
    energy: Number((c.energy * factor).toFixed(1)),
    protein: Number((c.protein * factor).toFixed(1)),
    fat: Number((c.fat * factor).toFixed(1)),
    carb: Number((c.carb * factor).toFixed(1)),
  };
}

interface SlotDraft {
  slot: PlannedMealSlot['slot'];
  entries: { candidate: CandidateIngredient; amountG: number }[];
}

function computeDraftTotals(slots: SlotDraft[]): MacroTargets {
  let energy = 0;
  let protein = 0;
  let fat = 0;
  let carb = 0;
  for (const s of slots) {
    for (const e of s.entries) {
      const f = e.amountG / 100;
      energy += e.candidate.energy * f;
      protein += e.candidate.protein * f;
      fat += e.candidate.fat * f;
      carb += e.candidate.carb * f;
    }
  }
  return { energy, protein, fat, carb };
}

function macroLoss(actual: MacroTargets, target: MacroTargets): number {
  const rel = (a: number, t: number) => (t > 1 ? (a - t) / t : 0);
  const dE = rel(actual.energy, target.energy);
  const dP = rel(actual.protein, target.protein);
  const dF = rel(actual.fat, target.fat);
  const dC = rel(actual.carb, target.carb);
  // Prioritize hitting calorie target closely while balancing all 3 macros
  return dE * dE * 4.5 + dP * dP * 2.2 + dF * dF * 1.6 + dC * dC * 1.8;
}

function optimizePortions(slots: SlotDraft[], target: MacroTargets): number {
  const allEntries = slots.flatMap((s) => s.entries);
  if (allEntries.length === 0) return 999;

  // Step 1: Initial global scale toward target energy
  const initTotals = computeDraftTotals(slots);
  if (initTotals.energy > 0) {
    const scale = target.energy / initTotals.energy;
    for (const e of allEntries) {
      e.amountG = roundToStep(
        e.amountG * scale,
        e.candidate.stepG,
        e.candidate.minG,
        e.candidate.maxG
      );
    }
  }

  // Step 2: Coordinate descent over portion sizes (fast, exact, realistic multiples)
  let bestLoss = macroLoss(computeDraftTotals(slots), target);
  for (let pass = 0; pass < 14; pass++) {
    let improved = false;
    for (const e of allEntries) {
      const step = e.candidate.stepG;
      const orig = e.amountG;
      const tryValues = [
        orig + step * 2,
        orig + step,
        orig - step,
        orig - step * 2,
      ].filter((v) => v >= e.candidate.minG && v <= e.candidate.maxG);

      for (const nextVal of tryValues) {
        e.amountG = nextVal;
        const loss = macroLoss(computeDraftTotals(slots), target);
        if (loss + 1e-6 < bestLoss) {
          bestLoss = loss;
          improved = true;
          break;
        } else {
          e.amountG = orig;
        }
      }
    }
    if (!improved) break;
  }

  return bestLoss;
}

function formatDayDateISO(startISO: string | null | undefined, offsetDays: number): string {
  const base = startISO ? new Date(startISO) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const d = new Date(safeBase);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const WEEKDAY_LABELS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
];

export function generateProbabilisticMenu(params: {
  familiarIngredients: IngredientItem[];
  targetMacros: MacroTargets;
  period: MenuPeriod;
  startDateISO?: string | null;
}): GeneratedDayPlan[] {
  const { familiarIngredients, targetMacros, period, startDateISO } = params;

  const candidates = familiarIngredients
    .map(classifyIngredient)
    .filter((c): c is CandidateIngredient => c !== null);

  if (candidates.length === 0) return [];

  const byBucket: Record<BucketKind, CandidateIngredient[]> = {
    breakfast: [],
    carb: [],
    protein: [],
    vegetable: [],
    fruit: [],
    dairy: [],
    snack: [],
    fat: [],
  };

  for (const c of candidates) {
    for (const b of c.buckets) {
      byBucket[b].push(c);
    }
  }

  // Fallback pools if user has a very small custom familiar set
  const fallbackAll = candidates;
  const getPool = (b: BucketKind) => (byBucket[b].length > 0 ? byBucket[b] : fallbackAll);

  const numDays = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const days: GeneratedDayPlan[] = [];
  const usageCounts = new Map<string, number>();
  let usedYesterday = new Set<string>();

  const isHighCalorie = targetMacros.energy >= 2800;

  for (let dayIdx = 0; dayIdx < numDays; dayIdx++) {
    let bestDaySlots: SlotDraft[] | null = null;
    let bestDayLoss = Infinity;
    let bestDayUsed = new Set<string>();

    // Run multiple probabilistic samples per day and select the best-fitting varied plan
    const trials = period === 'month' ? 5 : 8;
    for (let t = 0; t < trials; t++) {
      const usedToday = new Set<string>();

      const pickFrom = (bucket: BucketKind): CandidateIngredient | null => {
        const pool = getPool(bucket);
        // Priority 1: not used today AND not used yesterday
        let eligible = pool.filter((c) => !usedToday.has(c.id) && !usedYesterday.has(c.id));
        // Priority 2: not used today (only if bucket exhausted across adjacent days)
        if (eligible.length === 0) {
          eligible = pool.filter((c) => !usedToday.has(c.id));
        }
        // Priority 3: any item from fallback pool not used today
        if (eligible.length === 0) {
          eligible = fallbackAll.filter((c) => !usedToday.has(c.id));
        }
        if (eligible.length === 0) return null;

        const weights = eligible.map((c) => {
          const count = usageCounts.get(c.id) || 0;
          // Strong recency/frequency decay + slight random jitter
          return (1 / (1 + count * 3.5)) * (0.75 + Math.random() * 0.5);
        });

        const chosen = weightedRandomPick(eligible, weights);
        if (chosen) usedToday.add(chosen.id);
        return chosen;
      };

      const makeEntry = (c: CandidateIngredient | null, defaultFraction = 0.55) => {
        if (!c) return null;
        const raw = c.minG + (c.maxG - c.minG) * (defaultFraction + (Math.random() - 0.5) * 0.25);
        return {
          candidate: c,
          amountG: roundToStep(raw, c.stepG, c.minG, c.maxG),
        };
      };

      // Build 4 balanced Vietnamese meal slots
      const sangEntries = [
        makeEntry(pickFrom('breakfast'), 0.65),
        makeEntry(pickFrom('dairy'), 0.6),
        isHighCalorie ? makeEntry(pickFrom('fruit'), 0.55) : null,
      ].filter((e): e is { candidate: CandidateIngredient; amountG: number } => e !== null);

      const truaEntries = [
        makeEntry(pickFrom('carb'), 0.7),
        makeEntry(pickFrom('protein'), 0.65),
        makeEntry(pickFrom('vegetable'), 0.55),
        makeEntry(pickFrom('fruit'), 0.5),
      ].filter((e): e is { candidate: CandidateIngredient; amountG: number } => e !== null);

      const xeEntries = [
        makeEntry(pickFrom('snack'), isHighCalorie ? 0.75 : 0.45),
        makeEntry(pickFrom(isHighCalorie ? 'snack' : 'dairy'), 0.55),
        makeEntry(pickFrom('fruit'), 0.5),
      ].filter((e): e is { candidate: CandidateIngredient; amountG: number } => e !== null);

      const toiEntries = [
        makeEntry(pickFrom('carb'), 0.65),
        makeEntry(pickFrom('protein'), 0.65),
        makeEntry(pickFrom('vegetable'), 0.55),
        isHighCalorie && byBucket.fat.length > 0 ? makeEntry(pickFrom('fat'), 0.55) : null,
      ].filter((e): e is { candidate: CandidateIngredient; amountG: number } => e !== null);

      const draftSlots: SlotDraft[] = [
        { slot: 'Sáng', entries: sangEntries },
        { slot: 'Trưa', entries: truaEntries },
        { slot: 'Xế', entries: xeEntries },
        { slot: 'Tối', entries: toiEntries },
      ];

      const loss = optimizePortions(draftSlots, targetMacros);
      // Add slight stochastic tie-breaker so each click yields genuinely distinct combinations
      const score = loss + Math.random() * 0.008;

      if (score < bestDayLoss) {
        bestDayLoss = score;
        bestDaySlots = draftSlots;
        bestDayUsed = usedToday;
      }
    }

    if (!bestDaySlots) continue;

    // Update recency & yesterday sets (exclude cooking oil from strict yesterday lock if only 1 oil exists)
    usedYesterday = new Set(
      Array.from(bestDayUsed).filter((id) => {
        const isOnlyFat = byBucket.fat.length <= 1 && byBucket.fat.some((f) => f.id === id);
        return !isOnlyFat;
      })
    );
    for (const id of bestDayUsed) {
      usageCounts.set(id, (usageCounts.get(id) || 0) + 1);
    }

    const finalizedSlots: PlannedMealSlot[] = bestDaySlots.map((sd) => {
      const items = sd.entries.map((e) => toPlannedItem(e.candidate, e.amountG));
      return {
        slot: sd.slot,
        items,
        energy: Number(items.reduce((sum, i) => sum + i.energy, 0).toFixed(1)),
        protein: Number(items.reduce((sum, i) => sum + i.protein, 0).toFixed(1)),
        fat: Number(items.reduce((sum, i) => sum + i.fat, 0).toFixed(1)),
        carb: Number(items.reduce((sum, i) => sum + i.carb, 0).toFixed(1)),
      };
    });

    const totals: MacroTargets = {
      energy: Number(finalizedSlots.reduce((s, m) => s + m.energy, 0).toFixed(1)),
      protein: Number(finalizedSlots.reduce((s, m) => s + m.protein, 0).toFixed(1)),
      fat: Number(finalizedSlots.reduce((s, m) => s + m.fat, 0).toFixed(1)),
      carb: Number(finalizedSlots.reduce((s, m) => s + m.carb, 0).toFixed(1)),
    };

    const dateISO = formatDayDateISO(startDateISO, dayIdx);
    const label =
      period === 'day'
        ? 'Thực đơn ngày'
        : period === 'week'
          ? WEEKDAY_LABELS[dayIdx % 7]
          : `Ngày ${dayIdx + 1}`;

    days.push({
      id: `GEN-DAY-${dayIdx}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      dayIndex: dayIdx,
      label,
      dateISO,
      slots: finalizedSlots,
      totals,
    });
  }

  return days;
}
