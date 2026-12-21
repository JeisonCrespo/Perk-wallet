/**
 * Perk Wallet — registro de puntos (XP) en SQLite.
 *
 * Se puede llamar desde cualquier parte (también desde FinanceContext) sin React:
 *   import { awardXp } from '../game/engine';
 *   await awardXp('register', tx.id);
 *
 * - Cada evento es único por (kind, ref): llamar dos veces con la misma ref no suma doble.
 * - Respeta los topes diarios de XP_RULES (ej. máximo 5 registros con puntos por día).
 * - Si la capa de juego está apagada en Ajustes, no suma nada.
 * - Nunca lanza errores: el juego jamás debe romper una acción de dinero.
 */
import { getDb } from '../db/database';
import { XP_RULES, todayKey, type XpEvent, type XpKind } from './rules';

let ready: Promise<void> | null = null;

/** Copia en memoria para usarla sin esperar (ej. dentro de exportBackupJson, que es síncrona). */
let cache: XpEvent[] = [];
export function getCachedXpEvents(): XpEvent[] {
  return cache;
}

function ensureTable(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const db = await getDb();
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS xp_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kind TEXT NOT NULL,
          ref TEXT NOT NULL,
          xp INTEGER NOT NULL,
          day TEXT NOT NULL,
          created_at TEXT NOT NULL,
          UNIQUE(kind, ref)
        );
        CREATE INDEX IF NOT EXISTS idx_xp_events_day ON xp_events(day);
      `);
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

type Listener = (e: XpEvent) => void;
const listeners = new Set<Listener>();

/** GameContext se suscribe para refrescar nivel y mostrar "+10 XP". */
export function onXp(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let enabled = true;
/** Lo controla el interruptor "Misiones y perks" de Ajustes. */
export function setGameEnabled(value: boolean): void {
  enabled = value;
}

/**
 * Suma puntos. Devuelve los XP sumados (0 si ya existía, si se pasó el tope del día o si el juego está apagado).
 * @param ref identificador único del motivo (id del movimiento, `${recurrenteId}:${fecha}`, el día…)
 * @param xpOverride solo para 'mission' (cada misión trae su XP)
 */
export async function awardXp(kind: XpKind, ref: string, xpOverride?: number): Promise<number> {
  if (!enabled) return 0;
  try {
    await ensureTable();
    const db = await getDb();
    const rule = XP_RULES[kind];
    const xp = Math.max(0, Math.round(xpOverride ?? rule.xp));
    const day = todayKey();
    if (rule.dailyCap) {
      const row = await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM xp_events WHERE kind = ? AND day = ?',
        [kind, day]
      );
      if ((row?.n ?? 0) >= rule.dailyCap) return 0;
    }
    const res = await db.runAsync(
      'INSERT OR IGNORE INTO xp_events (kind, ref, xp, day, created_at) VALUES (?, ?, ?, ?, ?)',
      [kind, String(ref), xp, day, new Date().toISOString()]
    );
    if (!res.changes) return 0;
    const event: XpEvent = { kind, ref: String(ref), xp, day };
    cache = [...cache, event];
    listeners.forEach((l) => {
      try {
        l(event);
      } catch {}
    });
    return xp;
  } catch (e) {
    console.log('awardXp omitido:', e);
    return 0;
  }
}

/** Historial completo (es pequeño: unas pocas filas por día). */
export async function loadXpEvents(): Promise<XpEvent[]> {
  try {
    await ensureTable();
    const db = await getDb();
    const rows = await db.getAllAsync<XpEvent>('SELECT kind, ref, xp, day FROM xp_events ORDER BY id ASC');
    cache = rows;
    return rows;
  } catch (e) {
    console.log('loadXpEvents omitido:', e);
    return [];
  }
}

/** Para "Borrar todos mis datos". */
export async function clearXpEvents(): Promise<void> {
  try {
    await ensureTable();
    const db = await getDb();
    await db.runAsync('DELETE FROM xp_events');
    cache = [];
  } catch {}
}

/** Para incluir el progreso en el respaldo JSON y restaurarlo. */
export async function exportXpEvents(): Promise<XpEvent[]> {
  return loadXpEvents();
}

export async function importXpEvents(events: XpEvent[]): Promise<void> {
  try {
    await ensureTable();
    const db = await getDb();
    for (const e of events) {
      await db.runAsync(
        'INSERT OR IGNORE INTO xp_events (kind, ref, xp, day, created_at) VALUES (?, ?, ?, ?, ?)',
        [e.kind, e.ref, e.xp, e.day, new Date().toISOString()]
      );
    }
    await loadXpEvents();
  } catch {}
}
