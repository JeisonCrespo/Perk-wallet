import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { localDateKey } from '../utils/dates';
import {
  autoDetectCategoryId,
  parseBankAlertsOrCsv,
  type ParsedBankMovement,
} from './bankAutoImportService';

type TextExtractorNative = {
  isSupported?: boolean;
  extractTextFromImage: (uri: string) => Promise<string[]>;
};

let cachedExtractor: TextExtractorNative | null | undefined;

function getNativeTextExtractor(): TextExtractorNative | null {
  if (cachedExtractor !== undefined) return cachedExtractor;
  // En Expo Go el módulo nativo de ML Kit no está compilado.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    cachedExtractor = null;
    return null;
  }
  try {
    const mod = requireOptionalNativeModule<TextExtractorNative>('ExpoTextExtractor');
    if (!mod || mod.isSupported === false || typeof mod.extractTextFromImage !== 'function') {
      cachedExtractor = null;
      return null;
    }
    cachedExtractor = mod;
    return mod;
  } catch {
    cachedExtractor = null;
    return null;
  }
}

/**
 * Indica si el OCR nativo en el dispositivo está disponible.
 * Devuelve false en Expo Go o cuando falta el módulo nativo.
 */
export function isScreenshotImportAvailable(): boolean {
  return getNativeTextExtractor() !== null;
}

/**
 * Lee el texto de una imagen completamente dentro del teléfono (ML Kit / Vision).
 */
export async function readScreenshot(uri: string): Promise<string> {
  const mod = getNativeTextExtractor();
  if (!mod) {
    throw new Error('La lectura de capturas solo está disponible en el APK instalado.');
  }
  const processedUri = uri.startsWith('content://') ? uri : uri.replace(/^file:\/\//, '');
  const blocks = await mod.extractTextFromImage(processedUri);
  if (!Array.isArray(blocks)) return '';
  return blocks
    .flatMap((block) => String(block || '').split(/\r?\n/))
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, enero: 1, ene: 1, january: 1,
  feb: 2, febrero: 2, february: 2,
  mar: 3, marzo: 3, march: 3,
  apr: 4, abril: 4, abr: 4, april: 4,
  may: 5, mayo: 5,
  jun: 6, junio: 6, june: 6,
  jul: 7, julio: 7, july: 7,
  aug: 8, agosto: 8, ago: 8, august: 8,
  sep: 9, sept: 9, septiembre: 9, september: 9,
  oct: 10, octubre: 10, october: 10,
  nov: 11, noviembre: 11, november: 11,
  dec: 12, dic: 12, diciembre: 12, december: 12,
};

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function inferYearForMonthDay(month: number, day: number): number {
  const now = new Date();
  const y = now.getFullYear();
  const candidate = new Date(y, month - 1, day);
  // Si la fecha parece quedar > 30 días en el futuro (ej. captura de dic vista en ene), usar año anterior
  if (candidate.getTime() - now.getTime() > 30 * 86_400_000) {
    return y - 1;
  }
  return y;
}

function parseDateHeading(rawLine: string): string | null {
  const line = rawLine.trim().replace(/[•·|]+$/g, '').trim();
  if (!line || line.length > 40) return null;

  if (/^(hoy|today)(\s*,.*)?$/i.test(line)) {
    return localDateKey();
  }
  if (/^(ayer|yesterday)(\s*,.*)?$/i.test(line)) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return localDateKey(d);
  }

  // YYYY-MM-DD
  const ymd = line.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const m = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (m >= 1 && m <= 12 && day >= 1 && day <= 31) {
      return formatYmd(Number(ymd[1]), m, day);
    }
  }

  // MM/DD/YYYY o M/D/YYYY o M/D
  const slash = line.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (slash) {
    const first = Number(slash[1]);
    const second = Number(slash[2]);
    let month = first;
    let day = second;
    if (first > 12 && second <= 12) {
      day = first;
      month = second;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const yr = slash[3]
        ? slash[3].length === 2
          ? 2000 + Number(slash[3])
          : Number(slash[3])
        : inferYearForMonthDay(month, day);
      return formatYmd(yr, month, day);
    }
  }

  // "Dec 22", "Dec 22, 2026", "December 22"
  const eng = line.match(/^([A-Za-zÁÉÍÓÚáéíóú]+)\s+(\d{1,2})(?:[,\s]+(\d{4}))?$/);
  if (eng) {
    const m = MONTH_MAP[eng[1].toLowerCase()];
    const day = Number(eng[2]);
    if (m && day >= 1 && day <= 31) {
      const yr = eng[3] ? Number(eng[3]) : inferYearForMonthDay(m, day);
      return formatYmd(yr, m, day);
    }
  }

  // "22 dic", "22 de dic", "22 dic 2026"
  const esp = line.match(/^(\d{1,2})\s+(?:de\s+)?([A-Za-zÁÉÍÓÚáéíóú]+)(?:\s+(?:de\s+)?(\d{4}))?$/i);
  if (esp) {
    const day = Number(esp[1]);
    const m = MONTH_MAP[esp[2].toLowerCase()];
    if (m && day >= 1 && day <= 31) {
      const yr = esp[3] ? Number(esp[3]) : inferYearForMonthDay(m, day);
      return formatYmd(yr, m, day);
    }
  }

  return null;
}

