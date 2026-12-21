/**
 * Perk Wallet — sistema visual exacto del diseño.
 * Todas las medidas salen del lienzo de diseño (pantallas de 390 px de ancho).
 * Las pantallas NO deben escribir colores hex ni tamaños sueltos: solo usan esto.
 */
import { useMemo } from 'react';
import type { TextStyle } from 'react-native';
import { useTheme, type ThemeColors } from '../context/ThemeContext';
import { applyAppearance, useAppearance } from './appearance';

/** Colores que el diseño usa además de los tokens de ThemeContext. */
const EXTRA_DARK = {
  primarySoft: '#123526', // fondo de íconos verdes, pestaña activa, etiqueta "PRINCIPAL"
  dangerSoft: '#3A1518', // fondo de íconos rojos, pestaña "Gasto" activa
  warningSoft: '#3A2A10', // fondo de íconos ámbar
  infoSoft: '#12273D', // fondo de íconos azules
  violetSoft: '#1B2244',
  violet: '#A5B4FC',
  pinkSoft: '#3A1A2E',
  pink: '#F9A8D4',
  divider: '#16302A', // línea entre filas de una lista
  tabBar: '#0B1915',
  tabBorder: '#1A332A',
  chipActiveBg: '#ECF5F0',
  chipActiveText: '#07130F',
  track: '#142A22', // fondo de barras de progreso sobre surface
  trackDeep: '#0A1A14', // fondo de barras sobre surfaceAlt
  sheetBackdrop: 'rgba(0,0,0,0.6)',
  handle: '#2A4A3E',
  toggleOffKnob: '#9FB8AD',
  otherMoneyBorder: '#3A3418',
  otherMoneyBg: '#121A12',
  snackAction: '#0C7A4E', // botón "Deshacer" sobre el aviso claro
  // Capa de juego (XP, nivel, recompensas): dorado
  game: '#F5C35B',
  gameSoft: '#2A1F0E',
  gameStrip: '#1A1708', // franja "+10 XP" bajo una tarjeta
  gameStripBorder: '#3A3418',
  gameStripText: '#C9BE96',
  onGame: '#2A1D00', // número sobre la medalla dorada de nivel
  streak: '#FF9F43', // racha (fuego)
} as const;

const EXTRA_LIGHT: { [K in keyof typeof EXTRA_DARK]: string } = {
  primarySoft: '#E3F3EA',
  dangerSoft: '#FBE7E5',
  warningSoft: '#FBF0DC',
  infoSoft: '#E3ECFB',
  violetSoft: '#ECEEFC',
  violet: '#4F46E5',
  pinkSoft: '#FCE8F3',
  pink: '#BE185D',
  divider: '#E8EFEB',
  tabBar: '#FFFFFF',
  tabBorder: '#DCE7E1',
  chipActiveBg: '#0B1F18',
  chipActiveText: '#FFFFFF',
  track: '#EEF4F0',
  trackDeep: '#E3EBE6',
  sheetBackdrop: 'rgba(11,31,24,0.45)',
  handle: '#C9D6CF',
  toggleOffKnob: '#FFFFFF',
  otherMoneyBorder: '#E9D9AE',
  otherMoneyBg: '#FDF8EC',
  snackAction: '#4ADE9B',
  game: '#95600F',
  gameSoft: '#FBF0DC',
  gameStrip: '#FDF8EC',
  gameStripBorder: '#E9D9AE',
  gameStripText: '#6B5A2E',
  onGame: '#FFFFFF',
  streak: '#B45309',
};

export type UIColors = ThemeColors & { [K in keyof typeof EXTRA_DARK]: string };

/** Nombres exactos de las fuentes cargadas en app/_layout.tsx */
export const F = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  num: 'SpaceGrotesk_600SemiBold',
  numBold: 'SpaceGrotesk_700Bold',
} as const;

/** Radios */
export const R = {
  iconSm: 11,
  icon: 12,
  button: 14,
  quick: 18,
  tile: 18,
  card: 20,
  cardLg: 22,
  panel: 24,
  hero: 28,
  pill: 999,
} as const;

