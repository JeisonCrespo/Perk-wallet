/**
 * Perk Wallet — reglas de la capa de juego. Funciones puras, sin React ni base de datos.
 *
 * Principios (no cambiar sin hablarlo):
 * - Los puntos premian CONSTANCIA, nunca montos de dinero: alguien que gana poco sube igual de rápido.
 * - Los puntos nunca se pierden. No hay castigos.
 * - Las recompensas son solo visuales (colores, marcos, títulos, temas). Ninguna función de la app se bloquea.
 * - Se empieza en nivel 1 con 0 XP. Los primeros niveles son rápidos: nivel 2 en 1–2 días, nivel 3 la primera semana.
 */

import { localDateKey } from '../utils/dates';

/* ───────────── Puntos por acción ───────────── */

export type XpKind =
  | 'welcome' // primera vez que se abre la app con la capa de juego
  | 'daily_checkin' // abrir la app (Resumen) una vez al día = "revisar tu día"
  | 'register' // registrar un movimiento a mano (no importados)
  | 'pay_on_time' // confirmar un recurrente en su fecha o antes
  | 'goal_contribution' // abonar a una meta
  | 'create_goal'
  | 'create_budget'
  | 'backup' // respaldo hecho
  | 'installment_done' // terminar de pagar una cuota/plan
  | 'goal_completed' // una meta llegó al 100 %
  | 'privacy_used' // usar el modo privado
  | 'credit_shield' // todas las tarjetas bajo 10 % de uso
  | 'mission'; // bonificación por completar una misión del día

export const XP_RULES: Record<XpKind, { xp: number; label: string; dailyCap?: number }> = {
  welcome: { xp: 0, label: 'Bienvenida' }, // ya no se usa: se empieza en 0 XP
  daily_checkin: { xp: 20, label: 'Revisar tu día', dailyCap: 1 },
  register: { xp: 10, label: 'Registrar un movimiento', dailyCap: 5 },
  pay_on_time: { xp: 15, label: 'Pagar algo a tiempo' },
  goal_contribution: { xp: 15, label: 'Abonar a una meta', dailyCap: 3 },
  create_goal: { xp: 25, label: 'Crear una meta' },
  create_budget: { xp: 20, label: 'Crear un presupuesto' },
  backup: { xp: 10, label: 'Hacer un respaldo', dailyCap: 1 },
  installment_done: { xp: 150, label: 'Terminar de pagar una cuota' },
  goal_completed: { xp: 200, label: 'Completar una meta' },
  privacy_used: { xp: 5, label: 'Usar el modo privado', dailyCap: 1 },
  credit_shield: { xp: 100, label: 'Tarjetas bajo 10 %' },
  mission: { xp: 0, label: 'Misión del día' }, // el XP lo define cada misión
};

/** Lo que se muestra en "Cómo ganas XP" (Perks). */
export const XP_HELP: { xp: number; text: string }[] = [
  { xp: XP_RULES.register.xp, text: 'registrar un movimiento' },
  { xp: XP_RULES.daily_checkin.xp, text: 'revisar tu día' },
  { xp: XP_RULES.pay_on_time.xp, text: 'pagar algo a tiempo' },
  { xp: XP_RULES.goal_contribution.xp, text: 'abonar a una meta' },
];

/* ───────────── Niveles ───────────── */

/** XP total necesario para LLEGAR al nivel n (n ≥ 1). 1→0, 2→100, 3→300, 4→600, 5→1000, 8→2800, 10→4500. */
export function xpToReach(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return 50 * (n - 1) * n;
}

export type LevelInfo = {
  level: number;
  totalXp: number;
  /** XP ganado dentro del nivel actual. */
  xpInLevel: number;
  /** XP que pide el nivel actual completo (de nivel a nivel+1). */
  levelSpan: number;
  /** XP que falta para el siguiente nivel. */
  xpToNext: number;
  /** 0..1 */
  progress: number;
  title: string;
};

