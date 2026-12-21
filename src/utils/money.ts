/**
 * Formato de dinero por país, sin depender de Intl (que varía entre teléfonos).
 *
 *   formatMoney(4218.36, 'USD')     → "$4,218.36"
 *   formatMoney(4218.36, 'EUR')     → "4.218,36 €"
 *   formatMoney(17548320, 'COP')    → "$17.548.320"
 *   formatMoney(-15.49, 'EUR')      → "−15,49 €"
 *   formatMoneyCompact(12480000, 'COP') → "$12,5 M"
 *   splitMoney(4218.36, 'EUR')      → { main: "4.218", fraction: ",36 €" }   (para HeroAmount)
 *
 * Reglas:
 * - El signo negativo es siempre "−" (U+2212), delante de todo.
 * - Las monedas sin centavos (COP, CLP, JPY, KRW, PYG) nunca muestran decimales.
 * - Con `withCode: true` se agrega el código al final ("$17.548.320 COP") para listas
 *   donde se mezclan monedas que comparten el símbolo "$".
 */

type Spec = {
  symbol: string;
  /** El símbolo va antes ("$4") o después ("4 €") del número. */
  position: 'before' | 'after';
  /** Espacio entre símbolo y número. */
  space: boolean;
  group: string;
  decimal: string;
  decimals: 0 | 2;
  /** Agrupación india 1,23,456 */
  lakh?: boolean;
};

const DOT_COMMA = { group: '.', decimal: ',' } as const;
const COMMA_DOT = { group: ',', decimal: '.' } as const;

