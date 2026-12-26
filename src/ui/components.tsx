/**
 * Perk Wallet — componentes visuales exactos del diseño.
 * Las pantallas se arman SOLO con estos componentes. No agregues estilos sueltos
 * (colores hex, tamaños, radios) en las pantallas: si algo falta, se agrega aquí.
 */
import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Check, ChevronLeft, ChevronRight, Search, type LucideIcon } from 'lucide-react-native';
import { F, R, S, SIZE, T, toneColors, useUI, type Tone } from './theme';
import { hapticSelection } from '../utils/haptics';
import { splitMoney } from '../utils/money';

const STROKE = 1.8;

/* ───────────────────────── Estructura de pantalla ───────────────────────── */

/** Pantalla con scroll. Sin header nativo: el título va dentro (ScreenHeader). */
export function Screen({
  children,
  gap = S.sectionTight,
  scroll = true,
  scrollRef,
}: {
  children: React.ReactNode;
  gap?: number;
  scroll?: boolean;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}) {
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  if (!scroll) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: c.background,
          paddingTop: insets.top + S.screenTop,
          paddingHorizontal: S.screenX,
          paddingBottom: 32,
          gap,
        }}
      >
        {children}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ height: insets.top, backgroundColor: c.background }} />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, backgroundColor: c.background }}
        contentContainerStyle={{
          paddingTop: S.screenTop,
          paddingHorizontal: S.screenX,
          paddingBottom: 32,
          gap,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** Título grande de pantalla ("Bancos", "Control"…) con botones a la derecha. */
export function ScreenHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const { c } = useUI();
  return (
    <View style={styles.rowBetween}>
      <Text style={[T.screenTitle, { color: c.text }]} accessibilityRole="header">
        {title}
      </Text>
      {right ? <View style={{ flexDirection: 'row', gap: 8 }}>{right}</View> : null}
    </View>
  );
}

/** Encabezado de Resumen: avatar, saludo, nombre y campana. */
export function GreetingHeader({
  name,
  initial,
  avatar,
  hasAlert,
  onPressProfile,
  onPressBell,
}: {
  name: string;
  initial: string;
  avatar?: React.ReactNode; // <Image> redonda de 44 si hay foto
  hasAlert?: boolean;
  onPressProfile?: () => void;
  onPressBell?: () => void;
}) {
  const { c } = useUI();
  return (
    <View style={[styles.row, { gap: 12 }]}>
      <Pressable onPress={onPressProfile} style={[styles.row, { gap: 12, flex: 1 }]} accessibilityRole="button">
        {avatar ?? (
          <View style={[styles.center, { width: SIZE.avatar, height: SIZE.avatar, borderRadius: 22, backgroundColor: c.primary }]}>
            <Text style={{ fontFamily: F.numBold, fontSize: 17, color: c.onPrimary }}>{initial}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[T.label, { color: c.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit>
            Hola de nuevo
          </Text>
          {name ? (
            <Text style={{ fontFamily: F.bold, fontSize: 18, lineHeight: 24, color: c.text }} numberOfLines={1} adjustsFontSizeToFit>
              {name}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <IconButtonBell onPress={onPressBell} dot={hasAlert} />
    </View>
  );
}

function IconButtonBell({ onPress, dot }: { onPress?: () => void; dot?: boolean }) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Notificaciones"
      style={[styles.center, { width: SIZE.touch, height: SIZE.touch, borderRadius: R.button, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }]}
    >
      <Bell size={20} color={c.text} strokeWidth={STROKE} />
      {dot ? (
        <View style={{ position: 'absolute', top: 10, right: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: c.warning, borderWidth: 2, borderColor: c.surface }} />
      ) : null}
    </Pressable>
  );
}

/* ───────────────────────── Contenedores ───────────────────────── */

export function Card({
  children,
  style,
  padding = S.cardPad,
  radius = R.card,
  alt = false,
  selected = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  radius?: number;
  alt?: boolean; // fondo surfaceAlt (tarjeta de crédito principal)
  selected?: boolean;
}) {
  const { c } = useUI();
  return (
    <View
      style={[
        {
          backgroundColor: selected ? c.primarySoft : alt ? c.surfaceAlt : c.surface,
          borderColor: selected ? c.primary : c.border,
          borderWidth: selected ? 1.5 : 1,
          borderRadius: radius,
          padding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Título de sección con contador opcional y enlace a la derecha ("Ver todo"). */
export function SectionHeader({
  title,
  count,
  countTone = 'warning',
  actionLabel,
  onAction,
}: {
  title: string;
  count?: number;
  countTone?: Tone;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { c } = useUI();
  const safeTone: Tone = countTone === 'info' ? 'warning' : countTone;
  const countColor = safeTone === 'neutral' ? c.textMuted : toneColors(c, safeTone).fg;
  return (
    <View style={[styles.rowBetween, { alignItems: 'flex-end' }]}>
      <Text style={[T.section, { color: c.text }]} accessibilityRole="header">
        {title}
        {count !== undefined && count > 0 ? <Text style={{ color: countColor }}>{` · ${count}`}</Text> : null}
      </Text>
      {actionLabel ? <LinkText label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

/** Rótulo en mayúsculas sobre un grupo ("CUENTAS", "PREFERENCIAS"). */
export function Overline({ children }: { children: string }) {
  const { c } = useUI();
  return <Text style={[T.overline, { color: c.textMuted }]}>{children.toUpperCase()}</Text>;
}

/** Sección = encabezado + contenido con 10 px entre ambos. */
export function Section({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ gap: S.headerGap }}>
      {header}
      {children}
    </View>
  );
}

export function LinkText({ label, onPress, color }: { label: string; onPress?: () => void; color?: string }) {
  const { c } = useUI();
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="link">
      <Text style={[T.link, { color: color ?? c.primary }]}>{label}</Text>
    </Pressable>
  );
}

/* ───────────────────────── Dinero ───────────────────────── */

/**
 * Monto grande del saldo: "$4,218" en color texto y ".36" atenuado.
 * Pásale el texto ya formateado por formatMoney().
 */
export function HeroAmount({
  formatted,
  amount,
  currency,
  hidden,
}: {
  /** Forma vieja: texto ya formateado (solo sirve bien con USD). */
  formatted?: string;
  /** Forma nueva: monto + moneda. Separa los centavos bien en cualquier país (4.218,36 € · $17.548.320). */
  amount?: number;
  currency?: string;
  hidden?: boolean;
}) {
  const { c } = useUI();
  if (hidden) return <Text style={[T.display, { color: c.text, letterSpacing: 2 }]}>••••••</Text>;
  let whole: string;
  let cents: string;
  if (amount !== undefined && currency) {
    const p = splitMoney(amount, currency, { forceDecimals: true });
    whole = p.main; // main ya incluye el signo
    cents = p.fraction;
  } else {
    const f = formatted ?? '';
    const i = f.lastIndexOf('.');
    whole = i > -1 ? f.slice(0, i) : f;
    cents = i > -1 ? f.slice(i) : '';
  }
  return (
    <Text style={[T.display, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
      {whole}
      <Text style={{ color: c.textMuted }}>{cents}</Text>
    </Text>
  );
}

/** Monto con signo y color: gasto en rojo, ingreso en verde, neutro en texto. */
export function Amount({
  formatted,
  kind = 'neutral',
  style,
}: {
  formatted: string;
  kind?: 'expense' | 'income' | 'neutral' | 'info' | 'warning';
  style?: StyleProp<TextStyle>;
}) {
  const { c } = useUI();
  const color =
    kind === 'expense' ? c.danger : kind === 'income' ? c.primary : kind === 'info' ? c.info : kind === 'warning' ? c.warning : c.text;
  const prefix = formatted.startsWith('•') ? '' : kind === 'expense' ? '−' : kind === 'income' ? '+' : '';
  return (
    <Text style={[T.amountRow, { color }, style]} numberOfLines={1}>
      {prefix}
      {formatted}
    </Text>
  );
}

/* ───────────────────────── Botones ───────────────────────── */

export function Button({
  label,
  icon: Icon,
  variant = 'primary',
  onPress,
  flex,
  height = SIZE.touch,
  disabled,
}: {
  label: string;
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary' | 'danger';
  onPress?: () => void;
  flex?: boolean;
  height?: number;
  disabled?: boolean;
}) {
  const { c } = useUI();
  const primary = variant === 'primary';
  const fg = primary ? c.onPrimary : variant === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.center,
        {
          flexDirection: 'row',
          gap: 6,
          minHeight: height,
          paddingHorizontal: 18,
          paddingVertical: 6,
          borderRadius: height >= 56 ? R.tile : R.button,
          backgroundColor: primary ? c.primary : variant === 'danger' ? c.dangerSoft : c.surfaceAlt,
          borderWidth: primary ? 0 : 1,
          borderColor: variant === 'danger' ? c.dangerSoft : c.border,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        flex ? { flex: 1 } : null,
      ]}
    >
      {Icon ? <Icon size={17} color={fg} strokeWidth={primary ? 2.2 : STROKE} /> : null}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[primary ? T.button : T.buttonSecondary, height >= 56 ? { fontSize: 16 } : null, { color: fg, flexShrink: 1 }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Botón cuadrado de 44 solo con ícono. variant "primary" = verde (agregar). */
export function IconButton({
  icon: Icon,
  label,
  onPress,
  variant = 'surface',
  size = SIZE.touch,
}: {
  icon: LucideIcon;
  label: string; // accesibilidad
  onPress?: () => void;
  variant?: 'surface' | 'alt' | 'primary';
  size?: number;
}) {
  const { c } = useUI();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.center,
        {
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: size >= 44 ? R.button : R.icon,
          backgroundColor: primary ? c.primary : variant === 'alt' ? c.surfaceAlt : c.surface,
          borderWidth: primary || variant === 'alt' ? 0 : 1,
          borderColor: c.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Icon size={20} color={primary ? c.onPrimary : c.text} strokeWidth={primary ? 2.2 : STROKE} />
    </Pressable>
  );
}

/** Acción rápida de Resumen: cuadro de 52 con ícono y texto debajo. */
export function QuickAction({
  icon: Icon,
  label,
  primary,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  primary?: boolean;
  onPress?: () => void;
}) {
  const { c } = useUI();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.center,
              {
                width: SIZE.quick,
                height: SIZE.quick,
                borderRadius: R.quick,
                backgroundColor: primary ? c.primary : c.surfaceAlt,
                borderWidth: primary ? 0 : 1,
                borderColor: c.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Icon size={primary ? 22 : 20} color={primary ? c.onPrimary : c.text} strokeWidth={primary ? 2.2 : STROKE} />
          </View>
          <Text style={[T.quickLabel, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** Fila de 4 acciones rápidas. */
export function QuickActionRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{children}</View>;
}

/* ───────────────────────── Fichas, etiquetas y filtros ───────────────────────── */

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={() => {
        hapticSelection();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{
        minHeight: SIZE.chip,
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: R.pill,
        justifyContent: 'center',
        backgroundColor: active ? c.chipActiveBg : c.surface,
        borderWidth: active ? 0 : 1,
        borderColor: c.border,
      }}
    >
      <Text style={{ fontFamily: active ? F.semibold : F.medium, fontSize: 13, color: active ? c.chipActiveText : c.text }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Fila horizontal de chips con scroll (filtros de movimientos). */
export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -S.screenX, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: S.screenX }}
    >
      {children}
    </ScrollView>
  );
}

/** Etiqueta pequeña: "PRINCIPAL", "27% · Moderado", "1º A PAGAR". */
export function Badge({ label, tone = 'primary' }: { label: string; tone?: Tone }) {
  const { c } = useUI();
  const t = toneColors(c, tone);
  return (
    <View style={{ backgroundColor: t.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' }}>
      <Text style={[T.badge, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

/** Pestañas segmentadas ("Gráficas | Presupuestos | Runway"). */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  activeTone,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  activeTone?: Tone; // en Nuevo movimiento: 'danger' para Gasto, 'primary' para Ingreso
}) {
  const { c } = useUI();
  return (
    <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: R.button, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
      {options.map((o) => {
        const active = o.key === value;
        const tone = activeTone ? toneColors(c, activeTone) : null;
        return (
          <Pressable
            key={o.key}
            onPress={() => {
              hapticSelection();
              onChange(o.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.center,
              {
                flex: 1,
                minHeight: SIZE.segmented,
                paddingHorizontal: 6,
                paddingVertical: 6,
                borderRadius: 10,
                backgroundColor: active ? (tone ? tone.bg : c.chipActiveBg) : 'transparent',
              },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                fontFamily: active ? (tone ? F.bold : F.semibold) : F.medium,
                fontSize: options.length > 3 ? 12 : 13,
                color: active ? (tone ? tone.fg : c.chipActiveText) : c.textSecondary,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────────────────────── Datos ───────────────────────── */

/** Recuadro pequeño de dato: "Mis ahorros $2,950". Úsalo dentro de StatRow. */
export function StatTile({
  label,
  value,
  valueColor,
  labelIcon: LabelIcon,
  hint,
  onPress,
  large,
}: {
  label: string;
  value: string;
  valueColor?: string;
  labelIcon?: LucideIcon;
  hint?: string; // línea extra debajo ("2 personas")
  onPress?: () => void;
  large?: boolean; // montos de 20 (Préstamos)
}) {
  const { c } = useUI();
  const body = (
    <>
      <View style={[styles.row, { gap: 4 }]}>
        <Text
          style={[large ? T.captionStrong : T.tileLabel, { color: c.textSecondary, fontFamily: F.medium, flexShrink: 1 }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {label}
        </Text>
        {LabelIcon ? <LabelIcon size={13} color={c.textSecondary} strokeWidth={STROKE} /> : null}
      </View>
      <Text style={[large ? T.amountM : T.amountTile, { color: valueColor ?? c.text, marginTop: 6 }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? <Text style={[T.caption, { color: c.textSecondary, marginTop: 2 }]}>{hint}</Text> : null}
    </>
  );
  const box: ViewStyle = { flex: 1, minWidth: 0, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: R.tile, padding: large ? 14 : 12 };
  return onPress ? (
    <Pressable onPress={onPress} style={box} accessibilityRole="button">
      {body}
    </Pressable>
  ) : (
    <View style={box}>{body}</View>
  );
}

export function StatRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: S.tileGap }}>{children}</View>;
}

/** Barra de progreso. markers = posiciones 0..1 de rayitas (10% y 30% de crédito). */
export function ProgressBar({
  value,
  color,
  deep,
  markers,
}: {
  value: number; // 0..1
  color?: string;
  deep?: boolean; // usar sobre tarjeta surfaceAlt
  markers?: { at: number; color?: string }[];
}) {
  const { c } = useUI();
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={{ height: SIZE.progress, borderRadius: R.pill, backgroundColor: deep ? c.trackDeep : c.track }}>
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: R.pill, backgroundColor: color ?? c.primary }} />
      {markers?.map((m, i) => (
        <View key={i} style={{ position: 'absolute', left: `${m.at * 100}%`, top: -3, width: 2, height: 14, backgroundColor: m.color ?? c.textMuted }} />
      ))}
    </View>
  );
}

/** Barra por segmentos (cuotas pagadas: 4 de 6). */
export function SegmentBar({ total, done }: { total: number; done: number }) {
  const { c } = useUI();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: Math.max(1, total) }).map((_, i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < done ? c.primary : c.border }} />
      ))}
    </View>
  );
}

/** Línea de detalle con dos textos a los lados ("Corte: día 12 … Pagar antes del 7 ene"). */
export function MetaRow({ left, right }: { left: React.ReactNode; right?: React.ReactNode }) {
  const { c } = useUI();
  return (
    <View style={[styles.rowBetween, { gap: 8 }]}>
      <Text style={[T.caption, { color: c.textSecondary, flex: 1 }]}>{left}</Text>
      {right ? <Text style={[T.caption, { color: c.textSecondary, flexShrink: 0 }]}>{right}</Text> : null}
    </View>
  );
}

/** Texto resaltado dentro de MetaRow: <Strong>7 ene</Strong> */
export function Strong({ children, num, color }: { children: React.ReactNode; num?: boolean; color?: string }) {
  const { c } = useUI();
  return <Text style={{ fontFamily: num ? F.num : F.semibold, color: color ?? c.text }}>{children}</Text>;
}

/* ───────────────────────── Listas ───────────────────────── */

/** Cuadro de 40 con ícono o letra, con fondo del tono. */
/**
 * Cuadro de 40 con ícono o letra, con fondo suave.
 * - Con `tone` usa los colores del diseño.
 * - Con `color` (categorías que eligió el usuario, ej. cat.color) usa ese color y su fondo al 18%.
 * - Con `node` pinta lo que le pases (ej. <Ionicons name={cat.icon} size={20} color={cat.color} />).
 */
export function IconTile({
  icon: Icon,
  letter,
  node,
  tone = 'neutral',
  color,
  size = SIZE.iconTile,
}: {
  icon?: LucideIcon;
  letter?: string;
  node?: React.ReactNode;
  tone?: Tone;
  color?: string; // hex de 6 dígitos
  size?: number;
}) {
  const { c } = useUI();
  const t = toneColors(c, tone);
  const fg = color ?? (tone === 'neutral' ? c.text : t.fg);
  const bg = color && /^#[0-9a-f]{6}$/i.test(color) ? `${color}2E` : t.bg;
  return (
    <View style={[styles.center, { width: size, height: size, borderRadius: size <= 36 ? R.iconSm : R.icon, backgroundColor: bg }]}>
      {node ??
        (Icon ? (
          <Icon size={size <= 36 ? 18 : 20} color={fg} strokeWidth={STROKE} />
        ) : (
          <Text style={{ fontFamily: F.numBold, fontSize: 15, color: fg }}>{letter}</Text>
        ))}
    </View>
  );
}

/** Contenedor de filas con separadores (Cuentas, Movimientos, Ajustes). */
export function ListGroup({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useUI();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: R.card, paddingHorizontal: S.listPadX }, style]}>
      {items.map((child, i) => (
        <View key={i} style={i < items.length - 1 ? { borderBottomWidth: 1, borderBottomColor: c.divider } : null}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Fila de lista: ícono, título, subtítulo y algo a la derecha (monto o flecha). */
export function ListRow({
  left,
  title,
  titleAccessory,
  titleLines = 1,
  subtitle,
  subtitleColor,
  subtitleAccessory,
  right,
  chevron,
  onPress,
  onLongPress,
  minHeight = 64,
}: {
  left?: React.ReactNode;
  title: string;
  titleAccessory?: React.ReactNode;
  titleLines?: number;
  subtitle?: string;
  subtitleColor?: string;
  subtitleAccessory?: React.ReactNode; // ej. <Badge label="PRINCIPAL" />
  right?: React.ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  minHeight?: number;
}) {
  const { c } = useUI();
  const inner = (
    <View style={[styles.row, { gap: 12, minHeight, paddingVertical: 10 }]}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={[styles.row, { gap: 6 }]}>
          <Text style={[T.rowTitle, { color: c.text, flexShrink: 1 }]} numberOfLines={titleLines}>
            {title}
          </Text>
          {titleAccessory}
        </View>
        {subtitle || subtitleAccessory ? (
          <View style={[styles.row, { gap: 6, marginTop: 1 }]}>
            {subtitle ? (
              <Text style={[T.caption, { color: subtitleColor ?? c.textSecondary, flexShrink: 1 }]} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
            {subtitleAccessory}
          </View>
        ) : null}
      </View>
      {right}
      {chevron ? <ChevronRight size={18} color={c.textMuted} strokeWidth={STROKE} /> : null}
    </View>
  );
  return onPress || onLongPress ? (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {inner}
    </Pressable>
  ) : (
    inner
  );
}

/** Encabezado de día dentro de la lista de movimientos: "HOY … −$58.20". */
export function DayHeader({ label, total, positive }: { label: string; total: string; positive?: boolean }) {
  const { c } = useUI();
  return (
    <View style={[styles.rowBetween, { paddingTop: 10, paddingBottom: 4 }]}>
      <Text style={[T.captionStrong, { color: c.textMuted }]}>{label.toUpperCase()}</Text>
      <Text style={[T.amountSmall, { color: positive ? c.primary : c.textMuted }]}>{total}</Text>
    </View>
  );
}

/** Interruptor exacto del diseño (48 × 28). */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={() => {
        hapticSelection();
        onChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={8}
      style={{ width: 48, height: 28, borderRadius: R.pill, backgroundColor: value ? c.primary : c.border, justifyContent: 'center', paddingHorizontal: 3 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: value ? c.onPrimary : c.toggleOffKnob,
          alignSelf: value ? 'flex-end' : 'flex-start',
        }}
      />
    </Pressable>
  );
}

/** Fila de Ajustes: ícono de 36, título, subtítulo y control a la derecha. */
export function SettingRow({
  icon,
  tone = 'neutral',
  title,
  subtitle,
  subtitleColor,
  value,
  right,
  chevron,
  onPress,
  danger,
}: {
  icon?: LucideIcon;
  tone?: Tone;
  title: string;
  subtitle?: string;
  subtitleColor?: string;
  value?: string; // texto gris a la derecha ("USD · COP")
  right?: React.ReactNode; // <Toggle/>
  chevron?: boolean;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { c } = useUI();
  const inner = (
    <View style={[styles.row, { gap: 12, minHeight: 60 }]}>
      {icon ? <IconTile icon={icon} tone={tone} size={SIZE.settingTile} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[T.rowTitleRegular, { color: danger ? c.danger : c.text }]}>{title}</Text>
        {subtitle ? <Text style={[T.caption, { color: subtitleColor ?? c.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {value ? <Text style={[T.label, { fontFamily: F.regular, color: c.textSecondary }]}>{value}</Text> : null}
      {right}
      {chevron ? <ChevronRight size={18} color={c.textMuted} strokeWidth={STROKE} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {inner}
    </Pressable>
  ) : (
    inner
  );
}

/* ───────────────────────── Entradas ───────────────────────── */

export function SearchField(props: TextInputProps) {
  const { c } = useUI();
  return (
    <View style={[styles.row, { gap: 10, height: SIZE.input, paddingHorizontal: 14, borderRadius: R.button, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }]}>
      <Search size={18} color={c.textSecondary} strokeWidth={STROKE} />
      <TextInput
        placeholderTextColor={c.textSecondary}
        {...props}
        style={[{ flex: 1, fontFamily: F.regular, fontSize: 14, color: c.text, paddingVertical: 0 }, props.style]}
      />
    </View>
  );
}

/** Fila de formulario dentro de un ListGroup: rótulo de 64 px + contenido. */
export function FormRow({ label, labelWidth = 64, children }: { label: string; labelWidth?: number; children: React.ReactNode }) {
  const { c } = useUI();
  return (
    <View style={[styles.row, { gap: 12, minHeight: 56 }]}>
      <Text style={[T.label, { fontFamily: F.regular, color: c.textSecondary, width: labelWidth }]}>{label}</Text>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

export function FormInput(props: TextInputProps) {
  const { c } = useUI();
  return (
    <TextInput
      placeholderTextColor={c.textMuted}
      {...props}
      style={[{ fontFamily: F.regular, fontSize: 15, color: c.text, paddingVertical: 0 }, props.style]}
    />
  );
}

/** Opción de categoría en cuadrícula (Nuevo movimiento). Úsala dentro de una fila de 4. */
export function CategoryOption({
  icon: Icon,
  label,
  selected,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[
        styles.center,
        {
          flex: 1,
          height: 68,
          gap: 6,
          borderRadius: 16,
          backgroundColor: selected ? c.primarySoft : c.surfaceAlt,
          borderWidth: selected ? 1.5 : 1,
          borderColor: selected ? c.primary : c.border,
        },
      ]}
    >
      <Icon size={20} color={selected ? c.primary : c.text} strokeWidth={STROKE} />
      <Text style={{ fontFamily: selected ? F.semibold : F.medium, fontSize: 12, color: c.text }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Opción grande seleccionable (Bola de nieve / Avalancha). */
export function ChoiceCard({
  title,
  subtitle,
  selected,
  onPress,
}: {
  title: string;
  subtitle: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={{
        flex: 1,
        padding: 12,
        borderRadius: 16,
        backgroundColor: selected ? c.primarySoft : c.surfaceAlt,
        borderWidth: selected ? 1.5 : 1,
        borderColor: selected ? c.primary : c.border,
      }}
    >
      <Text style={[T.bodyStrong, { color: c.text }]}>{title}</Text>
      <Text style={[T.caption, { color: c.textSecondary, marginTop: 2 }]}>{subtitle}</Text>
    </Pressable>
  );
}

/** Marca de verificación para usar en botones o listas. */
export const CheckIcon = Check;

/* ───────────────────────── Variantes y piezas auxiliares del sistema ───────────────────────── */

/** Avatar circular de perfil con imagen o inicial. */
export function Avatar({
  uri,
  initial,
  size = SIZE.avatar,
}: {
  uri?: string | null;
  initial: string;
  size?: number;
}) {
  const { c } = useUI();
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.primary,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: F.numBold,
          fontSize: size >= 50 ? 20 : 17,
          color: c.onPrimary,
        }}
      >
        {initial}
      </Text>
    </View>
  );
}

/** Línea divisoria del sistema entre filas. */
export function Divider() {
  const { c } = useUI();
  return <View style={{ height: 1, backgroundColor: c.divider }} />;
}

/** Espaciado interno de Screen para listas (FlatList / SectionList) sin padding suelto en pantallas. */
export function useScreenContainerStyle(gap: number = S.sectionTight): ViewStyle {
  return {
    paddingTop: S.screenTop,
    paddingHorizontal: S.screenX,
    paddingBottom: 32,
    gap,
  };
}

/** Encabezado de grupo de día dentro de SectionList con bordes de Card. */
export function DayGroupHeaderCard({
  label,
  total,
  positive,
}: {
  label: string;
  total: string;
  positive?: boolean;
}) {
  const { c } = useUI();
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderTopLeftRadius: R.card,
        borderTopRightRadius: R.card,
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: c.border,
        paddingHorizontal: S.listPadX,
        paddingTop: 6,
      }}
    >
      <DayHeader label={label} total={total} positive={positive} />
    </View>
  );
}

/** Fila de item dentro de SectionList con bordes laterales/inferiores de Card. */
export function DayGroupItemCard({
  children,
  last,
}: {
  children: React.ReactNode;
  last?: boolean;
}) {
  const { c } = useUI();
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderBottomWidth: last ? 1 : 0,
        borderBottomLeftRadius: last ? R.card : 0,
        borderBottomRightRadius: last ? R.card : 0,
        borderColor: c.border,
        paddingHorizontal: S.listPadX,
        paddingBottom: last ? 6 : 0,
        marginBottom: last ? S.rowGap : 0,
      }}
    >
      {children}
      {!last ? <Divider /> : null}
    </View>
  );
}

/** Selector de mes (< Diciembre 2026 >). */
export function MonthStepper({
  label,
  onPrev,
  onNext,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { c } = useUI();
  return (
    <View style={styles.rowBetween}>
      <IconButton icon={ChevronLeft} label="Mes anterior" onPress={onPrev} />
      <Text style={[T.cardTitle, { color: c.text }]}>{label}</Text>
      <IconButton icon={ChevronRight} label="Mes siguiente" onPress={onNext} />
    </View>
  );
}

/** Tarjeta de estado vacío estándar. */
export function EmptyStateCard({
  icon,
  title,
  subtitle,
  tone = 'info',
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  tone?: Tone;
}) {
  const { c } = useUI();
  return (
    <Card style={{ alignItems: 'center', gap: 8, padding: 24 }}>
      <IconTile icon={icon} tone={tone} />
      <Text style={[T.cardTitle, { color: c.text, textAlign: 'center' }]}>{title}</Text>
      {subtitle ? (
        <Text style={[T.caption, { color: c.textSecondary, textAlign: 'center' }]}>{subtitle}</Text>
      ) : null}
    </Card>
  );
}

/** Fila interactiva de opción en hojas inferiores (monedas, acciones, calendarios). */
export function OptionRow({
  left,
  title,
  subtitle,
  right,
  selected,
  danger,
  onPress,
}: {
  left?: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  selected?: boolean;
  danger?: boolean;
  onPress?: () => void;
}) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        {
          gap: 12,
          minHeight: 52,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: R.button,
          backgroundColor: selected ? c.primarySoft : danger ? c.dangerSoft : c.surfaceAlt,
          borderWidth: selected ? 1.5 : 1,
          borderColor: selected ? c.primary : danger ? c.dangerSoft : c.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.rowTitle, { color: danger ? c.danger : c.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[T.caption, { color: c.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

/** Caja de alerta o nota informativa dentro de hojas o pantallas. */
export function BannerBox({
  title,
  subtitle,
  tone = 'info',
  icon,
  right,
  onPress,
}: {
  title: string;
  subtitle?: string;
  tone?: Tone;
  icon?: LucideIcon;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const { c } = useUI();
  const t = toneColors(c, tone);
  const content = (
    <View
      style={[
        styles.row,
        {
          gap: 12,
          padding: S.cardPad,
          borderRadius: R.card,
          backgroundColor: t.bg,
          borderWidth: 1,
          borderColor: t.fg,
        },
      ]}
    >
      {icon ? <IconTile icon={icon} tone={tone} size={SIZE.settingTile} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.bodyStrong, { color: t.fg }]}>{title}</Text>
        {subtitle ? <Text style={[T.caption, { color: c.textSecondary, marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button">
      {content}
    </Pressable>
  ) : (
    content
  );
}

/** Fila horizontal genérica con gap del sistema (para pantallas sin estilos sueltos). */
export function Row({
  children,
  gap = S.tileGap,
  between,
  wrap,
}: {
  children: React.ReactNode;
  gap?: number;
  between?: boolean;
  wrap?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: between ? 'space-between' : 'flex-start',
        flexWrap: wrap ? 'wrap' : 'nowrap',
        gap,
      }}
    >
      {children}
    </View>
  );
}

/** Columna genérica con gap del sistema. */
export function Stack({
  children,
  gap = S.headerGap,
  flex,
}: {
  children: React.ReactNode;
  gap?: number;
  flex?: boolean;
}) {
  return <View style={[{ gap }, flex ? { flex: 1, minWidth: 0 } : null]}>{children}</View>;
}

/** Lista de puntos de color para formularios de categorías/cuentas/metas. */
export function ColorSwatchRow({
  colors: palette,
  selected,
  onSelect,
}: {
  colors: readonly string[];
  selected: string;
  onSelect: (color: string) => void;
}) {
  const { c } = useUI();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -S.screenX, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: S.screenX }}
    >
      {palette.map((col) => {
        const active = selected === col;
        return (
          <Pressable
            key={col}
            onPress={() => onSelect(col)}
            accessibilityRole="button"
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: col,
              borderWidth: active ? 3 : 0,
              borderColor: c.text,
            }}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
