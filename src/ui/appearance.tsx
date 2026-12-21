/**
 * Perk Wallet — apariencia desbloqueable (color de acento, tema Neón/Arcade, marco y título).
 *
 * - AppearanceProvider guarda la elección en SQLite (tabla app_settings, clave 'appearance').
 * - useUI() (theme.ts) aplica el acento y el tema automáticamente: las pantallas NO cambian.
 * - Los temas Neón y Arcade son oscuros: al elegirlos se activa el modo oscuro.
 * - Si el usuario apaga "Misiones y perks", la app vuelve al aspecto clásico (pero no se pierde nada).
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getDb } from '../db/database';
import type { ThemeColors } from '../context/ThemeContext';
import type { AccentId, FrameId, SkinId } from '../game/rules';

export type Appearance = {
  accent: AccentId;
  skin: SkinId;
  frame: FrameId;
  /** Título elegido para mostrar bajo el nombre. null = el del nivel. */
  title: string | null;
  /** Diseño de las tarjetas de Bancos (nivel 6). */
  cardSkin: 'normal' | 'degradado' | 'metal';
  /** Interruptor "Misiones y perks" de Ajustes. */
  gameEnabled: boolean;
};

export const DEFAULT_APPEARANCE: Appearance = {
  accent: 'mint',
  skin: 'clasico',
  frame: 'none',
  title: null,
  cardSkin: 'normal',
  gameEnabled: true,
};

/* ───────────── Colores de acento ───────────── */

type AccentColors = { primary: string; onPrimary: string; primarySoft: string };

export const ACCENTS: Record<AccentId, { name: string; dark: AccentColors; light: AccentColors }> = {
  mint: {
    name: 'Menta',
    dark: { primary: '#4ADE9B', onPrimary: '#04140D', primarySoft: '#123526' },
    light: { primary: '#0C7A4E', onPrimary: '#FFFFFF', primarySoft: '#E3F3EA' },
  },
  blue: {
    name: 'Azul',
    dark: { primary: '#8AB4FF', onPrimary: '#06122A', primarySoft: '#12273D' },
    light: { primary: '#2F6FDB', onPrimary: '#FFFFFF', primarySoft: '#E3ECFB' },
  },
  gold: {
    name: 'Oro',
    dark: { primary: '#F5C35B', onPrimary: '#1F1503', primarySoft: '#2A1F0E' },
    light: { primary: '#95600F', onPrimary: '#FFFFFF', primarySoft: '#FBF0DC' },
  },
  coral: {
    name: 'Coral',
    dark: { primary: '#FF8A7A', onPrimary: '#2A0A06', primarySoft: '#3A1518' },
    light: { primary: '#C93C3C', onPrimary: '#FFFFFF', primarySoft: '#FBE7E5' },
  },
  violet: {
    name: 'Violeta',
    dark: { primary: '#A5B4FC', onPrimary: '#0E1233', primarySoft: '#1B2244' },
    light: { primary: '#4F46E5', onPrimary: '#FFFFFF', primarySoft: '#ECEEFC' },
  },
};

export const ACCENT_ORDER: AccentId[] = ['mint', 'blue', 'gold', 'coral', 'violet'];

/* ───────────── Temas completos (solo modo oscuro) ───────────── */

type SkinPalette = {
  base: Pick<
    ThemeColors,
    'background' | 'surface' | 'surfaceAlt' | 'border' | 'text' | 'textSecondary' | 'textMuted' | 'primary' | 'onPrimary' | 'danger' | 'warning' | 'info'
  >;
  extra: Partial<Record<string, string>>;
};