export const MONEY_SPECS: Record<string, Spec> = {
  USD: { symbol: '$', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  EUR: { symbol: '€', position: 'after', space: true, ...DOT_COMMA, decimals: 2 },
  COP: { symbol: '$', position: 'before', space: false, ...DOT_COMMA, decimals: 0 },
  MXN: { symbol: '$', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  VES: { symbol: 'Bs.', position: 'before', space: true, ...DOT_COMMA, decimals: 2 },
  ARS: { symbol: '$', position: 'before', space: false, ...DOT_COMMA, decimals: 2 },
  CLP: { symbol: '$', position: 'before', space: false, ...DOT_COMMA, decimals: 0 },
  PEN: { symbol: 'S/', position: 'before', space: true, ...COMMA_DOT, decimals: 2 },
  BRL: { symbol: 'R$', position: 'before', space: true, ...DOT_COMMA, decimals: 2 },
  DOP: { symbol: 'RD$', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  CRC: { symbol: '₡', position: 'before', space: false, group: ' ', decimal: ',', decimals: 2 },
  GTQ: { symbol: 'Q', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  HNL: { symbol: 'L', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  NIO: { symbol: 'C$', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  BOB: { symbol: 'Bs', position: 'before', space: true, ...DOT_COMMA, decimals: 2 },
  UYU: { symbol: '$', position: 'before', space: false, ...DOT_COMMA, decimals: 2 },
  PYG: { symbol: '₲', position: 'before', space: false, ...DOT_COMMA, decimals: 0 },
  CAD: { symbol: '$', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  GBP: { symbol: '£', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  CHF: { symbol: 'CHF', position: 'before', space: true, group: '’', decimal: '.', decimals: 2 },
  JPY: { symbol: '¥', position: 'before', space: false, ...COMMA_DOT, decimals: 0 },
  CNY: { symbol: '¥', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  AUD: { symbol: '$', position: 'before', space: false, ...COMMA_DOT, decimals: 2 },
  INR: { symbol: '₹', position: 'before', space: false, ...COMMA_DOT, decimals: 2, lakh: true },
  KRW: { symbol: '₩', position: 'before', space: false, ...COMMA_DOT, decimals: 0 },
};

export function getMoneySpec(code?: string): Spec {
  return MONEY_SPECS[(code || 'USD').toUpperCase()] ?? MONEY_SPECS.USD;
}

/** Cuántos decimales usa la moneda (0 o 2). */
export function currencyDecimals(code?: string): 0 | 2 {
  return getMoneySpec(code).decimals;
}

function groupDigits(intDigits: string, sep: string, lakh?: boolean): string {
  if (intDigits.length <= 3) return intDigits;
  if (lakh) {
    const last3 = intDigits.slice(-3);
    const rest = intDigits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, sep);
    return `${rest}${sep}${last3}`;
  }
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

function wrapSymbol(number: string, spec: Spec, code: string, withCode?: boolean): string {
  const sp = spec.space ? ' ' : '';
  const body = spec.position === 'before' ? `${spec.symbol}${sp}${number}` : `${number}${sp}${spec.symbol}`;
  return withCode && spec.position === 'before' && !body.includes(code) ? `${body} ${code}` : body;
}

export type MoneyOptions = {
  /** Se acepta por compatibilidad: las monedas con centavos siempre muestran 2 decimales. */
  forceDecimals?: boolean;
  /** Sin decimales (recuadros, metas). */
  whole?: boolean;
  /** Agrega el código ISO para distinguir "$" de distintos países. */
  withCode?: boolean;
  /** Antepone "+" a los positivos. */
  showPlus?: boolean;
};

/** Partes del monto ya formateadas, útil para pintar los centavos en otro color. */
export function splitMoney(
  amount: number,
  code?: string,
  opts: MoneyOptions = {}
): { sign: string; main: string; fraction: string; full: string } {
  // Nota: `main` ya incluye el signo; `sign` viene aparte solo como dato.
  const c = (code || 'USD').toUpperCase();
  const spec = getMoneySpec(c);
  const value = Number.isFinite(amount) ? amount : 0;
  const decimals = opts.whole ? 0 : spec.decimals;
  const abs = Math.abs(value);
  const fixed = abs.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const grouped = groupDigits(intPart, spec.group, spec.lakh);
  const sign = value < 0 && Number(fixed) !== 0 ? '−' : opts.showPlus && value > 0 ? '+' : '';
  const sp = spec.space ? ' ' : '';
  const frac = decPart ? `${spec.decimal}${decPart}` : '';

  let main: string;
  let fraction: string;
  if (spec.position === 'before') {
    main = `${sign}${spec.symbol}${sp}${grouped}`;
    fraction = frac;
  } else {
    main = `${sign}${grouped}`;
    fraction = `${frac}${sp}${spec.symbol}`;
  }
  if (opts.withCode && spec.position === 'before') fraction = `${fraction} ${c}`;
  return { sign, main, fraction, full: `${main}${fraction}` };
}

/** Monto completo como se escribe en el país de la moneda. */
export function formatMoney(amount: number, code?: string, opts: MoneyOptions | boolean = {}): string {
  // Compatibilidad con la firma vieja formatMoney(monto, moneda, forceTwoDecimals)
  const o: MoneyOptions = typeof opts === 'boolean' ? { forceDecimals: opts } : opts;
  return splitMoney(amount, code, o).full;
}

/** Monto entero sin decimales ("$10,000", "2.950 €"). */
export function formatMoneyWhole(amount: number, code?: string, opts: Omit<MoneyOptions, 'whole'> = {}): string {
  return formatMoney(amount, code, { ...opts, whole: true });
}

/**
 * Monto corto para recuadros pequeños: "$12,5 M", "$450 mil", "1,2 mil M €".
 * Por debajo de 100 000 devuelve el entero normal.
 */
export function formatMoneyCompact(amount: number, code?: string): string {
  const c = (code || 'USD').toUpperCase();
  const spec = getMoneySpec(c);
  const abs = Math.abs(amount || 0);
  if (abs < 100_000) return formatMoneyWhole(amount, c);
  let value: number;
  let unit: string;
  if (abs >= 1e9) {
    value = abs / 1e9;
    unit = 'mil M';
  } else if (abs >= 1e6) {
    value = abs / 1e6;
    unit = 'M';
  } else {
    value = abs / 1e3;
    unit = 'mil';
  }
  const rounded = value >= 100 ? Math.round(value).toString() : (Math.round(value * 10) / 10).toString();
  const num = `${rounded.replace('.', spec.decimal)} ${unit}`;
  const sign = amount < 0 ? '−' : '';
  return sign + wrapSymbol(num, spec, c);
}

/**
 * Devuelve el monto entero si cabe en `maxChars`; si no, la versión corta.
 * Úsalo en StatTile: value={formatMoneyFit(x, cur)} y hint={formatMoneyWhole(x, cur)} cuando sean distintos.
 */
export function formatMoneyFit(amount: number, code?: string, maxChars = 10): string {
  const whole = formatMoneyWhole(amount, code);
  return whole.length <= maxChars ? whole : formatMoneyCompact(amount, code);
}

/** Convierte lo que escribe el usuario ("1.234,56" o "1,234.56") en número, según la moneda. */
export function parseMoneyInput(text: string, code?: string): number {
  const spec = getMoneySpec(code);
  const cleaned = (text || '').replace(/[^\d.,\-]/g, '');
  if (!cleaned) return 0;
  let normalized: string;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    // El separador que aparece al final es el decimal
    const dec = lastComma > lastDot ? ',' : '.';
    const grp = dec === ',' ? '.' : ',';
    normalized = cleaned.split(grp).join('').replace(dec, '.');
  } else if (lastComma > -1) {
    // Solo comas: decimal si hay 1–2 dígitos al final y la moneda usa coma decimal o hay una sola coma
    const tail = cleaned.length - lastComma - 1;
    const isDecimal = tail > 0 && tail <= 2 && (spec.decimal === ',' || cleaned.indexOf(',') === lastComma);
    normalized = isDecimal ? cleaned.replace(/,(?=[^,]*$)/, '.').replace(/,/g, '') : cleaned.replace(/,/g, '');
  } else if (lastDot > -1) {
    const tail = cleaned.length - lastDot - 1;
    const isDecimal = tail > 0 && tail <= 2 && (spec.decimal === '.' || cleaned.indexOf('.') === lastDot);
    normalized = isDecimal ? cleaned.replace(/\.(?=[^.]*$)/, '#').replace(/\./g, '').replace('#', '.') : cleaned.replace(/\./g, '');
  } else {
    normalized = cleaned;
  }
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}
