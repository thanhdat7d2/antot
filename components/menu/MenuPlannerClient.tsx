'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { generateProbabilisticMenu } from '@/lib/menuGenerator';
import { getProfileTargetMacros, normalizeImagePath } from '@/lib/nutrition';
import type {
  DishItem,
  GeneratedDayPlan,
  IngredientItem,
  MacroTargets,
  MenuPeriod,
  NutritionNeedsItem,
  SavedGeneratedMenu,
} from '@/lib/types';
import { useTopBar } from '@/components/layout/TopBarContext';
import { useUserData } from '@/components/providers/UserDataProvider';
import { useToast } from '@/components/ui/ToastProvider';

const MENU_TABS = [
  { id: 'day', label: 'Thực đơn ngày' },
  { id: 'week', label: 'Thực đơn tuần' },
  { id: 'month', label: 'Thực đơn tháng' },
];

const SLOT_META: Record<
  'Sáng' | 'Trưa' | 'Xế' | 'Tối',
  { title: string; subtitle: string; badgeClass: string }
> = {
  Sáng: { title: 'Bữa Sáng', subtitle: '07:00 – 08:30', badgeClass: 'slot-morning' },
  Trưa: { title: 'Bữa Trưa', subtitle: '11:30 – 13:00', badgeClass: 'slot-noon' },
  Xế: { title: 'Bữa Xế', subtitle: '15:30 – 16:30', badgeClass: 'slot-snack' },
  Tối: { title: 'Bữa Tối', subtitle: '18:30 – 20:00', badgeClass: 'slot-evening' },
};

const PERIOD_LABEL: Record<MenuPeriod, string> = {
  day: 'Ngày',
  week: 'Tuần (7 ngày)',
  month: 'Tháng (30 ngày)',
};

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function formatFullDate(iso?: string | null): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getComplianceState(actual: number, target: number): 'success' | 'warning' | 'danger' {
  if (target <= 0) return 'warning';
  const pct = (actual / target) * 100;
  if (pct >= 90 && pct <= 112) return 'success';
  if (pct < 90) return 'warning';
  return 'danger';
}

export interface MenuInitialData {
  needs: NutritionNeedsItem[];
  baseIngredients: IngredientItem[];
  baseDishes: DishItem[];
}

