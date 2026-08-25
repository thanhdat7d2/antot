import type { Profile } from './types';

export const DEMO_PROFILE: Profile = {
  name: 'Người dùng mẫu',
  dob: '2000-01-01',
  gender: 'Nam',
  labor_level: 'Trung bình',
  physiological_condition: 'N/A',
  pathology: 'Không',
  athlete: false,
  measure_date: '2026-08-25',
  height: 170,
  weight: 58.0,
  goal: 'Tăng cân',
  goal_weight: 5.0,
  goal_start_date: '2026-09-01',
  goal_end_date: '2026-11-10',
  goal_speed: 0.5,
  activity_note: 'Hoạt động thể chất mức độ trung bình hàng ngày.',
};

export function computeGoalSpeedFromTimeframe(
  goalWeightKg: number,
  startDateISO?: string | null,
  endDateISO?: string | null
): { days: number; weeks: number; speedPerWeek: number } | null {
  if (!startDateISO || !endDateISO || !goalWeightKg || goalWeightKg <= 0) return null;
  const start = new Date(startDateISO);
  const end = new Date(endDateISO);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffMs = end.getTime() - start.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return null;
  const weeks = days / 7;
  const speedPerWeek = Number((goalWeightKg / weeks).toFixed(2));
  return { days, weeks, speedPerWeek };
}
