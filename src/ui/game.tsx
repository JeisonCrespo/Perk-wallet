/**
 * Perk Wallet — piezas visuales de la capa de juego (diseño "Mezcla").
 * Todas leen useGame() / useAppearance() solas: las pantallas solo las colocan.
 *
 * Resumen:   <GameGreetingHeader/> · <LevelBar/> · <MissionsCard/> · <NextUnlockCard/>
 * Perks:     <PerksHero/> · <LevelRoad/> · <BadgeGrid/> · <XpRulesCard/>
 * Ajustes:   <AppearanceSettings/> · <GameToggleRow/>
 * Global:    <XpToast/> y <LevelUpSheet/> (una sola vez, en app/_layout.tsx)
 * Sueltas:   <XpPill xp={15}/> · <XpStrip text="+10 XP por registrar"/> · <LevelAvatar/> · <StreakChip/>
 *
 * Si el usuario apaga "Misiones y perks", todas devuelven null (o la versión sin juego).
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  ChevronRight,
  Clock,
  Cloud,
  Coffee,
  Flame,
  Gift,
  Lock,
  PieChart,
  Plus,
  Shield,
  Star,
  Target,
  Trophy,
  EyeOff,
  Palette,
  type LucideIcon,
} from 'lucide-react-native';
import { F, R, S, T, toneColors, useUI } from './theme';
import { Avatar, Button, Card, SectionHeader, SettingRow, Toggle } from './components';
import { BottomSheet } from './blocks';
import { useGame } from '../game/GameContext';
import { useAppearance, ACCENTS, ACCENT_ORDER, SKINS } from './appearance';
import { useTheme } from '../context/ThemeContext';
import {
  LEVEL_REWARDS,
  XP_HELP,
  daysToNext,
  isAccentUnlocked,
  isFrameUnlocked,
  isSkinUnlocked,
  areCardSkinsUnlocked,
  unlockedTitles,
  xpToReach,
  type Badge,
  type FrameId,
  type LevelReward,
  type SkinId,
} from '../game/rules';
import { hapticSelection, hapticSuccess } from '../utils/haptics';

const n = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const BADGE_ICONS: Record<Badge['icon'], LucideIcon> = {
  Plus,
  Flame,
  Target,
  Cloud,
  PieChart,
  EyeOff,
  Clock,
  Trophy,
  Coffee,
  Gift,
  Check,
  Shield,
};

/* ───────────────────────── Avatar con nivel y marco ───────────────────────── */

export function useFrameColor(frame: FrameId): string | null {
  const { c } = useUI();
  switch (frame) {
    case 'blue':
      return c.info;
    case 'gold':
      return c.game;
    case 'neon':
      return '#B6FF3B';
    default:
      return null;
  }
}

/** Avatar del saludo: marco elegido + medalla dorada con el nivel. */
export function LevelAvatar({
  uri,
  initial,
  size = 44,
  showLevel = true,
}: {
  uri?: string | null;
  initial: string;
  size?: number;
  showLevel?: boolean;
}) {
  const { c } = useUI();
  const { enabled, level } = useGame();
  const { appearance } = useAppearance();
  const frameColor = useFrameColor(enabled ? appearance.frame : 'none');
  const ring = frameColor ? 3 : 0;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
          borderColor: frameColor ?? 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Avatar uri={uri} initial={initial} size={size - ring * 2 - (ring ? 2 : 0)} />
      </View>
      {enabled && showLevel ? (
        <View
          accessibilityLabel={`Nivel ${level.level}`}
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            minWidth: 20,
            height: 20,
            paddingHorizontal: 4,
            borderRadius: R.pill,
            backgroundColor: c.game,
            borderWidth: 2,
            borderColor: c.background,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: F.numBold, fontSize: 11, lineHeight: 13, color: c.onGame }}>{level.level}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Racha de días (fuego naranja). No se muestra si es 0. */
export function StreakChip({ days }: { days?: number }) {
  const { c } = useUI();
  const game = useGame();
  const d = days ?? game.streak;
  if (!game.enabled || d <= 0) return null;
  return (
    <View
      accessibilityLabel={`Racha de ${d} días`}
      style={{
        height: 32,
        paddingHorizontal: 10,
        borderRadius: R.pill,
        backgroundColor: c.gameSoft,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}
    >
      <Flame size={15} color={c.streak} strokeWidth={2} />
      <Text style={{ fontFamily: F.numBold, fontSize: 13, color: c.streak }}>{d}</Text>
    </View>
  );
}

/**
 * Saludo de Resumen con la capa de juego: avatar con nivel, "Hola de nuevo", nombre, título, racha y lo que pases en `right`
 * (la campana de notificaciones). Reemplaza a GreetingHeader cuando el juego está encendido.
 */
export function GameGreetingHeader({
  name,
  avatarUri,
  onPressAvatar,
  right,
}: {
  name: string;
  avatarUri?: string | null;
  onPressAvatar?: () => void;
  right?: React.ReactNode;
}) {
  const { c } = useUI();
  const { enabled, level } = useGame();
  const { appearance } = useAppearance();
  const title = appearance.title ?? level.title;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Pressable onPress={onPressAvatar} accessibilityRole="button" accessibilityLabel="Abrir perfil" hitSlop={6}>
        <LevelAvatar uri={avatarUri} initial={(name || '?').trim().charAt(0).toUpperCase()} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Hola de nuevo</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 18, lineHeight: 24, color: c.text }}>
          {name}
        </Text>
        {enabled && title !== 'Novato' ? (
          <Text style={[T.caption, { color: c.game }]}>{title}</Text>
        ) : null}
      </View>
      <StreakChip />
      {right}
    </View>
  );
}