const BALANCE_OR_TOTAL_RE =
  /\b(available\s*balance|current\s*balance|pending\s*balance|ending\s*balance|posted\s*balance|total\s*balance|account\s*balance|available\s*credit|credit\s*limit|saldo\s*disponible|saldo\s*actual|saldo\s*total|cr[eé]dito\s*disponible|subtotal)\b|^balance$|^total$/i;

const INCOME_WORD_RE =
  /\b(deposit|dep[oó]sito|payroll|n[oó]mina|zelle\s+from|received|recibiste|abono|refund|reembolso|credit|cr[eé]dito|direct\s*dep|cashback|interest\s*paid)\b/i;

const STATUS_NOISE_RE =
  /\b(pending|pendiente|processing|procesando|completed|completado|posted|authorized|autorizado)\b/gi;

function extractAmountFromLine(line: string): {
  rawMatch: string;
  amount: number;
  sign: '+' | '-' | null;
} | null {
  // Ignorar horas (12:34), fechas con / o - cuando no tienen $, o máscaras de tarjeta (•••• 1234)
  if (/(?:^|\s)[•*·]{2,}\s*\d{4}(?:\s|$)/.test(line) && !/[$€£]/.test(line)) {
    return null;
  }

  // Con símbolo de moneda ($, €, £, etc.)
  const curMatch = line.match(
    /([+\-−])?\s*(?:US)?[$€£]\s*([+\-−])?\s*(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/
  );
  if (curMatch) {
    const rawSign = curMatch[1] || curMatch[2] || null;
    const sign: '+' | '-' | null =
      rawSign === '+' ? '+' : rawSign === '-' || rawSign === '−' ? '-' : null;
    const amt = parseNumericToken(curMatch[3]);
    if (amt > 0) {
      return { rawMatch: curMatch[0], amount: amt, sign };
    }
  }

  // Sin símbolo de moneda: exigir exactamente 2 decimales (ej. "-12.34", "+1,200.00", "12,34")
  const noCurMatch = line.match(
    /(?:^|\s)([+\-−])?\s*(\d{1,3}(?:[.,]\d{3})*[.,]\d{2}|\d+[.,]\d{2})(?:\s|$)/
  );
  if (noCurMatch) {
    const sign: '+' | '-' | null =
      noCurMatch[1] === '+' ? '+' : noCurMatch[1] === '-' || noCurMatch[1] === '−' ? '-' : null;
    const amt = parseNumericToken(noCurMatch[2]);
    if (amt > 0) {
      return { rawMatch: noCurMatch[0], amount: amt, sign };
    }
  }

  return null;
}

function parseNumericToken(token: string): number {
  const clean = token.trim();
  const lastDot = clean.lastIndexOf('.');
  const lastComma = clean.lastIndexOf(',');
  let normalized = clean;
  if (lastDot > -1 && lastComma > -1) {
    const dec = lastComma > lastDot ? ',' : '.';
    const grp = dec === ',' ? '.' : ',';
    normalized = clean.split(grp).join('').replace(dec, '.');
  } else if (lastComma > -1) {
    const tail = clean.length - lastComma - 1;
    normalized = tail <= 2 ? clean.replace(',', '.') : clean.replace(/,/g, '');
  } else if (lastDot > -1) {
    const tail = clean.length - lastDot - 1;
    normalized = tail <= 2 ? clean : clean.replace(/\./g, '');
  }
  const n = parseFloat(normalized);
  return Number.isFinite(n) && n > 0 ? Number(n.toFixed(2)) : 0;
}

function cleanDescription(text: string): string {
  return text
    .replace(STATUS_NOISE_RE, '')
    .replace(/\b\d{1,2}:\d{2}\s*(?:a\.?\s*m\.?|p\.?\s*m\.?|am|pm)?\b/gi, '')
    .replace(/^[\s\-–—•·|:]+|[\s\-–—•·|:]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isUsefulDescriptionLine(line: string): boolean {
  const cleaned = cleanDescription(line);
  if (cleaned.length < 2) return false;
  if (BALANCE_OR_TOTAL_RE.test(cleaned)) return false;
  if (parseDateHeading(cleaned)) return false;
  if (/^\d{1,2}:\d{2}/.test(cleaned)) return false;
  if (/^[•*·\d\s\-/]+$/.test(cleaned)) return false;
  return /[A-Za-zÁÉÍÓÚáéíóúÑñ]{2,}/.test(cleaned);
}

function detectBankHintFromText(text: string): string | undefined {
  const maskMatch = text.match(/(?:ending in|ending|cuenta|card|tarjeta|••••|\*{2,})\s*(\d{4})\b/i);
  if (maskMatch) return maskMatch[1];
  if (/wells\s*fargo/i.test(text)) return 'wells';
  if (/chase/i.test(text)) return 'chase';
  if (/truist/i.test(text)) return 'truist';
  if (/bank\s*of\s*america|bofa/i.test(text)) return 'bank of america';
  if (/capital\s*one/i.test(text)) return 'capital one';
  if (/paypal/i.test(text)) return 'paypal';
  if (/uber/i.test(text)) return 'uber';
  return undefined;
}

function looksLikeAlertOrCsvText(text: string): boolean {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hasCsvRow = lines.some(
    (l) => l.includes(',') && /\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2}/.test(l)
  );
  if (hasCsvRow) return true;
  return /\b(purchase of|transaction with|transaction at|you made a|you sent|you received|alert|pagaste|compra de|recibiste|ending in|card ending)\b/i.test(
    text
  );
}

/**
 * Extrae movimientos desde el texto de una captura de pantalla bancaria o notificación.
 */
export function parseScreenshotMovements(text: string): ParsedBankMovement[] {
  const trimmed = (text || '').trim();
  if (!trimmed) return [];

  // 1. Si es alerta/SMS o CSV, intentar primero con el parser de alertas/CSV
  const filteredAlertLines = trimmed
    .split(/\r?\n/)
    .filter((l) => !BALANCE_OR_TOTAL_RE.test(l.trim()))
    .join('\n');

  if (looksLikeAlertOrCsvText(trimmed)) {
    const alertResults = parseBankAlertsOrCsv(filteredAlertLines);
    if (alertResults.length > 0) return alertResults;
  }

  // 2. Parser para listas de movimientos de apps bancarias
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const bankHint = detectBankHintFromText(trimmed);
  let activeDate = localDateKey();
  let sectionDirection: 'expense' | 'income' | null = null;
  let pendingDesc: string | null = null;
  let skipNextAmountForBalance = false;
  const results: ParsedBankMovement[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Encabezados de sección gastos / ingresos
    if (/^(gastos|debits|withdrawals|cargos|egresos)$/i.test(line)) {
      sectionDirection = 'expense';
      pendingDesc = null;
      skipNextAmountForBalance = false;
      continue;
    }
    if (/^(ingresos|credits|deposits|abonos|dep[oó]sitos)$/i.test(line)) {
      sectionDirection = 'income';
      pendingDesc = null;
      skipNextAmountForBalance = false;
      continue;
    }

    // Saldos y totales a ignorar
    if (BALANCE_OR_TOTAL_RE.test(line)) {
      if (!extractAmountFromLine(line)) {
        skipNextAmountForBalance = true;
      }
      pendingDesc = null;
      continue;
    }

    // Encabezados de fecha ("Hoy", "Ayer", "Dec 22", "22 dic", "12/22/2026")
    const parsedDate = parseDateHeading(line);
    if (parsedDate) {
      activeDate = parsedDate;
      pendingDesc = null;
      skipNextAmountForBalance = false;
      continue;
    }

    const amtInfo = extractAmountFromLine(line);
    if (amtInfo) {
      if (skipNextAmountForBalance) {
        skipNextAmountForBalance = false;
        pendingDesc = null;
        continue;
      }

      const inlineDesc = cleanDescription(line.replace(amtInfo.rawMatch, ''));
      const hasInlineDesc = isUsefulDescriptionLine(inlineDesc);
      const description = hasInlineDesc
        ? inlineDesc
        : pendingDesc || 'Movimiento bancario';

      const combinedContext = `${description} ${line}`;
      let type: 'expense' | 'income';
      if (amtInfo.sign === '-') {
        type = 'expense';
      } else if (amtInfo.sign === '+' || INCOME_WORD_RE.test(combinedContext)) {
        type = 'income';
      } else if (sectionDirection) {
        type = sectionDirection;
      } else {
        type = 'expense';
      }

      const cleanTitle = description.slice(0, 60);
      results.push({
        description: cleanTitle,
        merchantName: cleanTitle,
        amount: amtInfo.amount,
        type,
        date: activeDate,
        categoryId: autoDetectCategoryId(combinedContext, type),
        detectedBankHint: bankHint,
      });

      pendingDesc = null;
      continue;
    }

    skipNextAmountForBalance = false;
    if (isUsefulDescriptionLine(line)) {
      pendingDesc = cleanDescription(line);
    }
  }

  if (results.length > 0) return results;

  // 3. Último fallback con parseBankAlertsOrCsv si no se detectó como lista
  return parseBankAlertsOrCsv(filteredAlertLines);
}