export function levelFromXp(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp || 0));
  let level = 1;
  while (xpToReach(level + 1) <= xp && level < 99) level++;
  const start = xpToReach(level);
  const end = xpToReach(level + 1);
  const span = end - start;
  return {
    level,
    totalXp: xp,
    xpInLevel: xp - start,
    levelSpan: span,
    xpToNext: end - xp,
    progress: span > 0 ? (xp - start) / span : 1,
    title: titleForLevel(level),
  };
}

/* ───────────── Recompensas por nivel (solo visuales) ───────────── */

export type AccentId = 'mint' | 'blue' | 'gold' | 'coral' | 'violet';
export type SkinId = 'clasico' | 'neon' | 'arcade';
export type FrameId = 'none' | 'blue' | 'gold' | 'neon';

export type RewardKind = 'accent' | 'frame' | 'title' | 'skin' | 'cards';

export type LevelReward = {
  level: number;
  kind: RewardKind;
  name: string;
  description: string;
  /** Lo que se activa al tocar "Usar". */
  value?: AccentId | SkinId | FrameId | string;
};

export const LEVEL_REWARDS: LevelReward[] = [
  { level: 2, kind: 'accent', name: 'Color de acento', description: 'Elige entre 5 colores' },
  { level: 3, kind: 'frame', name: 'Marco de foto', description: 'Un borde para tu avatar', value: 'blue' },
  { level: 4, kind: 'title', name: 'Título "Ahorrador"', description: 'Se muestra bajo tu nombre', value: 'Ahorrador' },
  { level: 5, kind: 'skin', name: 'Tema Neón', description: 'El estilo gamer completo', value: 'neon' },
  { level: 6, kind: 'cards', name: 'Diseños de tarjeta', description: 'Para tus cuentas en Bancos' },
  { level: 8, kind: 'title', name: 'Título "Estratega" y marco dorado', description: 'Se muestran en tu perfil', value: 'Estratega' },
  { level: 10, kind: 'skin', name: 'Tema Arcade', description: 'Otro estilo completo', value: 'arcade' },
  { level: 12, kind: 'title', name: 'Título "Maestro" y marco neón', description: 'Para los más constantes', value: 'Maestro' },
];

export function titleForLevel(level: number): string {
  if (level >= 12) return 'Maestro';
  if (level >= 8) return 'Estratega';
  if (level >= 4) return 'Ahorrador';
  return 'Novato';
}

/** Títulos que el usuario puede elegir (los de niveles ya alcanzados). */
export function unlockedTitles(level: number): string[] {
  return ['Novato', ...(level >= 4 ? ['Ahorrador'] : []), ...(level >= 8 ? ['Estratega'] : []), ...(level >= 12 ? ['Maestro'] : [])];
}

export function isAccentUnlocked(accent: AccentId, level: number): boolean {
  return accent === 'mint' || level >= 2;
}
export function isSkinUnlocked(skin: SkinId, level: number): boolean {
  return skin === 'clasico' || (skin === 'neon' && level >= 5) || (skin === 'arcade' && level >= 10);
}
export function isFrameUnlocked(frame: FrameId, level: number): boolean {
  return frame === 'none' || (frame === 'blue' && level >= 3) || (frame === 'gold' && level >= 8) || (frame === 'neon' && level >= 12);
}
export function areCardSkinsUnlocked(level: number): boolean {
  return level >= 6;
}

/** Próxima recompensa que se desbloquea (para "Próximo desbloqueo" en Resumen). */
export function nextReward(level: number): LevelReward | null {
  return LEVEL_REWARDS.find((r) => r.level > level) ?? null;
}

/** Recompensas que se desbloquean al pasar de `from` a `to` (para el cierre de mes / subir de nivel). */
export function rewardsBetween(fromLevel: number, toLevel: number): LevelReward[] {
  return LEVEL_REWARDS.filter((r) => r.level > fromLevel && r.level <= toLevel);
}

