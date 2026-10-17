/** Общие константы переработки.
 *
 *  Источник: Stardew Valley Wiki, Keg и Preserves Jar, версия 1.6.x.
 *  За сутки машины обрабатывают 1600 минут: 1200 днём и 400 ночью.
 *  processingMinutes / MINUTES_PER_DAY — средняя длительность работы.
 *  Точное время готовности зависит от часа загрузки и доступности машины ночью.
 */

export const MINUTES_PER_DAY = 1600 as const;

/** Базовая формула цены банки для консервирования: 2 × baseSellPrice + 50.
 *  Применима к большинству фруктов и овощей. */
export function preservesJarPrice(baseSellPrice: number): number {
  return 2 * baseSellPrice + 50;
}

/** Цена бочкового вина: 3 × baseSellPrice. Только для фруктов. */
export function wineKegPrice(baseSellPrice: number): number {
  return 3 * baseSellPrice;
}

/** Цена бочкового сока: 2.25 × baseSellPrice. Только для овощей. */
export function juiceKegPrice(baseSellPrice: number): number {
  return Math.floor(2.25 * baseSellPrice);
}

/** Множитель «Ремесленник» для готовых ремесленных товаров (банки/бочки). */
export const ARTISAN_MULTIPLIER = 1.4;

/** Множитель «Земледелец» для обычной продажи урожая, кроме явных исключений. */
export const TILLER_MULTIPLIER = 1.1;

/** Стандартное время в банке для консервирования. */
export const PRESERVES_JAR_MINUTES = 4000;

/** Стандартное время бочки для вина. */
export const KEG_WINE_MINUTES = 10000;

/** Стандартное время бочки для сока. */
export const KEG_JUICE_MINUTES = 6000;

/** Светлый эль из хмеля. */
export const KEG_ALE_MINUTES = 2250;

/** Пиво из пшеницы. */
export const KEG_BEER_MINUTES = 1750;
