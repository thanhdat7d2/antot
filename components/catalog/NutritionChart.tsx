'use client';

import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface NutritionChartProps {
  energy: number;
  protein: number;
  fat: number;
  carb: number;
}

export default function NutritionChart({ energy, protein, fat, carb }: NutritionChartProps) {
  const data = {
    labels: ['Năng lượng (kcal)', 'Chất đạm (g)', 'Chất béo (g)', 'Chất bột đường (g)'],
    datasets: [
      {
        label: 'Giá trị dinh dưỡng',
        data: [energy, protein, fat, carb],
        backgroundColor: ['#1d1d1f', '#86868b', '#a1a1a6', '#e5e5e7'],
        borderColor: '#1d1d1f',
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: '#f5f5f7' },
      },
      x: {
        grid: { display: false },
      },
    },
  };

  return (
    <div className="chart-container">
      <Bar data={data} options={options} />
    </div>
  );
}
