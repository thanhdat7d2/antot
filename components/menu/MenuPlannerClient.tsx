'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { getProfileTargetMacros, parseNutrient } from '@/lib/nutrition';
import type {
  DayMenu,
  DishItem,
  MealItem,
  NutritionNeedsItem,
  Profile,
  WeekMenu,
  WeekMenuDays,
} from '@/lib/types';
import { useTopBar } from '@/components/layout/TopBarContext';
import { useToast } from '@/components/ui/ToastProvider';
import Modal from '@/components/ui/Modal';

const MENU_TABS = [
  { id: 'day', label: 'Thực đơn ngày' },
  { id: 'week', label: 'Thực đơn tuần' },
];

interface SelectedDayMeal {
  id: string;
  name: string;
  time_of_day: string;
  energy: number;
  protein: number;
  fat: number;
  carb: number;
  dishes: { id: string | number; amount_g: number }[];
}

const WEEK_DAY_LABELS: { key: keyof WeekMenuDays; label: string }[] = [
  { key: 'mon', label: 'Thứ Hai' },
  { key: 'tue', label: 'Thứ Ba' },
  { key: 'wed', label: 'Thứ Tư' },
  { key: 'thu', label: 'Thứ Năm' },
  { key: 'fri', label: 'Thứ Sáu' },
  { key: 'sat', label: 'Thứ Bảy' },
  { key: 'sun', label: 'Chủ Nhật' },
];

const EMPTY_WEEK_DAYS: WeekMenuDays = {
  mon: '',
  tue: '',
  wed: '',
  thu: '',
  fri: '',
  sat: '',
  sun: '',
};

function getBarVariant(pct: number): string {
  if (pct < 85) return 'warning';
  if (pct <= 115) return 'success';
  return 'danger';
}

export interface MenuInitialData {
  meals: MealItem[];
  dayMenus: DayMenu[];
  weekMenus: WeekMenu[];
  needs: NutritionNeedsItem[];
  dishes: DishItem[];
  activeProfile: Profile | null;
}

