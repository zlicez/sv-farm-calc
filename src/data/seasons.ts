import type { Season } from "@/types/crop";

export interface SeasonMeta {
  id: Season;
  ru: string;
  en: string;
  emoji: string;
  /** CSS-переменная палитры для UI. */
  colorVar: string;
  hint: string;
}

export const SEASONS: SeasonMeta[] = [
  {
    id: "spring",
    ru: "Весна",
    en: "Spring",
    emoji: "🌱",
    colorVar: "var(--color-spring)",
    hint: "Клубника продаётся 13 весны. Для ранней посадки подготовь семена заранее.",
  },
  {
    id: "summer",
    ru: "Лето",
    en: "Summer",
    emoji: "☀️",
    colorVar: "var(--color-summer)",
    hint: "Карамбола для вина, черника для частых сборов. Кукуруза переживёт смену сезона.",
  },
  {
    id: "fall",
    ru: "Осень",
    en: "Fall",
    emoji: "🍂",
    colorVar: "var(--color-fall)",
    hint: "Клюква даёт повторные сборы. Сладкую самоцветинку без ускорения сажай до 4 осени.",
  },
  {
    id: "winter",
    ru: "Зима",
    en: "Winter",
    emoji: "❄️",
    colorVar: "var(--color-winter)",
    hint: "Снегодыня растёт на улице. Для остальных культур используй теплицу.",
  },
  {
    id: "any",
    ru: "Теплица",
    en: "Any",
    emoji: "🏝️",
    colorVar: "var(--color-all)",
    hint: "В теплице сезон не ограничивает рост. Выбери срок расчёта в днях.",
  },
];

export const DEFAULT_SEASON_LENGTH = 28;

export function seasonMeta(id: Season): SeasonMeta {
  return SEASONS.find((s) => s.id === id) ?? SEASONS[0];
}
