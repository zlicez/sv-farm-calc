# 🤖 Handoff for Claude Code

> Цель файла — дать любому новому Claude-сессии полную картину проекта
> за 2 минуты чтения. Если меняешь архитектуру или принципы — обнови этот
> файл, чтобы он не превратился в стейл.

---

## 1. Что это за проект

**Stardew Farm Calc** — веб-приложение для расчёта прибыльности культур
в **Stardew Valley 1.6.x**. Помогает игроку:

- понять, **что сажать в текущем сезоне**;
- посчитать **закупку семян под бюджет**;
- сравнить **сырая продажа vs банка vs бочка** с учётом времени переработки;
- открыть **справочник** всех 40+ культур.

Это MVP, не SaaS. Локальный инструмент без бэкенда. Все данные — статические
TS-таблицы в `src/data/`.

---

## 2. Стек

- **Vite 6** + **React 18** + **TypeScript strict**
- **Tailwind v4** (CSS-first config через `@tailwindcss/vite`,
  токены в `src/styles/global.css → @theme`)
- **lucide-react** — иконки
- Без роутера. Навигация на 5 страниц через `window.location.hash` + state.
- Без бэкенда, без локального стора (пока). Расчёты синхронные.

Версия Node — 18+. `npm install && npm run dev` поднимает на :5173.

---

## 3. Структура проекта

```
src/
├── app/App.tsx                  # entry, hash-based router (5 страниц)
├── main.tsx
├── styles/global.css            # ⭐ ВСЯ дизайн-система (токены + базовые стили)
│
├── types/
│   ├── crop.ts                  # Crop, Season, ProcessingType, PreservesJarRule, KegRule
│   └── calculator.ts            # ProfitInputs/Breakdown, ProcessingComparison, SeedBudget*
│
├── data/
│   ├── crops.ts                 # ⭐ 40+ культур SV 1.6 (sellPrice, growth, regrow, processing)
│   ├── processing.ts            # формулы: 2x+50, 3x, 2.25x; времена 4000/10000/6000/1750 мин
│   └── seasons.ts               # метаданные сезонов
│
├── lib/
│   ├── formulas/                # ⭐ ЧИСТЫЕ функции, без UI-зависимостей
│   │   ├── harvests.ts          # сборы, дни роста, активный период
│   │   ├── cropProfit.ts        # calcProfit(input) → ProfitBreakdown
│   │   ├── processingProfit.ts  # compareProcessing → 3 канала с metrics
│   │   └── seedBudget.ts        # calcSeedBudget → лучший вариант
│   └── utils/format.ts          # gold(), goldPerDay(), pct(), dayLabel()
│
├── components/
│   ├── ui/                      # дизайн-система (см. DESIGN_SYSTEM.md)
│   │   ├── Card, Button, Stat, Pill/Badge, Alert, EmptyState, Section
│   │   ├── Tabs, Toggle, Input (TextField/NumberField), Select
│   ├── layout/AppShell.tsx      # sidebar (desktop) + бургер-меню (mobile)
│   ├── crop-cards/CropCard.tsx
│   └── tables/CropTable.tsx     # справочник + sortable + EmptyState
│
└── pages/
    ├── Dashboard.tsx            # hero-рекомендация + tabs (день/сезон/маржа)
    ├── CropCalculatorPage.tsx   # 12 метрик в 3 группах: Урожай / Финансы / Время
    ├── ProcessingPage.tsx       # таблица всех культур × 3 канала
    ├── SeedBudgetPage.tsx       # форма + advanced в <details>
    └── EncyclopediaPage.tsx     # CropTable
```

---

## 4. Главное правило архитектуры

**`data` → `lib/formulas` → `components` / `pages`**

- `data/` — это «правда». Цены и тайминги меняются только здесь.
- `lib/formulas/` — чистые pure-функции. Не используют React, не знают про UI.
  Тестируются изолированно. Если меняешь расчёт — меняй здесь.
- `components/` и `pages/` — рендерят результат, **не считают сами**.

> ❌ Не пиши математику внутри JSX. Если в `pages/*.tsx` появилось что-то
> сложнее, чем `formula(inputs)` — это сигнал вынести в `lib/formulas`.

---

## 5. Главные формулы (TL;DR)

```
unitPrice         = sellPriceBase × {Tiller +10% если raw и не forage}
                                  × {Artisan +40% для банок/бочек}
revenuePerHarvest = fruitsPerHarvest × (1 + extraYieldChance) × unitPrice
revenueTotal      = revenuePerHarvest × harvests × plants
seedCostTotal     = seedPrice × plants
netProfit         = revenueTotal − seedCostTotal
profitPerDay      = netProfit / totalGrowthDays

harvests          = regrow ? 1 + ⌊(activeDays − growthDays) / regrow⌋ : 1
totalGrowthDays   = regrow ? growthDays + (harvests−1) × regrow : growthDays

preservesJarPrice = 2 × sellPriceBase + 50    (банка)
wineKegPrice      = 3 × sellPriceBase         (вино — для фруктов)
juiceKegPrice     = ⌊2.25 × sellPriceBase⌋    (сок — для овощей)
                                              (Pale Ale/Beer — fixed 200/300g)

processingDays    = processingMinutes / 1440
profitPerDayPerMachine = pricePerUnit / max(1, processingDays)
```

