# Ăn Tốt — Scientific Vietnamese Nutrition Planner

A full-stack **Next.js (App Router) + React + TypeScript** web application for scientific nutrition planning, personal BMI & daily nutritional requirement tracking, Vietnamese food/ingredient cataloging, and probabilistic daily/weekly/monthly meal generation.

---

## Preview

### Catalog & Visual Category Picker
![Catalog Overview](public/demo/catalog.png)
![Catalog Category Grid](public/demo/catalog2.png)

### Probabilistic Menu Planner (Daily / Weekly / Monthly)
![Menu Planner](public/demo/menu.png)

### Personal Health Profile & Recommended Daily Needs
![Profile & Nutritional Needs](public/demo/profile.png)

---

## Key Features

- **Food, Ingredient & Meal Catalog (`/catalog`)**
  - Searchable, split-screen catalog of Vietnamese ingredients and prepared dishes with an anchored visual category dropdown (`public/category_img/`).
  - Per-nutrient horizontal progress bars comparing each nutrient against the user's personalized daily requirement (or average Vietnamese adult RDA when no profile is configured).
  - **Familiar Ingredients (`★ Quen thuộc`)**: Each profile maintains its own familiar ingredient/dish set used to personalize menu generation.
  - **Missing-Nutrition Flagging**: Highlights items with zeroed nutrition fields (`Thiếu dinh dưỡng`) for easy research and completion.
  - **Edit Mode & Developer/User Separation**:
    - In **Developer Mode** (`npm run dev`), edits and clipboard-pasted images (`Ctrl+V`) update the official JSON datasets directly.
    - In **User Mode** (production), official datasets are read-only; all user additions and edits are stored locally in the user's personal profile workspace.
- **Probabilistic Menu Planner (`/menu`)**
  - Generates **Daily (1 day)**, **Weekly (7 days)**, and **Monthly (30 days)** meal plans using only the profile's familiar ingredients.
  - Optimizes portion sizes to match daily caloric and macronutrient targets while preventing ingredient repetition within the same day or across adjacent days.
  - Regenerate on demand and save favorite plans locally.
- **Personal Health Profile & Local File Persistence (`/profile`)**
  - Automatic age-group classification (`0–5 tháng` to `≥75 tuổi`), labor-level & physiological-status rules, live BMI evaluation, and weight goal planning with timeframe-based calorie/macro adjustments.
  - **Zero server-side user storage**: Export (`Lưu ra tệp .json`) and import (`Mở tệp dữ liệu`) the entire personal workspace (profile, familiar items, custom entries, and saved menus) as a local JSON file.

---

## Data Source

Nutritional composition data for Vietnamese ingredients, dishes, and recommended daily intake tables were collected from the **National Institute of Nutrition (Viện Dinh Dưỡng Quốc Gia)**:

- [Giá trị dinh dưỡng thực phẩm — Viện Dinh Dưỡng Quốc Gia](https://viendinhduong.vn/vi/cong-cu-va-tien-ich/gia-tri-dinh-duong-thuc-pham)

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Server Components & Route Handlers)
- **UI Library:** React 19 + TypeScript 5
- **Styling:** Custom CSS design system (Slate & Botanical Emerald theme, Inter typography via `next/font`)
- **Persistence:** Official JSON datasets (`data/`) + client-side `localStorage` & `.json` file export/import for user data

---

## Project Structure

```text
antot/
├── app/                      # Next.js App Router pages, layout & API routes
│   ├── api/                  # REST API route handlers (base data, dev_db, upload)
│   ├── catalog/              # Food, ingredient & meal catalog page
│   ├── menu/                 # Daily, weekly & monthly menu planner page
│   ├── profile/              # Personal profile, needs & local file backup page
│   ├── globals.css           # Global theme tokens & responsive styles
│   ├── layout.tsx            # Root layout (Navbar, UserDataProvider, ToastProvider)
│   └── page.tsx              # Redirects to /catalog
├── components/               # Modular React components
│   ├── catalog/              # CatalogClient, CategoryPickerDropdown & CRUD modals
│   ├── layout/               # Single-lane Navbar & TopBarContext
│   ├── menu/                 # MenuPlannerClient (day/week/month views)
│   ├── profile/              # ProfileClient & daily needs table
│   ├── providers/            # UserDataProvider (client-side workspace state)
│   └── ui/                   # Reusable Modal & ToastProvider
├── data/                     # Base Vietnamese nutrition datasets
│   ├── dish.json             # Prepared Vietnamese dishes dataset
│   ├── ingredient.json       # Raw ingredients dataset
│   └── needs.json            # Recommended daily nutritional needs by demographic
├── lib/                      # Shared domain logic, types & helpers
│   ├── api.ts                # Typed frontend API client
│   ├── demoProfile.ts        # Default anonymized demo profile & timeframe helpers
│   ├── menuGenerator.ts      # Probabilistic anti-repeat menu generation & optimizer
│   ├── nutrition.ts          # BMI, age-group, goal & macro calculation engine
│   ├── storage.ts            # Server-side JSON storage & dev-mode guard
│   ├── types.ts              # Shared TypeScript interfaces
│   └── userStore.ts          # Client-side localStorage & JSON file export/import
├── public/                   # Static assets
│   ├── category_img/         # Category thumbnails
│   ├── demo/                 # README preview screenshots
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

## License

This project is licensed under the [MIT License](LICENSE).