/** Espacios */
export const S = {
  screenX: 20, // margen lateral de cada pantalla
  screenTop: 16, // se suma al inset superior
  section: 24, // entre secciones de Resumen
  sectionTight: 20, // entre secciones de Bancos, Presupuesto, Control y Ajustes
  headerGap: 10, // entre el título de sección y su tarjeta
  tileGap: 8,
  rowGap: 12,
  cardPad: 16,
  listPadX: 14,
} as const;

/** Tamaños fijos */
export const SIZE = {
  touch: 44,
  quick: 52,
  iconTile: 40,
  settingTile: 36,
  avatar: 44,
  chip: 34,
  segmented: 36,
  input: 46,
  progress: 8,
  tabBar: 60, // + inset inferior
} as const;

const num: TextStyle = { fontVariant: ['tabular-nums'] };

/** Escala tipográfica. En Android NO uses fontWeight junto con estas fuentes. */
export const T = {
  display: { fontFamily: F.num, fontSize: 44, lineHeight: 48, letterSpacing: -1.5, ...num },
  amountXL: { fontFamily: F.num, fontSize: 34, lineHeight: 40, letterSpacing: -1, ...num },
  amountL: { fontFamily: F.num, fontSize: 26, lineHeight: 32, ...num },
  amountM: { fontFamily: F.num, fontSize: 20, lineHeight: 26, ...num },
  amountTile: { fontFamily: F.num, fontSize: 16, lineHeight: 22, ...num },
  amountRow: { fontFamily: F.num, fontSize: 15, lineHeight: 20, ...num },
  amountSmall: { fontFamily: F.num, fontSize: 12, lineHeight: 16, ...num },
  screenTitle: { fontFamily: F.numBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  sheetTitle: { fontFamily: F.bold, fontSize: 20, lineHeight: 26 },
  section: { fontFamily: F.bold, fontSize: 17, lineHeight: 22 },
  cardTitle: { fontFamily: F.semibold, fontSize: 15, lineHeight: 20 },
  rowTitle: { fontFamily: F.semibold, fontSize: 15, lineHeight: 20 },
  rowTitleRegular: { fontFamily: F.medium, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  bodyStrong: { fontFamily: F.semibold, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: F.bold, fontSize: 14, lineHeight: 18 },
  buttonSecondary: { fontFamily: F.semibold, fontSize: 14, lineHeight: 18 },
  link: { fontFamily: F.semibold, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: F.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  captionStrong: { fontFamily: F.semibold, fontSize: 12, lineHeight: 16 },
  tileLabel: { fontFamily: F.medium, fontSize: 11, lineHeight: 14 },
  quickLabel: { fontFamily: F.semibold, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: F.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.6 },
  badge: { fontFamily: F.bold, fontSize: 11, lineHeight: 14 },
  tab: { fontFamily: F.medium, fontSize: 11, lineHeight: 14 },
  tabActive: { fontFamily: F.semibold, fontSize: 11, lineHeight: 14 },
} satisfies Record<string, TextStyle>;

/** Tono de un ícono o etiqueta: define color y fondo suave. */
export type Tone = 'primary' | 'danger' | 'warning' | 'info' | 'violet' | 'pink' | 'neutral';

export function toneColors(c: UIColors, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'primary':
      return { fg: c.primary, bg: c.primarySoft };
    case 'danger':
      return { fg: c.danger, bg: c.dangerSoft };
    case 'warning':
      return { fg: c.warning, bg: c.warningSoft };
    case 'info':
      return { fg: c.info, bg: c.infoSoft };
    case 'violet':
      return { fg: c.violet, bg: c.violetSoft };
    case 'pink':
      return { fg: c.pink, bg: c.pinkSoft };
    default:
      return { fg: c.text, bg: c.surfaceAlt };
  }
}

/** Hook único que usan todos los componentes y pantallas. */
export function useUI() {
  const { colors, isDark } = useTheme();
  const { appearance } = useAppearance();
  return useMemo(() => {
    const base: UIColors = { ...colors, ...(isDark ? EXTRA_DARK : EXTRA_LIGHT) };
    const c = applyAppearance(base, appearance, isDark);
    return { c, isDark };
  }, [colors, isDark, appearance]);
}