/** Tarjeta delgada bajo el saludo: "Nivel 7 · Ahorrador   1,240 / 2,000 XP ›" + barra. */
export function LevelBar({ onPress }: { onPress?: () => void }) {
  const { c } = useUI();
  const { enabled, level } = useGame();
  const { appearance } = useAppearance();
  if (!enabled) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Nivel ${level.level}, ${level.xpInLevel} de ${level.levelSpan} puntos. Ver perks`}
      style={({ pressed }) => ({
        gap: 8,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: R.tile,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[T.label, { fontFamily: F.semibold, color: c.text }]}>
          Nivel {level.level} · <Text style={{ fontFamily: F.medium, color: c.textSecondary }}>{appearance.title ?? level.title}</Text>
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={[T.caption, { color: c.textSecondary }]}>
            <Text style={{ fontFamily: F.num, color: c.text }}>{n(level.xpInLevel)}</Text> / {n(level.levelSpan)} XP
          </Text>
          <ChevronRight size={14} color={c.textSecondary} />
        </View>
      </View>
      <View style={{ height: 6, borderRadius: R.pill, backgroundColor: c.track }}>
        <View style={{ width: `${Math.round(level.progress * 100)}%`, height: '100%', borderRadius: R.pill, backgroundColor: c.primary }} />
      </View>
    </Pressable>
  );
}

/* ───────────────────────── XP sueltos ───────────────────────── */

/** "+15 XP" dorado (o gris tachado si ya se ganó). */
export function XpPill({ xp, done }: { xp: number; done?: boolean }) {
  const { c } = useUI();
  const { enabled } = useGame();
  if (!enabled) return null;
  if (done) return <Text style={{ fontFamily: F.num, fontSize: 12, color: c.textMuted }}>+{xp} XP</Text>;
  return (
    <View style={{ backgroundColor: c.gameSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill }}>
      <Text style={{ fontFamily: F.numBold, fontSize: 12, lineHeight: 16, color: c.game }}>+{xp} XP</Text>
    </View>
  );
}

/** Franja dorada para pegar debajo de una tarjeta: "★ +15 XP al confirmar a tiempo". */
export function XpStrip({ text }: { text: string }) {
  const { c } = useUI();
  const { enabled } = useGame();
  if (!enabled) return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: R.button,
        backgroundColor: c.gameStrip,
        borderWidth: 1,
        borderColor: c.gameStripBorder,
      }}
    >
      <Star size={14} color={c.game} strokeWidth={2} />
      <Text style={[T.caption, { color: c.gameStripText, flex: 1 }]}>{text}</Text>
    </View>
  );
}

/* ───────────────────────── Misiones ───────────────────────── */

export function MissionsCard() {
  const { c } = useUI();
  const { enabled, missions, missionsDone, hoursLeft } = useGame();
  if (!enabled) return null;
  return (
    <View style={{ gap: S.headerGap }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={[T.section, { color: c.text }]}>
          Misiones de hoy <Text style={{ fontFamily: F.medium, color: c.textSecondary }}>· {missionsDone}/{missions.length}</Text>
        </Text>
        <Text style={[T.caption, { color: c.textSecondary }]}>reinicia en {hoursLeft} h</Text>
      </View>
      <View style={{ backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: R.card, paddingHorizontal: 14, paddingVertical: 2 }}>
        {missions.map((m, i) => {
          const done = m.state === 'done';
          return (
            <View
              key={m.id}
              accessibilityLabel={`${m.title}, ${done ? 'completada' : `${m.xp} puntos`}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 52,
                borderBottomWidth: i < missions.length - 1 ? 1 : 0,
                borderBottomColor: c.divider,
              }}
            >
              {done ? (
                <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Check size={15} color={c.onPrimary} strokeWidth={3} />
                </View>
              ) : (
                <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: c.handle }} />
              )}
              <Text
                style={[
                  T.body,
                  done
                    ? { flex: 1, color: c.textMuted, textDecorationLine: 'line-through' }
                    : { flex: 1, color: c.text, fontFamily: F.medium },
                ]}
              >
                {m.title}
              </Text>
              <XpPill xp={m.xp} done={done} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Tarjeta dorada "Próximo desbloqueo · nivel 8". */