export default function MenuPlannerClient({ initialData }: { initialData: MenuInitialData }) {
  const { showToast } = useToast();
  const { setConfig } = useTopBar();
  const { workspace, hydrated, saveGeneratedMenu, deleteSavedMenu } = useUserData();

  const [period, setPeriod] = useState<MenuPeriod>('day');
  const [plansByPeriod, setPlansByPeriod] = useState<Record<MenuPeriod, GeneratedDayPlan[]>>({
    day: [],
    week: [],
    month: [],
  });
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [saveName, setSaveName] = useState('');
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  const activeProfile = workspace.profile;
  const needsDatabase = initialData.needs;

  useEffect(() => {
    setConfig({
      tabs: MENU_TABS,
      activeTab: period,
      onSelect: (id) => {
        setPeriod(id as MenuPeriod);
        setSelectedDayIndex(0);
      },
    });
    return () => setConfig(null);
  }, [period, setConfig]);

  // All available ingredients (official + overrides + custom), filtered strictly to profile's familiar set
  const familiarIngredients = useMemo(() => {
    const mergedBase = initialData.baseIngredients.map((i) => {
      const ov = workspace.ingredientOverrides[String(i.id)];
      return ov ? { ...i, ...ov } : i;
    });
    const all = [...workspace.customIngredients, ...mergedBase];
    const famSet = new Set(workspace.familiarIngredientIds.map(String));
    return all.filter((item) => famSet.has(String(item.id)));
  }, [
    initialData.baseIngredients,
    workspace.ingredientOverrides,
    workspace.customIngredients,
    workspace.familiarIngredientIds,
  ]);

  const targetMacros = useMemo<MacroTargets | null>(() => {
    if (!activeProfile || !needsDatabase.length) return null;
    return getProfileTargetMacros(activeProfile, needsDatabase);
  }, [activeProfile, needsDatabase]);

  const handleGenerate = useCallback(
    (targetPeriod: MenuPeriod, notify = true) => {
      if (!targetMacros) {
        if (notify) showToast('Vui lòng thiết lập hồ sơ cá nhân trước!', 'danger');
        return;
      }
      if (familiarIngredients.length === 0) {
        if (notify) {
          showToast(
            'Hồ sơ chưa có nguyên liệu quen thuộc nào. Hãy đánh dấu ★ trong Danh mục!',
            'danger'
          );
        }
        return;
      }

      const generated = generateProbabilisticMenu({
        familiarIngredients,
        targetMacros,
        period: targetPeriod,
        startDateISO: activeProfile?.goal_start_date || activeProfile?.measure_date,
      });

      setPlansByPeriod((prev) => ({ ...prev, [targetPeriod]: generated }));
      setSelectedDayIndex(0);

      if (notify) {
        showToast(`Đã tạo thực đơn ${PERIOD_LABEL[targetPeriod].toLowerCase()} mới!`);
      }
    },
    [targetMacros, familiarIngredients, activeProfile, showToast]
  );

  // Auto-generate on first render of each period so UI is immediately rich & interactive
  useEffect(() => {
    if (!hydrated || !targetMacros || familiarIngredients.length === 0) return;
    if (plansByPeriod[period].length === 0) {
      handleGenerate(period, false);
    }
  }, [hydrated, period, plansByPeriod, targetMacros, familiarIngredients.length, handleGenerate]);

  const currentDays = plansByPeriod[period];
  const inspectedDay = currentDays[selectedDayIndex] ?? currentDays[0] ?? null;

  // Compute daily average macros across current period + variety metrics
  const periodStats = useMemo(() => {
    if (currentDays.length === 0) {
      return {
        avg: { energy: 0, protein: 0, fat: 0, carb: 0 },
        uniqueIngredients: 0,
        adjacentRepeats: 0,
      };
    }

    const sum = currentDays.reduce(
      (acc, d) => ({
        energy: acc.energy + d.totals.energy,
        protein: acc.protein + d.totals.protein,
        fat: acc.fat + d.totals.fat,
        carb: acc.carb + d.totals.carb,
      }),
      { energy: 0, protein: 0, fat: 0, carb: 0 }
    );
    const n = currentDays.length;

    const uniqueIds = new Set<string>();
    let adjacentRepeats = 0;
    let prevDaySet = new Set<string>();

    for (const d of currentDays) {
      const todaySet = new Set<string>();
      for (const s of d.slots) {
        for (const item of s.items) {
          uniqueIds.add(item.id);
          todaySet.add(item.id);
        }
      }
      if (prevDaySet.size > 0) {
        for (const id of todaySet) {
          // Ignore single shared cooking oil
          if (prevDaySet.has(id) && id !== '6023') adjacentRepeats++;
        }
      }
      prevDaySet = todaySet;
    }

    return {
      avg: {
        energy: sum.energy / n,
        protein: sum.protein / n,
        fat: sum.fat / n,
        carb: sum.carb / n,
      },
      uniqueIngredients: uniqueIds.size,
      adjacentRepeats,
    };
  }, [currentDays]);

  // Display macros: for Day view it's that day; for Week/Month it's the period daily average
  const displayMacros = period === 'day' && inspectedDay ? inspectedDay.totals : periodStats.avg;

  const macroCards = useMemo(() => {
    if (!targetMacros) return [];
    const defs = [
      {
        key: 'energy',
        label: 'Năng lượng',
        val: displayMacros.energy,
        target: targetMacros.energy,
        unit: 'kcal',
        accent: '#059669',
      },
      {
        key: 'protein',
        label: 'Chất đạm',
        val: displayMacros.protein,
        target: targetMacros.protein,
        unit: 'g',
        accent: '#2563eb',
      },
      {
        key: 'fat',
        label: 'Chất béo',
        val: displayMacros.fat,
        target: targetMacros.fat,
        unit: 'g',
        accent: '#d97706',
      },
      {
        key: 'carb',
        label: 'Tinh bột',
        val: displayMacros.carb,
        target: targetMacros.carb,
        unit: 'g',
        accent: '#7c3aed',
      },
    ];

    return defs.map((d) => {
      const pct = d.target > 0 ? Math.round((d.val / d.target) * 100) : 0;
      return {
        ...d,
        pct,
        state: getComplianceState(d.val, d.target),
      };
    });
  }, [displayMacros, targetMacros]);

  const macroEnergyRatios = useMemo(() => {
    const pKcal = displayMacros.protein * 4;
    const fKcal = displayMacros.fat * 9;
    const cKcal = displayMacros.carb * 4;
    const total = pKcal + fKcal + cKcal;
    if (total <= 0) return { p: 0, f: 0, c: 0 };
    const p = Math.round((pKcal / total) * 100);
    const f = Math.round((fKcal / total) * 100);
    const c = Math.max(0, 100 - p - f);
    return { p, f, c };
  }, [displayMacros]);

  const savedMenusForPeriod = useMemo(
    () => workspace.savedMenus.filter((m) => m.period === period),
    [workspace.savedMenus, period]
  );

  const handleSaveCurrentMenu = () => {
    if (!targetMacros || currentDays.length === 0) return;
    const defaultTitle = `Thực đơn ${PERIOD_LABEL[period].toLowerCase()} · ${formatFullDate(
      currentDays[0]?.dateISO
    )}`;
    const menu: SavedGeneratedMenu = {
      id: `SAVED-${period.toUpperCase()}-${Date.now()}`,
      name: saveName.trim() || defaultTitle,
      period,
      createdAt: new Date().toISOString(),
      targetMacros,
      days: currentDays,
    };
    saveGeneratedMenu(menu);
    setSaveName('');
    showToast(`Đã lưu "${menu.name}" vào hồ sơ cá nhân!`);
  };

  const handleLoadSavedMenu = (saved: SavedGeneratedMenu) => {
    setPeriod(saved.period);
    setPlansByPeriod((prev) => ({ ...prev, [saved.period]: saved.days }));
    setSelectedDayIndex(0);
    setShowSavedDrawer(false);
    showToast(`Đã mở thực đơn "${saved.name}"`);
  };

  if (!activeProfile || !targetMacros) {
    return (
      <div className="container">
        <div className="menu-empty-hero">
          <h2>Chưa có hồ sơ dinh dưỡng</h2>
          <p>
            Hãy hoàn thiện thông tin cá nhân và mục tiêu cân nặng để hệ thống tự động thiết kế thực
            đơn khoa học cho bạn.
          </p>
          <Link href="/profile" className="btn btn-primary">
            Thiết lập hồ sơ ngay
          </Link>
        </div>
      </div>
    );
  }

  const targetWeightNum =
    activeProfile.goal === 'Tăng cân' && activeProfile.goal_weight
      ? activeProfile.weight + activeProfile.goal_weight
      : activeProfile.goal === 'Giảm cân' && activeProfile.goal_weight
        ? Math.max(1, activeProfile.weight - activeProfile.goal_weight)
        : activeProfile.weight;

  return (
    <div className="menu-page-shell">
      {/* Top Hero / Control Header */}
      <section className="menu-hero-card">
        <div className="menu-hero-left">
          <div className="menu-profile-chips">
            <span className="menu-chip menu-chip-primary">{activeProfile.name}</span>
            <span className="menu-chip menu-chip-emerald">
              {activeProfile.goal}
              {activeProfile.goal !== 'Duy trì'
                ? ` · ${activeProfile.weight} → ${targetWeightNum.toFixed(1)} kg`
                : ''}
            </span>
            {activeProfile.goal_start_date && activeProfile.goal_end_date && (
              <span className="menu-chip">
                {formatFullDate(activeProfile.goal_start_date)} –{' '}
                {formatFullDate(activeProfile.goal_end_date)}
              </span>
            )}
            <Link href="/catalog" className="menu-chip menu-chip-star">
              ★ {familiarIngredients.length} nguyên liệu quen thuộc
            </Link>
          </div>
          <h1 className="menu-hero-title">
            {period === 'day'
              ? 'Thực đơn ngày thông minh'
              : period === 'week'
                ? 'Kế hoạch thực đơn 7 ngày'
                : 'Lộ trình thực đơn 30 ngày'}
          </h1>
          <p className="menu-hero-subtitle">
            Sinh ngẫu nhiên có kiểm soát từ nguyên liệu quen thuộc · Tối ưu calo &amp; đa lượng ·
            Chống trùng lặp trong ngày và ngày liền kề
          </p>
        </div>

        <div className="menu-hero-actions">
          <button
            type="button"
            className="btn btn-emerald-cta"
            onClick={() => handleGenerate(period, true)}
          >
            ↻ Tạo thực đơn mới
          </button>

          <div className="menu-save-inline">
            <input
              type="text"
              className="form-control menu-save-input"
              placeholder="Tên thực đơn để lưu..."
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveCurrentMenu}
              disabled={currentDays.length === 0}
            >
              Lưu
            </button>
          </div>

          <button
            type="button"
            className={`btn${showSavedDrawer ? ' btn-primary' : ''}`}
            onClick={() => setShowSavedDrawer((prev) => !prev)}
          >
            Đã lưu ({savedMenusForPeriod.length})
          </button>
        </div>
      </section>

      {/* Saved Menus Drawer */}
      {showSavedDrawer && (
        <section className="saved-menus-drawer">
          <div className="saved-menus-header">
            <strong>Thực đơn {PERIOD_LABEL[period].toLowerCase()} đã lưu</strong>
            <button
              type="button"
              className="btn"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => setShowSavedDrawer(false)}
            >
              Đóng
            </button>
          </div>
          {savedMenusForPeriod.length === 0 ? (
            <p className="saved-menus-empty">
              Chưa có thực đơn nào được lưu cho chế độ này. Nhấn &ldquo;Lưu&rdquo; để giữ lại thực
              đơn bạn ưng ý.
            </p>
          ) : (
            <div className="saved-menus-list">
              {savedMenusForPeriod.map((sm) => (
                <div key={sm.id} className="saved-menu-item">
                  <div className="saved-menu-meta" onClick={() => handleLoadSavedMenu(sm)}>
                    <strong>{sm.name}</strong>
                    <span>
                      {sm.days.length} ngày · TB{' '}
                      {Math.round(
                        sm.days.reduce((s, d) => s + d.totals.energy, 0) / Math.max(1, sm.days.length)
                      )}{' '}
                      kcal/ngày
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => handleLoadSavedMenu(sm)}
                    >
                      Mở
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => {
                        deleteSavedMenu(sm.id);
                        showToast('Đã xóa thực đơn đã lưu');
                      }}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Macro Summary Dashboard */}
      <section className="menu-macros-dashboard">
        <div className="menu-macro-cards">
          {macroCards.map((card) => (
            <div key={card.key} className="menu-macro-card">
              <div className="menu-macro-card-top">
                <span className="menu-macro-label">
                  {card.label}
                  {period !== 'day' ? ' (TB/ngày)' : ''}
                </span>
                <span className={`menu-pct-badge ${card.state}`}>{card.pct}%</span>
              </div>
              <div className="menu-macro-numbers">
                <strong>{Math.round(card.val).toLocaleString('vi-VN')}</strong>
                <span>
                  / {Math.round(card.target).toLocaleString('vi-VN')} {card.unit}
                </span>
              </div>
              <div className="menu-macro-track">
                <div
                  className={`menu-macro-fill ${card.state}`}
                  style={{ width: `${Math.min(100, card.pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Energy Distribution & Variety Bar */}
        <div className="menu-insights-bar">
          <div className="menu-ratio-wrap">
            <div className="menu-ratio-labels">
              <span>Tỷ lệ năng lượng đa lượng:</span>
              <span>
                <i className="dot dot-p" /> Đạm <strong>{macroEnergyRatios.p}%</strong>
              </span>
              <span>
                <i className="dot dot-f" /> Béo <strong>{macroEnergyRatios.f}%</strong>
              </span>
              <span>
                <i className="dot dot-c" /> Tinh bột <strong>{macroEnergyRatios.c}%</strong>
              </span>
            </div>
            <div className="menu-ratio-track">
              <div className="ratio-seg ratio-p" style={{ width: `${macroEnergyRatios.p}%` }} />
              <div className="ratio-seg ratio-f" style={{ width: `${macroEnergyRatios.f}%` }} />
              <div className="ratio-seg ratio-c" style={{ width: `${macroEnergyRatios.c}%` }} />
            </div>
          </div>

          <div className="menu-variety-badges">
            <span className="variety-pill">
              <strong>{periodStats.uniqueIngredients}</strong> nguyên liệu khác nhau
            </span>
            {period !== 'day' && (
              <span className="variety-pill variety-pill-ok">
                {periodStats.adjacentRepeats === 0
                  ? '✓ Không trùng lặp ngày liền kề'
                  : `${periodStats.adjacentRepeats} món lặp liền kề`}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* WEEKLY OVERVIEW STRIP */}
      {period === 'week' && currentDays.length > 0 && (
        <section className="week-overview-strip">
          {currentDays.map((day, idx) => {
            const isSelected = idx === selectedDayIndex;
            const state = getComplianceState(day.totals.energy, targetMacros.energy);
            const thumbs = day.slots
              .flatMap((s) => s.items)
              .filter((i) => i.img_path)
              .slice(0, 4);

            return (
              <button
                key={day.id}
                type="button"
                className={`week-day-card${isSelected ? ' active' : ''}`}
                onClick={() => setSelectedDayIndex(idx)}
              >
                <div className="week-day-head">
                  <span className="week-day-name">{day.label}</span>
                  <span className="week-day-date">{formatShortDate(day.dateISO)}</span>
                </div>
                <div className="week-day-kcal">
                  <strong>{Math.round(day.totals.energy).toLocaleString('vi-VN')}</strong>
                  <span>kcal</span>
                </div>
                <div className="week-day-mini-macros">
                  <span>P {Math.round(day.totals.protein)}g</span>
                  <span>F {Math.round(day.totals.fat)}g</span>
                  <span>C {Math.round(day.totals.carb)}g</span>
                </div>
                <div className="week-day-thumbs">
                  {thumbs.map((t, tIdx) => (
                    <img
                      key={`${t.id}-${tIdx}`}
                      src={normalizeImagePath(t.img_path) || ''}
                      alt={t.name_vn}
                      loading="lazy"
                    />
                  ))}
                  <span className={`compliance-dot ${state}`} />
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* MONTHLY 30-DAY CALENDAR GRID */}
      {period === 'month' && currentDays.length > 0 && (
        <section className="month-calendar-section">
          <div className="month-calendar-header">
            <span>T2</span>
            <span>T3</span>
            <span>T4</span>
            <span>T5</span>
            <span>T6</span>
            <span>T7</span>
            <span>CN</span>
          </div>
          <div className="month-calendar-grid">
            {currentDays.map((day, idx) => {
              const isSelected = idx === selectedDayIndex;
              const state = getComplianceState(day.totals.energy, targetMacros.energy);
              const thumbs = day.slots
                .flatMap((s) => s.items)
                .filter((i) => i.img_path)
                .slice(0, 3);

              return (
                <button
                  key={day.id}
                  type="button"
                  className={`month-day-cell${isSelected ? ' active' : ''}`}
                  onClick={() => setSelectedDayIndex(idx)}
                >
                  <div className="month-cell-top">
                    <span className="month-cell-num">{day.label}</span>
                    <span className="month-cell-date">{formatShortDate(day.dateISO)}</span>
                  </div>
                  <div className="month-cell-kcal">
                    <span className={`compliance-dot ${state}`} />
                    <strong>{Math.round(day.totals.energy)} kcal</strong>
                  </div>
                  <div className="month-cell-thumbs">
                    {thumbs.map((t, tIdx) => (
                      <img
                        key={`${t.id}-${tIdx}`}
                        src={normalizeImagePath(t.img_path) || ''}
                        alt={t.name_vn}
                        loading="lazy"
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* DETAILED 4-MEAL BREAKDOWN FOR SELECTED DAY */}
      {inspectedDay && (
        <section className="day-detail-section">
          <div className="day-detail-header">
            <div>
              <h2 className="day-detail-title">
                {inspectedDay.label}
                {inspectedDay.dateISO ? ` · ${formatFullDate(inspectedDay.dateISO)}` : ''}
              </h2>
              <span className="day-detail-sub">
                Tổng ngày: <strong>{Math.round(inspectedDay.totals.energy)} kcal</strong> · Đạm{' '}
                <strong>{Math.round(inspectedDay.totals.protein)}g</strong> · Béo{' '}
                <strong>{Math.round(inspectedDay.totals.fat)}g</strong> · Tinh bột{' '}
                <strong>{Math.round(inspectedDay.totals.carb)}g</strong>
              </span>
            </div>
            {period !== 'day' && (
              <div className="day-nav-controls">
                <button
                  type="button"
                  className="btn"
                  disabled={selectedDayIndex <= 0}
                  onClick={() => setSelectedDayIndex((i) => Math.max(0, i - 1))}
                >
                  ← Ngày trước
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={selectedDayIndex >= currentDays.length - 1}
                  onClick={() =>
                    setSelectedDayIndex((i) => Math.min(currentDays.length - 1, i + 1))
                  }
                >
                  Ngày tiếp →
                </button>
              </div>
            )}
          </div>

          <div className="meal-slots-grid">
            {inspectedDay.slots.map((slotObj) => {
              const meta = SLOT_META[slotObj.slot];
              return (
                <div key={slotObj.slot} className="meal-slot-card">
                  <div className="meal-slot-header">
                    <div className="meal-slot-title-wrap">
                      <span className={`meal-slot-badge ${meta.badgeClass}`}>{meta.title}</span>
                      <span className="meal-slot-time">{meta.subtitle}</span>
                    </div>
                    <div className="meal-slot-kcal">
                      <strong>{Math.round(slotObj.energy)}</strong> kcal
                    </div>
                  </div>

                  <div className="meal-slot-items">
                    {slotObj.items.map((item) => {
                      const imgUrl = normalizeImagePath(item.img_path);
                      return (
                        <div key={`${slotObj.slot}-${item.id}`} className="meal-food-row">
                          <div className="meal-food-thumb">
                            {imgUrl ? (
                              <img src={imgUrl} alt={item.name_vn} loading="lazy" />
                            ) : (
                              <span>{item.name_vn.charAt(0)}</span>
                            )}
                          </div>
                          <div className="meal-food-info">
                            <span className="meal-food-name">{item.name_vn}</span>
                            <span className="meal-food-macros">
                              {Math.round(item.energy)} kcal · Đạm {item.protein.toFixed(1)}g · Béo{' '}
                              {item.fat.toFixed(1)}g · Carb {item.carb.toFixed(1)}g
                            </span>
                          </div>
                          <span className="meal-food-grams">{item.amount_g}g</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="meal-slot-footer">
                    <span>Đạm {slotObj.protein.toFixed(1)}g</span>
                    <span>Béo {slotObj.fat.toFixed(1)}g</span>
                    <span>Carb {slotObj.carb.toFixed(1)}g</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
