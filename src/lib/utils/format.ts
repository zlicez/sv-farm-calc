/** Форматирование чисел для UI: золото, проценты, дни, единицы. */

export function gold(n: number, fractionDigits = 0): string {
  if (!Number.isFinite(n)) return "—";
  const rounded = Number(n.toFixed(fractionDigits));
  return `${rounded.toLocaleString("ru-RU")}g`;
}

export function goldPerDay(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}g/день`;
}

export function pct(n: number, fractionDigits = 0): string {
  if (!Number.isFinite(n)) return "∞";
  return `${n.toFixed(fractionDigits)}%`;
}

export function days(n: number): string {
  return `${n.toFixed(0)} д.`;
}
export function plotCount(value: number): string {
  const ending =
    value % 100 >= 11 && value % 100 <= 14
      ? "грядок"
      : value % 10 === 1
        ? "грядка"
        : value % 10 >= 2 && value % 10 <= 4
          ? "грядки"
          : "грядок";
  return `${value.toLocaleString("ru-RU")} ${ending}`;
}

export function dayLabel(day: number | null, seasonLength = 28): string {
  if (day === null) return "—";
  if (day <= seasonLength) return `день ${day}`;
  // Если выходит за пределы сезона — показываем (S+x).
  const overflow = day - seasonLength;
  return `день ${day} (+${overflow} за сезон)`;
}