export const SKINS: Record<Exclude<SkinId, 'clasico'>, { name: string; palette: SkinPalette }> = {
  neon: {
    name: 'Neón',
    palette: {
      base: {
        background: '#0B0A14',
        surface: '#15132A',
        surfaceAlt: '#221F3D',
        border: '#2A2650',
        text: '#EDEBFF',
        textSecondary: '#A9A4D6',
        textMuted: '#8A85B8',
        primary: '#B6FF3B',
        onPrimary: '#121A00',
        danger: '#FF5C7A',
        warning: '#FFC83D',
        info: '#3DD9FF',
      },
      extra: {
        primarySoft: '#24361A',
        dangerSoft: '#3A1A2A',
        warningSoft: '#3A2E0A',
        infoSoft: '#0F2A3A',
        violet: '#B39DFF',
        violetSoft: '#241E48',
        pink: '#FF7AD9',
        pinkSoft: '#3A1A34',
        divider: '#221F3D',
        tabBar: '#0F0D1C',
        tabBorder: '#221F3D',
        chipActiveBg: '#EDEBFF',
        chipActiveText: '#0B0A14',
        track: '#221F3D',
        trackDeep: '#0F0D1C',
        handle: '#3A3566',
        toggleOffKnob: '#A9A4D6',
        otherMoneyBorder: '#3A2E0A',
        otherMoneyBg: '#1E1A0C',
        snackAction: '#4A7A00',
        game: '#FFC83D',
        gameSoft: '#3A2E0A',
        gameStrip: '#1E1A0C',
        gameStripBorder: '#3A2E0A',
        gameStripText: '#D9CFA0',
      },
    },
  },
  arcade: {
    name: 'Arcade',
    palette: {
      base: {
        background: '#0A0F1F',
        surface: '#121A33',
        surfaceAlt: '#1A2445',
        border: '#26335C',
        text: '#F2F4FF',
        textSecondary: '#AEB8DE',
        textMuted: '#8792BD',
        primary: '#FF9F43',
        onPrimary: '#1F0E00',
        danger: '#FF5C7A',
        warning: '#FFC83D',
        info: '#3DD9FF',
      },
      extra: {
        primarySoft: '#3A2410',
        dangerSoft: '#3A1A2A',
        warningSoft: '#3A2E0A',
        infoSoft: '#0F2A3A',
        violet: '#B39DFF',
        violetSoft: '#231F4A',
        pink: '#FF7AD9',
        pinkSoft: '#3A1A34',
        divider: '#1A2445',
        tabBar: '#0D1428',
        tabBorder: '#1A2445',
        chipActiveBg: '#F2F4FF',
        chipActiveText: '#0A0F1F',
        track: '#1A2445',
        trackDeep: '#0D1428',
        handle: '#33427A',
        toggleOffKnob: '#AEB8DE',
        otherMoneyBorder: '#3A2E0A',
        otherMoneyBg: '#1C1A12',
        snackAction: '#A85A00',
        game: '#FFC83D',
        gameSoft: '#3A2E0A',
        gameStrip: '#1C1A12',
        gameStripBorder: '#3A2E0A',
        gameStripText: '#D9CFA0',
      },
    },
  },
};

/**
 * Aplica acento y tema sobre los colores base. La usa useUI() en theme.ts.
 * Recibe y devuelve el objeto de colores completo (ThemeContext + extras).
 */
export function applyAppearance<C extends ThemeColors>(c: C, a: Appearance, isDark: boolean): C {
  if (!a.gameEnabled) return c;
  if (isDark && a.skin !== 'clasico') {
    const { base, extra } = SKINS[a.skin].palette;
    return {
      ...c,
      ...base,
      ...(extra as Record<string, string>),
      card: base.surface,
      cardBorder: base.border,
      headerBg: base.surface,
      inputBg: base.surfaceAlt,
      chipBg: base.surfaceAlt,
      primaryLight: base.surfaceAlt,
      accentLime: base.primary,
      accentLimeText: base.onPrimary,
      tileBg: base.surfaceAlt,
      tileBorder: base.border,
      success: base.primary,
    } as C;
  }
  if (a.accent === 'mint') return c;
  const acc = isDark ? ACCENTS[a.accent].dark : ACCENTS[a.accent].light;
  return {
    ...c,
    primary: acc.primary,
    onPrimary: acc.onPrimary,
    primarySoft: acc.primarySoft,
    accentLime: acc.primary,
    accentLimeText: acc.onPrimary,
    // success se queda verde: los ingresos siguen viéndose verdes con cualquier acento
  } as C;
}

/* ───────────── Provider ───────────── */

type AppearanceCtx = {
  appearance: Appearance;
  loaded: boolean;
  update: (patch: Partial<Appearance>) => Promise<void>;
  reset: () => Promise<void>;
};

const Ctx = createContext<AppearanceCtx>({
  appearance: DEFAULT_APPEARANCE,
  loaded: false,
  update: async () => {},
  reset: async () => {},
});

const KEY = 'appearance';

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [loaded, setLoaded] = useState(false);
  const current = useRef<Appearance>(DEFAULT_APPEARANCE);

  useEffect(() => {
    (async () => {
      try {
        const db = await getDb();
        const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [KEY]);
        if (row?.value) {
          const parsed: Appearance = { ...DEFAULT_APPEARANCE, ...JSON.parse(row.value) };
          current.current = parsed;
          setAppearance(parsed);
        }
      } catch {}
      setLoaded(true);
    })();
  }, []);

  const save = useCallback(async (next: Appearance) => {
    try {
      const db = await getDb();
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', [KEY, JSON.stringify(next)]);
    } catch {}
  }, []);

  const update = useCallback(
    async (patch: Partial<Appearance>) => {
      const next = { ...current.current, ...patch };
      current.current = next;
      setAppearance(next);
      await save(next);
    },
    [save]
  );

  const reset = useCallback(async () => {
    current.current = DEFAULT_APPEARANCE;
    setAppearance(DEFAULT_APPEARANCE);
    await save(DEFAULT_APPEARANCE);
  }, [save]);

  const value = useMemo(() => ({ appearance, loaded, update, reset }), [appearance, loaded, update, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Funciona también fuera del provider (devuelve el aspecto clásico). */
export function useAppearance(): AppearanceCtx {
  return useContext(Ctx);
}
