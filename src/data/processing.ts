/** Общие константы переработки.
 *
 *  Источник: Stardew Valley Wiki (раздел Artisan Goods), версия 1.6.
 *  В игре время отсчитывается в "in-game минутах", где 1 день = 1440 минут.
 *  Машины переработки продолжают работать ночью, поэтому реальное время в днях
 *  можно получать как processingMinutes / 1440.
 */

export const MINUTES_PER_DAY = 1440 as const;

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

/** Множитель «Земледелец» для овощей (но не цветов/фруктов в обычной продаже). */
export const TILLER_MULTIPLIER = 1.1;

/** Стандартное время в банке для консервирования. */
export const PRESERVES_JAR_MINUTES = 4000;

/** Стандартное время бочки для вина. */
export const KEG_WINE_MINUTES = 10000;

/** Стандартное время бочки для сока. */
export const KEG_JUICE_MINUTES = 6000;

/** Стандартное время бочки для эля/пива (хмель/пшеница). */
export const KEG_ALE_MINUTES = 1750;