/** Estima cuántos días faltan con un ritmo normal de uso (~85 XP/día). */
export function daysToNext(xpToNext: number, xpPerDay = 85): number {
  return Math.max(1, Math.ceil(xpToNext / xpPerDay));
}

/* ───────────── Insignias (fáciles, se ganan usando la app) ───────────── */

export type BadgeId =
  | 'first_tx'
  | 'first_week'
  | 'first_goal'
  | 'first_backup'
  | 'first_budget'
  | 'privacy'
  | 'first_on_time'
  | 'constant'
  | 'ant_hunter'
  | 'goal_done'
  | 'installment_done'
  | 'credit_shield';

export type Badge = {
  id: BadgeId;
  name: string;
  description: string;
  /** Nombre del ícono de lucide-react-native (las pantallas lo mapean). */
  icon: 'Plus' | 'Flame' | 'Target' | 'Cloud' | 'PieChart' | 'EyeOff' | 'Clock' | 'Trophy' | 'Coffee' | 'Gift' | 'Check' | 'Shield';
  tone: 'primary' | 'warning' | 'info' | 'danger' | 'violet' | 'pink';
  /** Progreso: valor actual / meta. */
  goal: number;
};

export const BADGES: Badge[] = [
  { id: 'first_tx', name: 'Primer gasto', description: 'Registra tu primer movimiento', icon: 'Plus', tone: 'primary', goal: 1 },
  { id: 'first_week', name: 'Primera semana', description: 'Usa la app 7 días', icon: 'Flame', tone: 'warning', goal: 7 },
  { id: 'first_goal', name: 'Primera meta', description: 'Crea una meta de ahorro', icon: 'Target', tone: 'warning', goal: 1 },
  { id: 'first_backup', name: 'Primer respaldo', description: 'Haz una copia de tus datos', icon: 'Cloud', tone: 'info', goal: 1 },
  { id: 'first_budget', name: 'Primer presupuesto', description: 'Crea un límite mensual', icon: 'PieChart', tone: 'info', goal: 1 },
  { id: 'privacy', name: 'Modo privado', description: 'Oculta tus montos una vez', icon: 'EyeOff', tone: 'violet', goal: 1 },
  { id: 'first_on_time', name: 'Pago puntual', description: 'Confirma un pago a tiempo', icon: 'Clock', tone: 'primary', goal: 1 },
  { id: 'constant', name: 'Constante', description: 'Registra 50 movimientos', icon: 'Trophy', tone: 'warning', goal: 50 },
  { id: 'ant_hunter', name: 'Cazahormigas', description: '5 días sin gastos hormiga', icon: 'Coffee', tone: 'warning', goal: 5 },
  { id: 'goal_done', name: 'Meta cumplida', description: 'Completa una meta', icon: 'Gift', tone: 'pink', goal: 1 },
  { id: 'installment_done', name: 'Cuota terminada', description: 'Termina de pagar una cuota', icon: 'Check', tone: 'danger', goal: 1 },
  { id: 'credit_shield', name: 'Escudo de crédito', description: 'Todas tus tarjetas bajo 10 %', icon: 'Shield', tone: 'info', goal: 1 },
];

export type XpEvent = { kind: XpKind; ref: string; xp: number; day: string };

/** Progreso de cada insignia a partir del historial de puntos. */
export function badgeProgress(events: XpEvent[]): Record<BadgeId, number> {
  const count = (k: XpKind) => events.filter((e) => e.kind === k).length;
  const activeDays = new Set(events.filter((e) => e.kind === 'daily_checkin' || e.kind === 'register').map((e) => e.day)).size;
  const noAntDays = events.filter((e) => e.kind === 'mission' && e.ref.endsWith(':no_ant')).length;
  return {
    first_tx: count('register'),
    first_week: activeDays,
    first_goal: count('create_goal'),
    first_backup: count('backup'),
    first_budget: count('create_budget'),
    privacy: count('privacy_used'),
    first_on_time: count('pay_on_time'),
    constant: count('register'),
    ant_hunter: noAntDays,
    goal_done: count('goal_completed'),
    installment_done: count('installment_done'),
    credit_shield: count('credit_shield'),
  };
}