export default function MenuPlannerClient({ initialData }: { initialData: MenuInitialData }) {
  const { showToast } = useToast();
  const { setConfig } = useTopBar();

  const [activeTab, setActiveTab] = useState<'day' | 'week'>('day');

  useEffect(() => {
    setConfig({
      tabs: MENU_TABS,
      activeTab,
      onSelect: (id) => setActiveTab(id as 'day' | 'week'),
    });
    return () => setConfig(null);
  }, [activeTab, setConfig]);
  const [meals, setMeals] = useState<MealItem[]>(initialData.meals);
  const [dayMenus, setDayMenus] = useState<DayMenu[]>(initialData.dayMenus);
  const [weekMenus, setWeekMenus] = useState<WeekMenu[]>(initialData.weekMenus);
  const [needsDatabase, setNeedsDatabase] = useState<NutritionNeedsItem[]>(initialData.needs);
  const [dishes, setDishes] = useState<DishItem[]>(initialData.dishes);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(initialData.activeProfile);

  // Day form state
  const [selectedDayMenuId, setSelectedDayMenuId] = useState('');
  const [dayMenuName, setDayMenuName] = useState('');
  const [selectedDayMeals, setSelectedDayMeals] = useState<SelectedDayMeal[]>([]);
  const [mealSelectorOpen, setMealSelectorOpen] = useState(false);

  // Week form state
  const [selectedWeekMenuId, setSelectedWeekMenuId] = useState('');
  const [weekMenuName, setWeekMenuName] = useState('');
  const [weekDays, setWeekDays] = useState<WeekMenuDays>(EMPTY_WEEK_DAYS);

  const loadAllData = useCallback(async () => {
    try {
      const [mealsData, dayData, weekData, needsData, baseDishes, customDishes, profiles] =
        await Promise.all([
          api.get<MealItem[]>('/meals'),
          api.get<DayMenu[]>('/day_menus'),
          api.get<WeekMenu[]>('/week_menus'),
          api.get<NutritionNeedsItem[]>('/needs'),
          api.get<DishItem[]>('/dishes'),
          api.get<DishItem[]>('/custom_dishes'),
          api.get<Profile[]>('/profile'),
        ]);

      setMeals(mealsData);
      setDayMenus(dayData);
      setWeekMenus(weekData);
      setNeedsDatabase(needsData);
      setDishes([...customDishes, ...baseDishes]);
      setActiveProfile(profiles && profiles.length > 0 ? profiles[0] : null);
    } catch (error) {
      console.error('Failed to load planner data:', error);
      showToast('Không thể tải thông tin thực đơn', 'danger');
    }
  }, [showToast]);

  const targetNeeds = useMemo(() => {
    if (!activeProfile || !needsDatabase.length) return null;
    return getProfileTargetMacros(activeProfile, needsDatabase);
  }, [activeProfile, needsDatabase]);

  const handleSelectDayMenu = (id: string) => {
    setSelectedDayMenuId(id);
    if (!id) {
      setDayMenuName('');
      setSelectedDayMeals([]);
      return;
    }
    const found = dayMenus.find((dm) => dm.id === id);
    if (!found) return;
    setDayMenuName(found.name);
    const reconstructed: SelectedDayMeal[] = [];
    for (const dm of found.meals || []) {
      const mealObj = meals.find((m) => m.id === dm.id);
      if (mealObj) {
        reconstructed.push({
          id: mealObj.id,
          name: mealObj.name,
          time_of_day: dm.time_of_day || mealObj.time_of_day,
          energy: parseNutrient(mealObj.energy),
          protein: parseNutrient(mealObj['Chất đạm']),
          fat: parseNutrient(mealObj['Chất béo (Fat)']),
          carb: parseNutrient(mealObj['Chất bột đường']),
          dishes: mealObj.dishes || [],
        });
      }
    }
    setSelectedDayMeals(reconstructed);
  };

  const handleAddMealToDay = (m: MealItem) => {
    setSelectedDayMeals((prev) => [
      ...prev,
      {
        id: m.id,
        name: m.name,
        time_of_day: m.time_of_day,
        energy: parseNutrient(m.energy),
        protein: parseNutrient(m['Chất đạm']),
        fat: parseNutrient(m['Chất béo (Fat)']),
        carb: parseNutrient(m['Chất bột đường']),
        dishes: m.dishes || [],
      },
    ]);
    setMealSelectorOpen(false);
  };

  const handleSaveDayMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDayMeals.length === 0) {
      showToast('Vui lòng thêm ít nhất 1 bữa ăn vào thực đơn ngày!', 'danger');
      return;
    }

    const dayMenuData: DayMenu = {
      id: selectedDayMenuId || `DAY-MENU-${Date.now()}`,
      name: dayMenuName,
      meals: selectedDayMeals.map((sm) => ({ id: sm.id, time_of_day: sm.time_of_day })),
    };

    const updatedList = selectedDayMenuId
      ? dayMenus.map((dm) => (dm.id === selectedDayMenuId ? dayMenuData : dm))
      : [...dayMenus, dayMenuData];

    try {
      await api.post('/day_menus', updatedList);
      showToast('Lưu thực đơn ngày thành công!');
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu thực đơn ngày', 'danger');
    }
  };

  const handleDeleteDayMenu = async () => {
    if (!selectedDayMenuId || !confirm('Bạn có chắc chắn muốn xóa thực đơn ngày này không?')) {
      return;
    }
    const updated = dayMenus.filter((dm) => dm.id !== selectedDayMenuId);
    try {
      await api.post('/day_menus', updated);
      showToast('Đã xóa thực đơn ngày!');
      setSelectedDayMenuId('');
      setDayMenuName('');
      setSelectedDayMeals([]);
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa thực đơn ngày', 'danger');
    }
  };

  const handleSelectWeekMenu = (id: string) => {
    setSelectedWeekMenuId(id);
    if (!id) {
      setWeekMenuName('');
      setWeekDays(EMPTY_WEEK_DAYS);
      return;
    }
    const found = weekMenus.find((wm) => wm.id === id);
    if (!found) return;
    setWeekMenuName(found.name);
    setWeekDays({ ...EMPTY_WEEK_DAYS, ...found.days });
  };

  const handleSaveWeekMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    const weekMenuData: WeekMenu = {
      id: selectedWeekMenuId || `WEEK-MENU-${Date.now()}`,
      name: weekMenuName,
      days: weekDays,
    };

    const updatedList = selectedWeekMenuId
      ? weekMenus.map((wm) => (wm.id === selectedWeekMenuId ? weekMenuData : wm))
      : [...weekMenus, weekMenuData];

    try {
      await api.post('/week_menus', updatedList);
      showToast('Lưu thực đơn tuần thành công!');
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('Không thể lưu thực đơn tuần', 'danger');
    }
  };

  const handleDeleteWeekMenu = async () => {
    if (!selectedWeekMenuId || !confirm('Bạn có chắc chắn muốn xóa thực đơn tuần này không?')) {
      return;
    }
    const updated = weekMenus.filter((wm) => wm.id !== selectedWeekMenuId);
    try {
      await api.post('/week_menus', updated);
      showToast('Đã xóa thực đơn tuần!');
      setSelectedWeekMenuId('');
      setWeekMenuName('');
      setWeekDays(EMPTY_WEEK_DAYS);
      await loadAllData();
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa thực đơn tuần', 'danger');
    }
  };

  // Compute analysis totals & breakdown
  const analysis = useMemo(() => {
    let sumEnergy = 0;
    let sumProtein = 0;
    let sumFat = 0;
    let sumCarb = 0;

    if (activeTab === 'day') {
      for (const meal of selectedDayMeals) {
        sumEnergy += meal.energy;
        sumProtein += meal.protein;
        sumFat += meal.fat;
        sumCarb += meal.carb;
      }
      return {
        energy: sumEnergy,
        protein: sumProtein,
        fat: sumFat,
        carb: sumCarb,
        weekBreakdown: [] as { label: string; name: string; energy: number }[],
      };
    }

    let totalDaysCount = 0;
    const weekBreakdown: { label: string; name: string; energy: number }[] = [];

    for (const { key, label } of WEEK_DAY_LABELS) {
      const dayMenuId = weekDays[key];
      if (!dayMenuId) continue;
      const dMenu = dayMenus.find((dm) => dm.id === dayMenuId);
      if (!dMenu) continue;

      totalDaysCount++;
      let dayEnergy = 0;
      let dayProtein = 0;
      let dayFat = 0;
      let dayCarb = 0;

      for (const dmMeal of dMenu.meals || []) {
        const mealObj = meals.find((m) => m.id === dmMeal.id);
        if (mealObj) {
          dayEnergy += parseNutrient(mealObj.energy);
          dayProtein += parseNutrient(mealObj['Chất đạm']);
          dayFat += parseNutrient(mealObj['Chất béo (Fat)']);
          dayCarb += parseNutrient(mealObj['Chất bột đường']);
        }
      }

      sumEnergy += dayEnergy;
      sumProtein += dayProtein;
      sumFat += dayFat;
      sumCarb += dayCarb;
      weekBreakdown.push({ label, name: dMenu.name, energy: dayEnergy });
    }

    if (totalDaysCount > 0) {
      sumEnergy /= 7;
      sumProtein /= 7;
      sumFat /= 7;
      sumCarb /= 7;
    }

    return { energy: sumEnergy, protein: sumProtein, fat: sumFat, carb: sumCarb, weekBreakdown };
  }, [activeTab, selectedDayMeals, weekDays, dayMenus, meals]);

  const macroRows = useMemo(() => {
    if (!targetNeeds) return [];
    const items = [
      { label: 'Năng lượng (Calories)', val: analysis.energy, target: targetNeeds.energy, unit: 'kcal' },
      { label: 'Chất đạm (Protein)', val: analysis.protein, target: targetNeeds.protein, unit: 'g' },
      { label: 'Chất béo (Fat)', val: analysis.fat, target: targetNeeds.fat, unit: 'g' },
      { label: 'Chất bột đường (Carb)', val: analysis.carb, target: targetNeeds.carb, unit: 'g' },
    ];
    return items.map((item) => {
      const pct = item.target > 0 ? (item.val / item.target) * 100 : 0;
      return { ...item, pct, variant: getBarVariant(pct) };
    });
  }, [analysis, targetNeeds]);

  const assessmentLines = useMemo(() => {
    if (!targetNeeds || analysis.energy === 0) return [];
    const lines: string[] = [];
    const pctE = targetNeeds.energy > 0 ? (analysis.energy / targetNeeds.energy) * 100 : 0;

    if (pctE < 85) {
      lines.push(
        '⚠️ Năng lượng (Calorie) còn thiếu so với nhu cầu khuyến nghị. Bạn nên tăng khẩu phần ăn hoặc bổ sung các món giàu dinh dưỡng hơn.'
      );
    } else if (pctE > 115) {
      lines.push(
        '⚠️ Năng lượng (Calorie) đang vượt mức khuyến nghị. Bạn có thể giảm bớt khẩu phần ăn để kiểm soát thể trạng tốt hơn.'
      );
    } else {
      lines.push('✅ Tổng năng lượng đạt mức cân đối xuất sắc!');
    }

    const calcTotalKcal = analysis.protein * 4 + analysis.fat * 9 + analysis.carb * 4;
    if (calcTotalKcal > 0) {
      const pRatio = Math.round(((analysis.protein * 4) / calcTotalKcal) * 100);
      const fRatio = Math.round(((analysis.fat * 9) / calcTotalKcal) * 100);
      const cRatio = Math.round(((analysis.carb * 4) / calcTotalKcal) * 100);

      lines.push(`📊 Tỷ lệ năng lượng thực tế: Đạm ${pRatio}%, Béo ${fRatio}%, Carb ${cRatio}%.`);
      let tip = '💡 Tỷ lệ khuyến nghị tiêu chuẩn là Đạm 12-20%, Béo 20-30%, Carb 50-65%. ';
      if (pRatio < 12) tip += 'Bạn nên bổ sung thêm đạm (trứng, sữa, thịt cá). ';
      if (fRatio > 30) tip += 'Nên giảm bớt chất béo bão hòa từ dầu mỡ động vật. ';
      if (cRatio > 65) tip += 'Hãy hạn chế lượng tinh bột đường (cơm, bánh ngọt). ';
      lines.push(tip);
    }
    return lines;
  }, [analysis, targetNeeds]);

  return (
    <div className="container">
      <div className="menu-layout">
        {/* Left Side: Planner */}
        <div className="planner-card">
          {activeTab === 'day' ? (
            <div>
              <h2 className="section-title">Quản lý thực đơn ngày</h2>
              <div className="form-group">
                <label className="form-label" htmlFor="select-day-menu">
                  Chọn thực đơn mẫu
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <select
                    id="select-day-menu"
                    className="form-control"
                    value={selectedDayMenuId}
                    onChange={(e) => handleSelectDayMenu(e.target.value)}
                  >
                    <option value="">-- Tạo mới thực đơn ngày --</option>
                    {dayMenus.map((dm) => (
                      <option key={dm.id} value={dm.id}>
                        {dm.name}
                      </option>
                    ))}
                  </select>
                  {selectedDayMenuId && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={handleDeleteDayMenu}
                    >
                      Xóa
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveDayMenu} style={{ marginTop: 25 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="day-menu-name">
                    Tên thực đơn ngày
                  </label>
                  <input
                    type="text"
                    id="day-menu-name"
                    className="form-control"
                    placeholder="Ngày Keto, Ngày Tăng Cơ..."
                    value={dayMenuName}
                    onChange={(e) => setDayMenuName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Các bữa ăn trong ngày</label>
                  <div className="builder-list">
                    {selectedDayMeals.length === 0 ? (
                      <div
                        style={{
                          textAlign: 'center',
                          color: 'var(--text-secondary)',
                          padding: 15,
                          fontStyle: 'italic',
                          fontSize: 13,
                        }}
                      >
                        Chưa chọn bữa ăn nào cho ngày này.
                      </div>
                    ) : (
                      selectedDayMeals.map((meal, idx) => (
                        <div key={`${meal.id}-${idx}`} className="builder-row">
                          <span className="builder-name" style={{ flex: 1.5 }}>
                            {meal.name}
                          </span>
                          <select
                            className="form-control"
                            style={{ flex: 1, padding: 6, fontSize: 13 }}
                            value={meal.time_of_day}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setSelectedDayMeals((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, time_of_day: nextVal } : item
                                )
                              );
                            }}
                          >
                            <option value="Sáng">Sáng</option>
                            <option value="Trưa">Trưa</option>
                            <option value="Chiều">Chiều</option>
                            <option value="Tối">Tối</option>
                            <option value="Xế">Xế</option>
                          </select>
                          <button
                            type="button"
                            className="builder-remove"
                            onClick={() =>
                              setSelectedDayMeals((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            Xóa
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn"
                    style={{ width: '100%', marginTop: 10 }}
                    onClick={() => setMealSelectorOpen(true)}
                  >
                    + THÊM BỮA ĂN VÀO THỰC ĐƠN
                  </button>
                </div>

                <div style={{ marginTop: 30 }}>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    LƯU THỰC ĐƠN NGÀY
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div>
              <h2 className="section-title">Quản lý thực đơn tuần</h2>
              <div className="form-group">
                <label className="form-label" htmlFor="select-week-menu">
                  Chọn thực đơn tuần
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <select
                    id="select-week-menu"
                    className="form-control"
                    value={selectedWeekMenuId}
                    onChange={(e) => handleSelectWeekMenu(e.target.value)}
                  >
                    <option value="">-- Tạo mới thực đơn tuần --</option>
                    {weekMenus.map((wm) => (
                      <option key={wm.id} value={wm.id}>
                        {wm.name}
                      </option>
                    ))}
                  </select>
                  {selectedWeekMenuId && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={handleDeleteWeekMenu}
                    >
                      Xóa
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveWeekMenu} style={{ marginTop: 25 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="week-menu-name">
                    Tên thực đơn tuần
                  </label>
                  <input
                    type="text"
                    id="week-menu-name"
                    className="form-control"
                    placeholder="Tuần Giảm Mỡ 1, Tuần Dinh Dưỡng..."
                    value={weekMenuName}
                    onChange={(e) => setWeekMenuName(e.target.value)}
                    required
                  />
                </div>

                <div className="week-days-planner">
                  {WEEK_DAY_LABELS.map(({ key, label }) => (
                    <div key={key} className="day-select-row">
                      <span className="day-label">{label}</span>
                      <select
                        className="form-control day-menu-select"
                        value={weekDays[key]}
                        onChange={(e) =>
                          setWeekDays((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                      >
                        <option value="">-- Nghỉ / Không ăn --</option>
                        {dayMenus.map((dm) => (
                          <option key={dm.id} value={dm.id}>
                            {dm.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 30 }}>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    LƯU THỰC ĐƠN TUẦN
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Right Side: Nutritional Analysis */}
        <div className="analysis-card">
          <h2 className="section-title">Phân tích dinh dưỡng &amp; Đánh giá</h2>

          {!activeProfile ? (
            <div className="alert alert-danger">
              Vui lòng hoàn thiện hồ sơ mục tiêu dinh dưỡng trước để xem đánh giá chính xác.
            </div>
          ) : (
            <div>
              <div className="comparison-summary">
                Đang đánh giá đối chiếu với mục tiêu dinh dưỡng của bạn
                {activeTab === 'week' ? ' (trung bình ngày trong tuần).' : '.'}
              </div>

              <div className="macro-assessment">
                {macroRows.map((row) => (
                  <div key={row.label} className="macro-progress-group">
                    <div className="macro-progress-header">
                      <span>{row.label}</span>
                      <strong>
                        {row.val.toFixed(1)} / {row.target.toFixed(1)} {row.unit}
                      </strong>
                    </div>
                    <div className="progress-bar-container">
                      <div
                        className={`progress-bar ${row.variant}`}
                        style={{ width: `${Math.min(100, row.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="assessment-card-text">
                <h4
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    marginBottom: 8,
                  }}
                >
                  Nhận xét chuyên môn:
                </h4>
                {assessmentLines.length === 0 ? (
                  <p>
                    Hãy lên kế hoạch thực đơn bằng cách thêm món ăn hoặc chọn một thực đơn mẫu để
                    xem phân tích chi tiết.
                  </p>
                ) : (
                  assessmentLines.map((line, idx) => (
                    <p key={idx} style={{ marginBottom: 6 }}>
                      {line}
                    </p>
                  ))
                )}
              </div>

              <div style={{ marginTop: 25 }}>
                <h4 className="section-title" style={{ fontSize: 14 }}>
                  {activeTab === 'day' ? 'Chi tiết món ăn trong ngày' : 'Tổng quan từng ngày trong tuần'}
                </h4>

                {activeTab === 'day'
                  ? selectedDayMeals.map((meal, idx) => (
                      <div key={`${meal.id}-${idx}`} className="breakdown-meal-block">
                        <div className="breakdown-meal-header">
                          <span>
                            Bữa {meal.time_of_day}: {meal.name}
                          </span>
                          <span>{meal.energy.toFixed(1)} kcal</span>
                        </div>
                        <ul className="breakdown-meal-dishes">
                          {meal.dishes.length === 0 ? (
                            <li>Không có món ăn nào</li>
                          ) : (
                            meal.dishes.map((md, dIdx) => {
                              const dishObj = dishes.find((d) => String(d.id) === String(md.id));
                              return (
                                <li key={`${md.id}-${dIdx}`}>
                                  <span>{dishObj ? dishObj.name_vn : 'Món ăn'}</span>
                                  <span>{md.amount_g}g</span>
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </div>
                    ))
                  : analysis.weekBreakdown.map((item) => (
                      <div key={item.label} className="breakdown-meal-block">
                        <div className="breakdown-meal-header">
                          <span>
                            {item.label}: {item.name}
                          </span>
                          <span>{item.energy.toFixed(1)} kcal</span>
                        </div>
                      </div>
                    ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Meal Selector Modal */}
      <Modal
        open={mealSelectorOpen}
        title="Chọn bữa ăn để thêm"
        onClose={() => setMealSelectorOpen(false)}
        maxWidth={500}
        zIndex={1100}
      >
        <div className="selector-list">
          {meals.length === 0 ? (
            <div
              style={{
                padding: 20,
                textAlign: 'center',
                color: 'var(--text-secondary)',
                fontStyle: 'italic',
              }}
            >
              Chưa có bữa ăn nào được lưu. Vui lòng tạo bữa ăn trong tab Catalog trước!
            </div>
          ) : (
            meals.map((m) => (
              <div
                key={m.id}
                className="selector-row"
                onClick={() => handleAddMealToDay(m)}
              >
                <div>
                  <div className="selector-name">{m.name}</div>
                  <div className="selector-cat">
                    {m.time_of_day} - {parseNutrient(m.energy)} kcal
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 10px', fontSize: 11 }}
                >
                  CHỌN
                </button>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
