'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  adjustNutrientRange,
  calculateAge,
  calculateBMI,
  calculateGoalDiffs,
  estimateGoalDate,
  formatNutrientValue,
  getAgeGroup,
  getFieldRules,
  getTodayISO,
  matchNeedsRecord,
  shouldHideBMI,
} from '@/lib/nutrition';
import type { Gender, GoalType, NutritionNeedsItem, Profile } from '@/lib/types';
import { useUserData } from '@/components/providers/UserDataProvider';
import { useToast } from '@/components/ui/ToastProvider';

const GOAL_OPTIONS: { value: GoalType; label: string }[] = [
  { value: 'Duy trì', label: 'Duy trì thể trạng' },
  { value: 'Tăng cân', label: 'Tăng cân' },
  { value: 'Giảm cân', label: 'Giảm cân' },
];

export interface ProfileInitialData {
  needs: NutritionNeedsItem[];
}

export default function ProfileClient({ initialData }: { initialData: ProfileInitialData }) {
  const { showToast } = useToast();
  const { workspace, hydrated, setProfile, exportToFile, importFromFile, resetWorkspace } =
    useUserData();
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [needsDatabase] = useState<NutritionNeedsItem[]>(initialData.needs);
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<Gender>('Nam');
  const [laborLevel, setLaborLevel] = useState('N/A');
  const [physStatus, setPhysStatus] = useState('N/A');
  const [pathology, setPathology] = useState('Không');
  const [athlete, setAthlete] = useState(false);

  const [measureDate, setMeasureDate] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');

  const [activeGoal, setActiveGoal] = useState<GoalType>('Duy trì');
  const [goalWeight, setGoalWeight] = useState('');
  const [goalSpeed, setGoalSpeed] = useState('');

  useEffect(() => {
    if (!hydrated) return;
    const p = workspace.profile;
    if (p) {
      setFullName(p.name || '');
      setDob(p.dob || '');
      setGender(p.gender || 'Nam');
      setLaborLevel(p.labor_level || 'N/A');
      setPhysStatus(p.physiological_condition || 'N/A');
      setPathology(p.pathology || 'Không');
      setAthlete(Boolean(p.athlete));
      setMeasureDate(p.measure_date || getTodayISO());
      setHeight(p.height ? String(p.height) : '');
      setWeight(p.weight ? String(p.weight) : '');
      setActiveGoal(p.goal || 'Duy trì');
      setGoalWeight(p.goal_weight != null ? String(p.goal_weight) : '');
      setGoalSpeed(p.goal_speed != null ? String(p.goal_speed) : '');
    } else {
      setMeasureDate(getTodayISO());
    }
  }, [hydrated, workspace.profile]);

  const ageInfo = useMemo(() => calculateAge(dob), [dob]);
  const ageGroup = useMemo(
    () => (ageInfo ? getAgeGroup(ageInfo.years, ageInfo.totalMonths) : '--'),
    [ageInfo]
  );

  const fieldRules = useMemo(
    () => getFieldRules(ageInfo ? ageInfo.totalMonths : null, gender),
    [ageInfo, gender]
  );

  const effectiveLabor = fieldRules.disableLabor
    ? 'N/A'
    : laborLevel === 'N/A'
      ? 'Nhẹ'
      : laborLevel;
  const effectivePhys = fieldRules.disablePhys
    ? 'N/A'
    : physStatus === 'N/A'
      ? 'Không có thai'
      : physStatus;

  const hideBmi = shouldHideBMI(athlete, effectivePhys, pathology);
  const bmi = useMemo(
    () => calculateBMI(parseFloat(height), parseFloat(weight)),
    [height, weight]
  );

  const estimatedDate = useMemo(
    () => estimateGoalDate(activeGoal, parseFloat(goalWeight), parseFloat(goalSpeed)),
    [activeGoal, goalWeight, goalSpeed]
  );

  const matchedNeeds = useMemo(
    () =>
      matchNeedsRecord(
        needsDatabase,
        ageGroup === '--' ? '' : ageGroup,
        gender,
        effectiveLabor,
        effectivePhys,
        fieldRules.disableLabor,
        fieldRules.disablePhys
      ),
    [needsDatabase, ageGroup, gender, effectiveLabor, effectivePhys, fieldRules]
  );

  const goalDiffs = useMemo(
    () => calculateGoalDiffs(activeGoal, parseFloat(goalSpeed) || 0),
    [activeGoal, goalSpeed]
  );

  const handleGoalChange = (goal: GoalType) => {
    setActiveGoal(goal);
    if (goal !== 'Duy trì') {
      if (!goalWeight) setGoalWeight('5.0');
      if (!goalSpeed) setGoalSpeed('0.5');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const profileData: Profile = {
      name: fullName,
      dob,
      gender,
      labor_level: effectiveLabor,
      physiological_condition: effectivePhys,
      pathology,
      athlete,
      measure_date: measureDate,
      height: parseInt(height, 10),
      weight: parseFloat(weight),
      goal: activeGoal,
      goal_weight: activeGoal !== 'Duy trì' ? parseFloat(goalWeight) || null : null,
      goal_speed: activeGoal !== 'Duy trì' ? parseFloat(goalSpeed) || null : null,
    };

    setProfile(profileData);
    showToast('Đã lưu hồ sơ vào thiết bị của bạn!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importFromFile(file);
      showToast('Đã tải dữ liệu cá nhân từ tệp thành công!');
    } catch (err) {
      console.error(err);
      showToast('Không thể đọc tệp dữ liệu. Hãy chọn tệp .json hợp lệ.', 'danger');
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = () => {
    if (!confirm('Xóa toàn bộ dữ liệu cá nhân (hồ sơ, món tự tạo, bữa ăn, thực đơn) trên trình duyệt này?')) {
      return;
    }
    resetWorkspace();
    setFullName('');
    setDob('');
    setGender('Nam');
    setLaborLevel('N/A');
    setPhysStatus('N/A');
    setPathology('Không');
    setAthlete(false);
    setHeight('');
    setWeight('');
    setActiveGoal('Duy trì');
    setGoalWeight('');
    setGoalSpeed('');
    showToast('Đã đặt lại dữ liệu cục bộ.');
  };

  const overrideCount =
    Object.keys(workspace.ingredientOverrides).length +
    Object.keys(workspace.dishOverrides).length;
  const customCount = workspace.customIngredients.length + workspace.customDishes.length;

  const nutrientEntries = useMemo(() => {
    if (!matchedNeeds) return [];
    return Object.keys(matchedNeeds)
      .filter((key) => key !== 'target')
      .map((key) => {
        const rawVal = String(matchedNeeds[key] ?? '');
        let diff = 0;
        if (activeGoal !== 'Duy trì' && goalDiffs.eDiff !== 0) {
          if (key === 'Năng lượng') diff = goalDiffs.eDiff;
          else if (key === 'Chất đạm') diff = goalDiffs.proteinDiff;
          else if (key === 'Chất béo' || key === 'Chất béo (Fat)') diff = goalDiffs.fatDiff;
          else if (key === 'Chất bột đường') diff = goalDiffs.carbDiff;
        }
        const adjusted = diff !== 0 ? adjustNutrientRange(rawVal, diff) : null;
        return { key, rawVal: formatNutrientValue(rawVal), adjusted };
      });
  }, [matchedNeeds, activeGoal, goalDiffs]);

  return (
    <div className="container">
      {/* Local User Data File Bar */}
      <div className="user-data-bar">
        <div className="user-data-info">
          <strong>Dữ liệu cá nhân lưu cục bộ (không gửi lên máy chủ)</strong>
          <span>
            {customCount} mục tự tạo · {overrideCount} chỉnh sửa cá nhân · {workspace.meals.length}{' '}
            bữa ăn · {workspace.dayMenus.length} thực đơn ngày · {workspace.weekMenus.length} thực
            đơn tuần
          </span>
        </div>
        <div className="user-data-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              exportToFile();
              showToast('Đã tải xuống tệp sao lưu dữ liệu (.json)!');
            }}
          >
            Lưu ra tệp (.json)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => importInputRef.current?.click()}
          >
            Mở tệp dữ liệu
          </button>
          <button type="button" className="btn btn-danger" onClick={handleReset}>
            Đặt lại
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>
      </div>

      <div className="profile-layout">
        {/* Left Panel: Profile Input Form */}
        <div className="profile-card">
          <h2 className="section-title">1. Thông tin cá nhân</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="full-name">
                Họ và tên
              </label>
              <input
                type="text"
                id="full-name"
                className="form-control"
                placeholder="Nhập họ và tên..."
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="dob">
                  Ngày sinh
                </label>
                <input
                  type="date"
                  id="dob"
                  className="form-control"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="gender">
                  Giới tính
                </label>
                <select
                  id="gender"
                  className="form-control"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  required
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Tuổi</label>
                <div className="read-only-field">
                  {ageInfo ? `${ageInfo.years} năm ${ageInfo.months} tháng` : '-- năm -- tháng'}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Nhóm tuổi</label>
                <div className="read-only-field">{ageGroup}</div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="labor-level">
                  Mức độ lao động
                </label>
                <select
                  id="labor-level"
                  className="form-control"
                  value={effectiveLabor}
                  disabled={fieldRules.disableLabor}
                  onChange={(e) => setLaborLevel(e.target.value)}
                >
                  <option value="N/A">N/A</option>
                  <option value="Nhẹ">Nhẹ</option>
                  <option value="Trung bình">Trung bình</option>
                  <option value="Nặng">Nặng</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="physiological-status">
                  Tình trạng sinh lý
                </label>
                <select
                  id="physiological-status"
                  className="form-control"
                  value={effectivePhys}
                  disabled={fieldRules.disablePhys}
                  onChange={(e) => setPhysStatus(e.target.value)}
                >
                  <option value="N/A">N/A</option>
                  <option value="Không có thai">Không có thai</option>
                  <option value="Phụ nữ có thai 3 tháng đầu">Phụ nữ có thai 3 tháng đầu</option>
                  <option value="Phụ nữ có thai 3 tháng giữa">Phụ nữ có thai 3 tháng giữa</option>
                  <option value="Phụ nữ có thai 3 tháng cuối">Phụ nữ có thai 3 tháng cuối</option>
                  <option value="Bà mẹ đang cho con bú">Bà mẹ đang cho con bú</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="pathology">
                  Bệnh lý
                </label>
                <select
                  id="pathology"
                  className="form-control"
                  value={pathology}
                  onChange={(e) => setPathology(e.target.value)}
                >
                  <option value="Không">Không</option>
                  <option value="Đái tháo đường">Đái tháo đường</option>
                  <option value="Tăng huyết áp">Tăng huyết áp</option>
                  <option value="Gút">Gút</option>
                  <option value="Bệnh thận mạn">Bệnh thận mạn</option>
                  <option value="Bệnh tim mạch">Bệnh tim mạch</option>
                </select>
              </div>
              <div
                className="form-group"
                style={{ display: 'flex', alignItems: 'center', paddingTop: 25 }}
              >
                <label className="checkbox-container">
                  <input
                    type="checkbox"
                    checked={athlete}
                    onChange={(e) => setAthlete(e.target.checked)}
                  />
                  <span className="checkmark" />
                  Vận động viên &amp; Người tập thể hình
                </label>
              </div>
            </div>

            <h2 className="section-title" style={{ marginTop: 36 }}>
              2. Thể trạng hiện tại
            </h2>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="measure-date">
                  Ngày đo
                </label>
                <input
                  type="date"
                  id="measure-date"
                  className="form-control"
                  value={measureDate}
                  onChange={(e) => setMeasureDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="height">
                  Chiều cao (cm)
                </label>
                <input
                  type="number"
                  id="height"
                  className="form-control"
                  min={50}
                  max={250}
                  placeholder="170"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="weight">
                  Cân nặng (kg)
                </label>
                <input
                  type="number"
                  id="weight"
                  className="form-control"
                  step="0.1"
                  min={1}
                  max={300}
                  placeholder="60.5"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  required
                />
              </div>
            </div>

            {hideBmi ? (
              <div className="bmi-hidden-warning">
                Không hiển thị BMI cho vận động viên, người tập thể hình, phụ nữ có thai/cho con bú
                hoặc người có bệnh lý đặc biệt.
              </div>
            ) : (
              <div className="bmi-container">
                <div className="bmi-box">
                  <span className="bmi-label">Chỉ số BMI</span>
                  <span className="bmi-number">{bmi ? bmi.value : '--'}</span>
                </div>
                <div className="bmi-box">
                  <span className="bmi-label">Đánh giá thể trạng</span>
                  <span className="bmi-eval">{bmi ? bmi.evaluation : '--'}</span>
                </div>
              </div>
            )}

            <h2 className="section-title" style={{ marginTop: 36 }}>
              3. Mục tiêu
            </h2>
            <div className="form-group">
              <label className="form-label">Chọn mục tiêu</label>
              <div className="goal-buttons">
                {GOAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`goal-btn${activeGoal === opt.value ? ' active' : ''}`}
                    onClick={() => handleGoalChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {activeGoal !== 'Duy trì' && (
              <div className="goal-inputs">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="goal-weight">
                      {activeGoal === 'Tăng cân' ? 'Số kg cần tăng (kg)' : 'Số kg cần giảm (kg)'}
                    </label>
                    <input
                      type="number"
                      id="goal-weight"
                      className="form-control"
                      step="0.1"
                      min="0.1"
                      placeholder="5.0"
                      value={goalWeight}
                      onChange={(e) => setGoalWeight(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="goal-speed">
                      Tốc độ (kg / tuần)
                    </label>
                    <input
                      type="number"
                      id="goal-speed"
                      className="form-control"
                      step="0.05"
                      min="0.05"
                      max="2.0"
                      placeholder="0.5"
                      value={goalSpeed}
                      onChange={(e) => setGoalSpeed(e.target.value)}
                    />
                  </div>
                </div>
                <div className="goal-date-est">
                  Ước tính đạt mục tiêu: <span>{estimatedDate}</span>
                </div>
              </div>
            )}

            <div style={{ marginTop: 30 }}>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: 14 }}
              >
                LƯU HỒ SƠ &amp; CẬP NHẬT DINH DƯỠNG
              </button>
            </div>
          </form>
        </div>

        {/* Right Panel: Nutritional Needs Table */}
        <div className="needs-card">
          <h2 className="section-title">Bảng nhu cầu dinh dưỡng hàng ngày</h2>
          <div className="needs-meta-info">
            Nhu cầu dựa trên:{' '}
            {ageGroup === '--' ? (
              <span className="highlight">--</span>
            ) : matchedNeeds ? (
              <span className="highlight">
                {ageGroup} | {gender} | Lao động: {effectiveLabor} | Sinh lý: {effectivePhys}
              </span>
            ) : (
              <span className="highlight" style={{ color: '#ff3b30' }}>
                Không tìm thấy đối tượng khớp trong database!
              </span>
            )}
          </div>
          <div className="table-container">
            <table className="needs-table">
              <thead>
                <tr>
                  <th>Chất dinh dưỡng</th>
                  <th>Nhu cầu khuyến nghị</th>
                </tr>
              </thead>
              <tbody>
                {nutrientEntries.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="empty-state">
                      Vui lòng hoàn thành hồ sơ cá nhân để xem nhu cầu dinh dưỡng.
                    </td>
                  </tr>
                ) : (
                  nutrientEntries.map((item) => (
                    <tr key={item.key}>
                      <td>
                        <strong>{item.key}</strong>
                      </td>
                      <td>
                        {item.adjusted ? (
                          <>
                            <s>{item.adjusted.original}</s>
                            <span className="new-goal-val">{item.adjusted.adjusted}</span>
                          </>
                        ) : (
                          item.rawVal
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