Tiller применяется к `vegetable | fruit | flower | grain` (всем культурам, кроме forage). См. `src/lib/formulas/cropProfit.ts → tillerApplies()`.

Картофель: `extraYieldChance: 0.2`. Черника / клюква / кофе: `fruitsPerHarvest = 3 / 2 / 4`.

---

## 6. Дизайн-система

Полный документ — [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md).

**Кратко:**
- 6 цветовых шкал × 10 ступеней (`cream / soil / leaf / sun / berry / sky`).
- Семантические алиасы (`success / warning / danger / info`) + сезонные пары.
- Типографика — **только** через `.t-display`, `.t-h1..3`, `.t-body`,
  `.t-caption`, `.t-label`. **Не пиши** `text-2xl font-extrabold` россыпью.
- Все компоненты UI поддерживают `tone`, `size`, `state` через пропсы.
- Кнопки/Toggle/Tabs — `focus-visible` обязательно.
- Никаких хардкод-цветов в JSX. Используй CSS-переменные (`var(--color-leaf-500)`)
  или Tailwind-утилиты (`bg-leaf-500`).

---

## 7. Что НЕ менять без причины

- Формулы в `lib/formulas/` — они проверены против Excel-эталона.
- Структуру `Crop` в `types/crop.ts` — на ней завязаны все 40+ записей.
- Tailwind v4 setup — переход на v3 сломает `@theme` блок.

## Что МЕНЯТЬ безопасно

- Данные в `src/data/crops.ts` — обновлять при патчах SV 1.6.x.
- Тексты UI в `pages/*.tsx` — все строки в JSX (i18n не используется).
- Стили компонентов — только через токены.

---

## 8. Команды

```bash
npm install            # одноразово
npm run dev            # http://localhost:5173
npm run typecheck      # tsc --noEmit
npm run build          # production → dist/
npm run preview        # просмотр build'а
```

`build` сейчас ≈ 230 KB JS / 28 KB CSS (gzip 67/7 KB). Если разрослось
сильно — посмотри, не залетела ли тяжёлая lib.

---

## 9. Текущие точки расширения (известные TODO)

Эти штуки **намеренно** не сделаны в MVP, но архитектура к ним готова:

1. **Качество урожая** (Silver/Gold/Iridium) — добавить `qualityModifier`
   в `effectiveUnitPrice()` (`cropProfit.ts`).
2. **Профессия Agriculturist** (-10% к росту) — добавить в `Settings`
   + поправить `harvests.ts → activeDaysAvailable`.
3. **Удобрения** (Speed-Gro / Quality / Hyper) — отдельный пропс в `ProfitInputs`.
4. **Лимит банок/бочек** — модуль `lib/formulas/machineThroughput.ts` поверх
   текущего `processingProfit`.
5. **Сохранение пресетов пользователя** — `localStorage` обёртка вокруг
   `useState` в страницах. Уже state-driven.
6. **Экспорт CSV/Excel** — кнопка в Encyclopedia + `lib/utils/csv.ts`.
7. **Лучший план на сезон** — отдельная страница, перебор `plantDay 1..28`.
8. **Tooltip-компонент** — пока в `hint`/`title`.
9. **Skeleton-loaders** — стиль `.farm-skeleton` готов, но синхронные расчёты не требуют.
10. **Тёмная тема** — `prefers-color-scheme: dark` + альт-палитра.
11. **Mobile card-mode для таблиц** — сейчас горизонтальный скролл.
12. **Compare-mode** — две карточки рядом с дельтами.
13. **i18n** — все строки в JSX, нужен `t()` и словари.

---

## 10. История важных решений

- **Streamlit-вариант (Python) был удалён** до MVP. Текущая реализация —
  React/TS. Если кто-то снова соберётся в Python — это будет v3, не v2.
- **Версия игры**: первоначальный бриф упоминал «1.16.5» — это опечатка,
  такой версии не существует. Используем актуальную **1.6.x**. Зафиксировано
  в `README.md` и `DATA_SOURCES.md`.
- **Дизайн-аудит проведён**: см. `DESIGN_SYSTEM.md` § 8 «Итог аудита».
- **Tiller (+10%) применяется ко всем культурам** (vegetable/fruit/flower/grain),
  не только овощам — это исправлено после баг-репорта пользователя.

---

## 11. Что важно для следующей итерации

Перед тем как браться за крупный feature:

1. Прочитай [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md). Используй существующие
   компоненты, не плоди новые ad-hoc.
2. Если фича касается расчётов — начни с `lib/formulas/`. Напиши функцию,
   убедись, что она чистая, **потом** дёргай из UI.
3. Если фича касается данных — подумай, не пора ли вынести каталог в JSON
   или подключить API. Сейчас это `crops.ts`, но 100+ записей — повод задуматься.
4. Перед коммитом: `npm run typecheck && npm run build`. CI пока нет.
5. Не используй ассеты Stardew Valley (спрайты, шрифты, ассеты UI) — они
   защищены копирайтом. Все визуальные элементы — собственный CSS + emoji.

---

## 12. Контакт / контекст

- Репозиторий: github.com/zlicez/SV-Calc (или как назван на момент чтения).
- Проект — личный/учебный. SLA нет, но код в `main` должен билдиться.
- Источник данных по культурам: Stardew Valley Wiki (см. `DATA_SOURCES.md`).
