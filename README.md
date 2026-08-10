# Ăn Tốt — Scientific Vietnamese Nutrition Planner

A full-stack **Next.js (App Router) + React + TypeScript** web application for scientific nutrition planning, personal BMI & daily nutritional requirement tracking, food/ingredient cataloging, and daily/weekly meal evaluation based on Vietnamese Food Composition datasets.

---

## Key Features

- **Personal Health Profile & Nutritional Requirements (`/profile`)**
  - Automatic age & age-group classification (from infants `0–5 tháng` to seniors `≥75 tuổi`).
  - Rule-based field enablement for physical labor level and physiological status (pregnancy/lactation).
  - Live BMI calculation & classification (automatically hidden for athletes, pregnant/lactating women, or special medical conditions).
  - Weight management goals (**Maintain**, **Gain**, **Lose**) with target date estimation and automatic macro/calorie range adjustments.
- **Food, Ingredient & Meal Catalog (`/catalog`)**
  - Searchable, category-filterable split-screen catalog covering Vietnamese ingredients and prepared dishes.
  - Per-nutrient horizontal progress bars comparing each nutrient's amount against the user's personalized daily requirement (or the average Vietnamese adult RDA when no profile is configured).
  - Custom Ingredient, Custom Dish (auto-computed from ingredient weights), and Custom Meal builders.
  - Category Manager (add, rename, delete with cascading updates) and image upload support.
- **Daily & Weekly Menu Planner (`/menu`)**
  - Compose daily menus from saved meals and assemble 7-day weekly meal plans.
  - Real-time nutritional assessment against the user's personalized profile targets with color-coded macro progress bars and macronutrient energy ratio recommendations (Protein 12–20%, Fat 20–30%, Carb 50–65%).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Route Handlers)
- **UI Library:** React 19 + TypeScript 5
- **Data Visualization:** Chart.js + `react-chartjs-2`
- **Styling:** Custom CSS design system (clean minimal pure-white aesthetic, Inter typography via `next/font`)
- **Persistence:** Structured JSON datasets & local file-based REST API routes (`app/api/*`)

---

## Project Structure

```text
antot/
├── app/                      # Next.js App Router pages, layout & API routes
│   ├── api/                  # REST API route handlers (profile, catalog, menus, upload)
│   ├── catalog/              # Food, ingredient & meal catalog page
│   ├── menu/                 # Daily & weekly menu planner page
│   ├── profile/              # Personal profile & recommended needs page
│   ├── globals.css           # Global theme tokens & responsive styles
│   ├── layout.tsx            # Root layout (Navbar, ToastProvider, Inter font)
│   └── page.tsx              # Home dashboard
├── components/               # Modular React components
│   ├── catalog/              # Catalog view, NutritionChart & CRUD modals
│   ├── layout/               # Navigation bar
│   ├── menu/                 # Menu planner & macro evaluation UI
│   ├── profile/              # Profile form & daily needs table
│   └── ui/                   # Reusable Modal & ToastProvider
├── data/                     # Base Vietnamese nutrition datasets & user data store
│   ├── dish.json             # Prepared Vietnamese dishes dataset
│   ├── ingredient.json       # Raw ingredients dataset
│   ├── needs.json            # Recommended daily nutritional needs by demographic
│   └── user_data/            # User profiles, custom items, meals & menus
├── lib/                      # Shared domain logic, types & API helpers
│   ├── api.ts                # Typed frontend API client
│   ├── nutrition.ts          # Pure BMI, age-group, goal & macro calculation engine
│   ├── storage.ts            # Server-side JSON storage utilities
│   └── types.ts              # Shared TypeScript interfaces
├── public/                   # Static assets
│   ├── dish_img/             # Dish photography
│   └── ingredient_img/       # Ingredient imagery
├── CONTRIBUTING.md
├── LICENSE
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm** 10+

### Installation & Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/antot.git
cd antot

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command             | Description                                   |
| :------------------ | :-------------------------------------------- |
| `npm run dev`       | Start Next.js development server              |
| `npm run build`     | Create an optimized production build          |
| `npm run start`     | Start the production server                   |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint`      | Run ESLint across the codebase                |

---

## API Overview

All backend endpoints are implemented as Next.js Route Handlers under `app/api/`:

- `GET / POST /api/profile` — Read and save user health profile & goals
- `GET /api/needs` — Recommended daily nutritional needs dataset
- `GET /api/ingredients`, `GET / POST /api/custom_ingredients` — Base & custom ingredients
- `GET /api/dishes`, `GET / POST /api/custom_dishes` — Base & custom dishes
- `GET / POST /api/meals` — Custom meals
- `GET / POST /api/day_menus`, `GET / POST /api/week_menus` — Daily & weekly meal plans
- `GET / POST /api/categories` — Category management with cascading rename/delete
- `POST /api/upload`, `POST /api/update_item` — Image upload and item metadata updates

---

## License

This project is licensed under the [MIT License](LICENSE).