export function earnedBadges(events: XpEvent[]): Badge[] {
  const p = badgeProgress(events);
  return BADGES.filter((b) => p[b.id] >= b.goal);
}

/* ───────────── Racha ───────────── */

/** Días seguidos (terminando hoy o ayer) con al menos un registro o revisión. */
export function currentStreak(events: XpEvent[], today: string): number {
  const days = new Set(events.filter((e) => e.kind === 'register' || e.kind === 'daily_checkin').map((e) => e.day));
  let streak = 0;
  let d = today;
  if (!days.has(d)) d = addDays(today, -1);
  while (days.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}

/* ───────────── Misiones del día ───────────── */

export type MissionId = 'log_today' | 'confirm_due' | 'add_to_goal' | 'backup_today' | 'no_ant';

export type MissionDef = { id: MissionId; title: string; xp: number };

export const MISSIONS: Record<MissionId, MissionDef> = {
  log_today: { id: 'log_today', title: 'Registra tus gastos de hoy', xp: 20 },
  confirm_due: { id: 'confirm_due', title: 'Confirma tus pagos de hoy', xp: 15 },
  add_to_goal: { id: 'add_to_goal', title: 'Abona a una de tus metas', xp: 15 },
  backup_today: { id: 'backup_today', title: 'Haz un respaldo de tus datos', xp: 10 },
  no_ant: { id: 'no_ant', title: 'Cero gastos hormiga hoy', xp: 30 },
};

/** Datos del día que necesitan las misiones (los calcula GameContext desde FinanceContext). */
export type DayStats = {
  txToday: number; // movimientos registrados con fecha de hoy
  antToday: number; // gastos hormiga con fecha de hoy
  dueToday: number; // recurrentes que vencen hoy o están atrasados
  confirmedToday: number; // pagos confirmados hoy (eventos pay_on_time de hoy)
  goalsCount: number;
  goalContributionsToday: number;
  daysSinceBackup: number | null; // null = nunca
};

/** Las 3 misiones de hoy: siempre útiles, nunca imposibles. */
export function pickMissions(s: DayStats): MissionDef[] {
  const second: MissionId =
    s.dueToday > 0 ? 'confirm_due' : s.goalsCount > 0 ? 'add_to_goal' : 'backup_today';
  return [MISSIONS.log_today, MISSIONS[second], MISSIONS.no_ant];
}

export type MissionState = 'done' | 'open' | 'in_progress';

/**
 * Estado de una misión hoy. "no_ant" queda "in_progress" todo el día y se premia
 * al día siguiente si el día terminó sin gastos hormiga (lo hace GameContext).
 */
export function missionState(id: MissionId, s: DayStats): MissionState {
  switch (id) {
    case 'log_today':
      return s.txToday > 0 ? 'done' : 'open';
    case 'confirm_due':
      return s.dueToday === 0 && s.confirmedToday > 0 ? 'done' : 'open';
    case 'add_to_goal':
      return s.goalContributionsToday > 0 ? 'done' : 'open';
    case 'backup_today':
      return s.daysSinceBackup === 0 ? 'done' : 'open';
    case 'no_ant':
      return s.antToday > 0 ? 'open' : 'in_progress';
  }
}

/* ───────────── Fechas ───────────── */

export function todayKey(d = new Date()): string {
  return localDateKey(d);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return todayKey(dt);
}

/** Horas que faltan para que terminen las misiones de hoy. */
export function hoursLeftToday(now = new Date()): number {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 3_600_000));
}