export function NextUnlockCard({ onPress }: { onPress?: () => void }) {
  const { c } = useUI();
  const { enabled, next, level } = useGame();
  if (!enabled || !next) return null;
  const missing = Math.max(0, xpToReach(next.level) - level.totalXp);
  const days = daysToNext(missing);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Próximo desbloqueo en nivel ${next.level}: ${next.name}. Te faltan ${missing} puntos`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: R.card,
        backgroundColor: c.gameStrip,
        borderWidth: 1,
        borderColor: c.gameStripBorder,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: c.game, backgroundColor: c.gameSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Star size={18} color={c.game} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.captionStrong, { color: c.game }]}>Próximo desbloqueo · nivel {next.level}</Text>
        <Text style={[T.bodyStrong, { color: c.text, marginTop: 1 }]}>{next.name}</Text>
        <Text style={[T.caption, { color: c.gameStripText, marginTop: 2 }]}>
          Te faltan <Text style={{ fontFamily: F.numBold, color: c.text }}>{n(missing)} XP</Text>
          {` · unos ${days} ${days === 1 ? 'día' : 'días'} usando la app`}
        </Text>
      </View>
      <ChevronRight size={20} color={c.textSecondary} />
    </Pressable>
  );
}

/* ───────────────────────── Pantalla Perks ───────────────────────── */

/** Cabecera de Perks: avatar grande, nombre, nivel y barra. */
export function PerksHero({ name, avatarUri }: { name: string; avatarUri?: string | null }) {
  const { c } = useUI();
  const { level, next } = useGame();
  const { appearance } = useAppearance();
  return (
    <Card padding={18} radius={R.cardLg}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <LevelAvatar uri={avatarUri} initial={(name || '?').charAt(0).toUpperCase()} size={60} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 18, lineHeight: 24, color: c.text }}>
            {name}
          </Text>
          <Text style={[T.label, { color: c.textSecondary }]}>
            Nivel {level.level} · {appearance.title ?? level.title}
          </Text>
        </View>
      </View>
      <View style={{ marginTop: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[T.caption, { color: c.textSecondary }]}>
            <Text style={{ fontFamily: F.num, color: c.text }}>{n(level.xpInLevel)}</Text> / {n(level.levelSpan)} XP
          </Text>
          {next ? <Text style={[T.caption, { color: c.textSecondary }]}>{n(level.xpToNext)} XP para nivel {level.level + 1}</Text> : null}
        </View>
        <View style={{ height: 8, borderRadius: R.pill, backgroundColor: c.track }}>
          <View style={{ width: `${Math.round(level.progress * 100)}%`, height: '100%', borderRadius: R.pill, backgroundColor: c.primary }} />
        </View>
      </View>
    </Card>
  );
}

/** Vista previa a la izquierda de cada recompensa. */
function RewardPreview({ r }: { r: LevelReward }) {
  const { c } = useUI();
  if (r.kind === 'accent') {
    return (
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {ACCENT_ORDER.map((a) => (
          <View key={a} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: ACCENTS[a].dark.primary }} />
        ))}
      </View>
    );
  }
  if (r.kind === 'frame' || (r.kind === 'title' && r.level >= 8)) {
    const col = r.level >= 12 ? '#B6FF3B' : r.level >= 8 ? c.game : c.info;
    return (
      <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: col, alignItems: 'center', justifyContent: 'center' }}>
        <Star size={12} color={col} />
      </View>
    );
  }
  if (r.kind === 'title') {
    return (
      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: R.pill, backgroundColor: c.gameSoft }}>
        <Text style={{ fontFamily: F.bold, fontSize: 11, color: c.game }}>{String(r.value)}</Text>
      </View>
    );
  }
  if (r.kind === 'skin') {
    const pal = SKINS[r.value as Exclude<SkinId, 'clasico'>].palette.base;
    return (
      <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: pal.background, borderWidth: 1, borderColor: pal.border, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: pal.primary }} />
      </View>
    );
  }
  return (
    <View style={{ width: 34, height: 22, borderRadius: 5, backgroundColor: c.info, opacity: 0.8 }} />
  );
}

/** ¿Esta recompensa está puesta ahora? */
function useRewardInUse(r: LevelReward): boolean {
  const { appearance } = useAppearance();
  switch (r.kind) {
    case 'accent':
      return appearance.accent !== 'mint';
    case 'frame':
      return appearance.frame === 'blue';
    case 'title':
      return appearance.title === r.value && (r.level < 8 || appearance.frame === (r.level >= 12 ? 'neon' : 'gold'));
    case 'skin':
      return appearance.skin === r.value;
    case 'cards':
      return appearance.cardSkin !== 'normal';
  }
}

/** Camino de recompensas con "Usar" / "En uso" / candado. */
export function LevelRoad({ onPickAccent, onPickCards }: { onPickAccent?: () => void; onPickCards?: () => void }) {
  const { c } = useUI();
  const { level } = useGame();
  const { update } = useAppearance();
  const { setTheme } = useTheme();
  const unlocked = LEVEL_REWARDS.filter((r) => r.level <= level.level).length;

  const use = async (r: LevelReward) => {
    hapticSelection();
    switch (r.kind) {
      case 'accent':
        onPickAccent?.();
        return;
      case 'cards':
        onPickCards?.();
        return;
      case 'frame':
        await update({ frame: 'blue' });
        return;
      case 'title':
        await update({ title: String(r.value), ...(r.level >= 12 ? { frame: 'neon' as const } : r.level >= 8 ? { frame: 'gold' as const } : {}) });
        return;
      case 'skin':
        await setTheme('dark');
        await update({ skin: r.value as SkinId });
        return;
    }
  };

  return (
    <View style={{ gap: S.headerGap }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={[T.section, { color: c.text }]}>Recompensas por nivel</Text>
        <Text style={[T.caption, { color: c.textSecondary }]}>
          {unlocked} de {LEVEL_REWARDS.length}
        </Text>
      </View>
      <View style={{ gap: 14 }}>
        {LEVEL_REWARDS.map((r, i) => (
          <RoadRow key={`${r.level}-${r.kind}`} r={r} open={r.level <= level.level} isNext={r.level > level.level && (i === 0 || LEVEL_REWARDS[i - 1].level <= level.level)} last={i === LEVEL_REWARDS.length - 1} missing={0} onUse={() => use(r)} />
        ))}
      </View>
      <Text style={[T.caption, { color: c.textMuted }]}>Toca "Usar" para ponerlo. Puedes quitarlo cuando quieras en Ajustes › Tema y colores.</Text>
    </View>
  );
}

function RoadRow({ r, open, isNext, last, onUse }: { r: LevelReward; open: boolean; isNext: boolean; last: boolean; missing: number; onUse: () => void }) {
  const { c } = useUI();
  const { level } = useGame();
  const inUse = useRewardInUse(r);
  const missing = Math.max(0, xpToReach(r.level) - level.totalXp);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: open || isNext ? 1 : 0.85 }}>
      {!last ? <View style={{ position: 'absolute', left: 15, top: 46, bottom: -14, width: 2, backgroundColor: c.border }} /> : null}
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: open ? c.primarySoft : isNext ? c.gameSoft : c.surfaceAlt,
          borderWidth: isNext ? 2 : 0,
          borderColor: c.game,
        }}
      >
        {open ? (
          <Check size={14} color={c.primary} strokeWidth={3} />
        ) : isNext ? (
          <Text style={{ fontFamily: F.numBold, fontSize: 12, color: c.game }}>{r.level}</Text>
        ) : (
          <Lock size={13} color={c.textMuted} />
        )}
      </View>
      <View
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 12,
          borderRadius: 16,
          backgroundColor: isNext ? c.gameStrip : c.surface,
          borderWidth: 1,
          borderColor: isNext ? c.gameStripBorder : c.border,
        }}
      >
        <RewardPreview r={r} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: F.semibold, fontSize: 11, lineHeight: 14, color: isNext ? c.game : c.textMuted }}>NIVEL {r.level}</Text>
          <Text style={{ fontFamily: F.semibold, fontSize: 14, lineHeight: 18, color: c.text }}>{r.name}</Text>
          <Text style={[T.caption, { color: isNext ? c.gameStripText : c.textSecondary }]}>
            {open || !isNext ? r.description : `Te faltan ${n(missing)} XP`}
          </Text>
        </View>
        {open ? (
          inUse ? (
            <View style={{ height: 30, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.primarySoft, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 12, color: c.primary }}>En uso</Text>
            </View>
          ) : (
            <Pressable
              onPress={onUse}
              accessibilityRole="button"
              accessibilityLabel={`Usar ${r.name}`}
              hitSlop={8}
              style={({ pressed }) => ({
                height: 30,
                paddingHorizontal: 12,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: c.border,
                backgroundColor: c.surfaceAlt,
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text style={{ fontFamily: F.semibold, fontSize: 12, color: c.text }}>Usar</Text>
            </Pressable>
          )
        ) : null}
      </View>
    </View>
  );
}

/** Insignias en cuadrícula de 4. `limit` para mostrar solo las primeras (Resumen de Perks). */
export function BadgeGrid({ limit, onSeeAll }: { limit?: number; onSeeAll?: () => void }) {
  const { c } = useUI();
  const { badges, earnedCount } = useGame();
  // Primero las ganadas, luego las que van más avanzadas
  const sorted = [...badges].sort((a, b) => Number(b.earned) - Number(a.earned) || b.progress / b.goal - a.progress / a.goal);
  const list = limit ? sorted.slice(0, limit) : sorted;
  return (
    <View style={{ gap: S.headerGap }}>
      <SectionHeader
        title={`Insignias · ${earnedCount}/${badges.length}`}
        actionLabel={limit && onSeeAll ? `Ver las ${badges.length}` : undefined}
        onAction={onSeeAll}
      />
      <View style={{ backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: R.card, paddingVertical: 16, paddingHorizontal: 10, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
        {list.map((b) => {
          const Icon = BADGE_ICONS[b.icon];
          const t = toneColors(c, b.tone);
          const col = b.earned ? t.fg : c.textMuted;
          return (
            <View
              key={b.id}
              accessibilityLabel={`${b.name}: ${b.earned ? 'ganada' : `${b.progress} de ${b.goal}`}. ${b.description}`}
              style={{ width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 }}
            >
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: b.earned ? t.bg : c.surfaceAlt,
                  borderWidth: 1.5,
                  borderColor: b.earned ? t.fg : c.border,
                  borderStyle: b.earned ? 'solid' : 'dashed',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {b.earned ? <Icon size={22} color={col} strokeWidth={1.8} /> : <Lock size={18} color={col} />}
              </View>
              <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 11, lineHeight: 14, color: b.earned ? c.textSecondary : c.textMuted, textAlign: 'center' }}>
                {b.name}
              </Text>
              {!b.earned && b.goal > 1 ? (
                <Text style={{ fontFamily: F.num, fontSize: 10, lineHeight: 12, color: c.textMuted }}>
                  {b.progress}/{b.goal}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** "Cómo ganas XP" + la frase de que nada se pierde. */
export function XpRulesCard() {
  const { c } = useUI();
  return (
    <View style={{ gap: S.headerGap }}>
      <Text style={[T.overline, { color: c.textSecondary }]}>CÓMO GANAS XP</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {XP_HELP.map((h) => (
          <View
            key={h.text}
            style={{ width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: R.tile, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}
          >
            <Text style={{ fontFamily: F.numBold, fontSize: 15, color: c.game }}>+{h.xp}</Text>
            <Text style={[T.caption, { flex: 1, color: c.textSecondary }]}>{h.text}</Text>
          </View>
        ))}
      </View>
      <Text style={[T.caption, { color: c.textMuted }]}>
        Los puntos nunca se pierden. Las recompensas son solo visuales: todas las funciones de la app están disponibles desde el nivel 1.
      </Text>
    </View>
  );
}

/* ───────────────────────── Ajustes › Tema y colores ───────────────────────── */

function Swatch({ color, selected, locked, label, onPress }: { color: string; selected: boolean; locked: boolean; label: string; onPress: () => void }) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={locked ? undefined : onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: locked }}
      accessibilityLabel={locked ? `${label}, se desbloquea en nivel 2` : label}
      hitSlop={6}
      style={{ alignItems: 'center', gap: 4 }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: color,
          borderWidth: selected ? 3 : 0,
          borderColor: c.text,
          opacity: locked ? 0.35 : 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {locked ? <Lock size={14} color={c.background} /> : selected ? <Check size={16} color={c.background} strokeWidth={3} /> : null}
      </View>
      <Text style={[T.tileLabel, { color: c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

function OptionPill({ label, selected, locked, lockLevel, onPress }: { label: string; selected: boolean; locked: boolean; lockLevel?: number; onPress: () => void }) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={locked ? undefined : onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: locked }}
      accessibilityLabel={locked && lockLevel ? `${label}, se desbloquea en nivel ${lockLevel}` : label}
      style={{
        minHeight: 36,
        paddingHorizontal: 12,
        borderRadius: R.pill,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? c.chipActiveBg : c.surfaceAlt,
        borderWidth: 1,
        borderColor: selected ? c.chipActiveBg : c.border,
        opacity: locked ? 0.5 : 1,
      }}
    >
      {locked ? <Lock size={12} color={c.textMuted} /> : null}
      <Text style={{ fontFamily: F.semibold, fontSize: 13, color: selected ? c.chipActiveText : c.text }}>
        {label}
        {locked && lockLevel ? ` · nv ${lockLevel}` : ''}
      </Text>
    </Pressable>
  );
}

/** Bloque completo para Ajustes › "Tema y colores". Usa el nivel para bloquear lo que falta. */
export function AppearanceSettings() {
  const { c, isDark } = useUI();
  const { level, enabled } = useGame();
  const { appearance, update } = useAppearance();
  const { setTheme } = useTheme();
  const lv = level.level;
  if (!enabled) {
    return <Text style={[T.caption, { color: c.textSecondary }]}>Enciende "Misiones y perks" para usar colores y temas.</Text>;
  }
  const pick = (patch: Parameters<typeof update>[0]) => {
    hapticSelection();
    void update(patch);
  };
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 10 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Color de acento</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {ACCENT_ORDER.map((a) => (
            <Swatch
              key={a}
              label={ACCENTS[a].name}
              color={isDark ? ACCENTS[a].dark.primary : ACCENTS[a].light.primary}
              selected={appearance.accent === a && appearance.skin === 'clasico'}
              locked={!isAccentUnlocked(a, lv)}
              onPress={() => pick({ accent: a, skin: 'clasico' })}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Tema</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['clasico', 'neon', 'arcade'] as SkinId[]).map((s) => (
            <OptionPill
              key={s}
              label={s === 'clasico' ? 'Clásico' : SKINS[s].name}
              selected={appearance.skin === s}
              locked={!isSkinUnlocked(s, lv)}
              lockLevel={s === 'neon' ? 5 : s === 'arcade' ? 10 : undefined}
              onPress={async () => {
                if (s !== 'clasico') await setTheme('dark');
                pick({ skin: s });
              }}
            />
          ))}
        </View>
        {appearance.skin !== 'clasico' ? <Text style={[T.caption, { color: c.textMuted }]}>Neón y Arcade son temas oscuros.</Text> : null}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Marco de foto</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([
            ['none', 'Sin marco', undefined],
            ['blue', 'Azul', 3],
            ['gold', 'Dorado', 8],
            ['neon', 'Neón', 12],
          ] as [FrameId, string, number | undefined][]).map(([f, label, lockLevel]) => (
            <OptionPill key={f} label={label} selected={appearance.frame === f} locked={!isFrameUnlocked(f, lv)} lockLevel={lockLevel} onPress={() => pick({ frame: f })} />
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Título bajo tu nombre</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {unlockedTitles(lv).map((t) => (
            <OptionPill key={t} label={t} selected={(appearance.title ?? level.title) === t} locked={false} onPress={() => pick({ title: t })} />
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Diseño de tarjetas (Bancos)</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([
            ['normal', 'Normal'],
            ['degradado', 'Degradado'],
            ['metal', 'Metal'],
          ] as const).map(([k, label]) => (
            <OptionPill
              key={k}
              label={label}
              selected={appearance.cardSkin === k}
              locked={k !== 'normal' && !areCardSkinsUnlocked(lv)}
              lockLevel={k !== 'normal' ? 6 : undefined}
              onPress={() => pick({ cardSkin: k })}
            />
          ))}
        </View>
      </View>

      <Button label="Volver al aspecto clásico" variant="secondary" onPress={() => pick({ accent: 'mint', skin: 'clasico', frame: 'none', title: null, cardSkin: 'normal' })} />
    </View>
  );
}

/** Fila de Ajustes (va dentro de un ListGroup): interruptor "Misiones y perks". Apagarlo oculta el juego; los puntos no se borran. */
export function GameToggleRow() {
  const { appearance, update } = useAppearance();
  return (
    <SettingRow
      icon={Trophy}
      tone="warning"
      title="Misiones y perks"
      subtitle="Puedes apagar la capa de juego"
      right={<Toggle label="Misiones y perks" value={appearance.gameEnabled} onChange={(v) => void update({ gameEnabled: v })} />}
    />
  );
}

/** Fila de Ajustes que abre "Tema y colores" y muestra lo que está puesto. */
export function AppearanceRow({ onPress }: { onPress: () => void }) {
  const { appearance } = useAppearance();
  const { level, enabled } = useGame();
  const skin = appearance.skin === 'clasico' ? 'Clásico' : SKINS[appearance.skin].name;
  const unlockedNote = level.level >= 10 ? ' · Arcade desbloqueado' : level.level >= 5 && appearance.skin === 'clasico' ? ' · Neón desbloqueado' : '';
  return (
    <SettingRow
      icon={Palette}
      tone="violet"
      title="Tema y colores"
      subtitle={enabled ? `${skin}${unlockedNote}` : 'Clásico'}
      chevron
      onPress={onPress}
    />
  );
}

/* ───────────────────────── Globales ───────────────────────── */

/** Aviso flotante "+10 XP · Registrar un movimiento". Ponlo una vez en app/_layout.tsx, después del <Stack/>. */
export function XpToast() {
  const { c } = useUI();
  const { lastGain } = useGame();
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!lastGain) return;
    anim.setValue(0);
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(anim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [lastGain, anim]);

  if (!lastGain) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        top: insets.top + 8,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: R.pill,
        backgroundColor: c.gameStrip,
        borderWidth: 1,
        borderColor: c.gameStripBorder,
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
      }}
    >
      <Star size={14} color={c.game} />
      <Text style={{ fontFamily: F.numBold, fontSize: 13, color: c.game }}>+{lastGain.xp} XP</Text>
      <Text style={[T.caption, { color: c.gameStripText }]}>{lastGain.label}</Text>
    </Animated.View>
  );
}

/** Hoja que aparece al subir de nivel. Ponla una vez en app/_layout.tsx. */
export function LevelUpSheet({ onOpenPerks }: { onOpenPerks?: () => void }) {
  const { c } = useUI();
  const { levelUp, dismissLevelUp } = useGame();
  useEffect(() => {
    if (levelUp) hapticSuccess();
  }, [levelUp]);
  if (!levelUp) return null;
  return (
    <BottomSheet
      visible
      title={`¡Subiste a nivel ${levelUp.to}!`}
      onClose={dismissLevelUp}
      footer={
        <View style={{ gap: 8 }}>
          {levelUp.rewards.length > 0 && onOpenPerks ? (
            <Button
              label="Ver y usar"
              onPress={() => {
                dismissLevelUp();
                onOpenPerks();
              }}
            />
          ) : null}
          <Button label="Seguir" variant={levelUp.rewards.length > 0 && onOpenPerks ? 'secondary' : 'primary'} onPress={dismissLevelUp} />
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: c.game, backgroundColor: c.gameSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.numBold, fontSize: 28, color: c.game }}>{levelUp.to}</Text>
        </View>
        {levelUp.rewards.length === 0 ? (
          <Text style={[T.body, { color: c.textSecondary, textAlign: 'center' }]}>Sigue así: tu constancia suma puntos cada día.</Text>
        ) : null}
      </View>
      {levelUp.rewards.map((r) => (
        <XpStrip key={`${r.level}-${r.kind}`} text={`Desbloqueaste: ${r.name}`} />
      ))}
    </BottomSheet>
  );
}
