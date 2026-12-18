import { formatMoney } from '../constants/currencies';

/** Monto entero sin centavos para StatTile, GoalCard y tarjetas de resumen. */
export function formatMoneyWhole(amount: number, currencyCode?: string): string {
  const rounded = Math.round(amount || 0);
  const abs = Math.abs(rounded);
  const formattedAbs = formatMoney(abs, currencyCode, false).replace(/\.00$/, '');
  return rounded < 0 ? `−${formattedAbs}` : formattedAbs;
}

/** Prefija "+" o "−" tipográfico según el signo del valor. */
export function signed(amount: number, formattedAbs: string): string {
  if (formattedAbs.startsWith('•')) return formattedAbs;
  const clean = formattedAbs.replace(/^[+\-−]/, '');
  if (amount < 0) return `−${clean}`;
  if (amount > 0) return `+${clean}`;
  return clean;
}

/** Quita aclaraciones entre paréntesis: "Streaming (Netflix, Spotify)" → "Streaming". */
export function shortName(name?: string | null): string {
  if (!name) return '';
  const cleaned = name.replace(/\s*\([^)]*\)/g, '').trim();
  return cleaned || name.trim();
}

/** Pluraliza correctamente con texto especial para 0 cuando aplica. */
export function pluralCount(
  count: number,
  singular: string,
  pluralWord: string,
  zeroText?: string
): string {
  if (count === 0 && zeroText) return zeroText;
  return `${count} ${count === 1 ? singular : pluralWord}`;
}
