/**
 * Perk Wallet — bloques completos de cada pantalla, tal como están en el diseño.
 * Reciben datos ya calculados y textos ya formateados (formatMoney); no tocan la base de datos.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Check, ChevronDown, ChevronRight, Clock, Ellipsis, EyeOff, TrendingUp, X, type LucideIcon } from 'lucide-react-native';
import { F, R, S, T, toneColors, useUI, type Tone } from './theme';
import { Badge, Button, Card, IconButton, IconTile, LinkText, MetaRow, ProgressBar, SegmentBar, Strong } from './components';
import { useAppearance } from './appearance';

const STROKE = 1.8;

/* ───────────── Resumen ───────────── */

/** Tarjeta grande de saldo con acciones rápidas adentro. */
export function BalanceCard({
  label = 'Saldo disponible',
  labelAccessory,
  currency,
  onPressCurrency,
  amount,
  trend,
  actions,
}: {
  label?: string;
  labelAccessory?: React.ReactNode; // <PrivacyEye /> del modo privado
  currency: string;
  onPressCurrency?: () => void;
  amount: React.ReactNode; // <HeroAmount formatted="$4,218.36" />
  trend?: { text: string; positive: boolean }; // "+$312.40 este mes"
  actions: React.ReactNode; // <QuickActionRow>…</QuickActionRow>
}) {
  const { c } = useUI();
  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: R.hero, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[T.label, { color: c.textSecondary }]}>{label}</Text>
          {labelAccessory}
        </View>
        <Pressable
          onPress={onPressCurrency}
          accessibilityRole="button"
          accessibilityLabel={`Moneda ${currency}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.pill, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border }}
        >
          <Text style={{ fontFamily: F.semibold, fontSize: 12, color: c.text }}>{currency}</Text>
          <ChevronDown size={14} color={c.text} strokeWidth={STROKE} />
        </Pressable>
      </View>
      <View>
        {amount}
        {trend ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
            <TrendingUp
              size={16}
              color={trend.positive ? c.primary : c.danger}
              strokeWidth={STROKE}
              style={trend.positive ? undefined : { transform: [{ scaleY: -1 }] }}
            />
            <Text style={{ fontFamily: F.semibold, fontSize: 13, color: trend.positive ? c.primary : c.danger }}>{trend.text}</Text>
          </View>
        ) : null}
      </View>
      {actions}
    </View>
  );
}

/** Recurrente por confirmar: ícono, nombre, cuenta, monto y 3 botones. */
export function PendingCard({
  tile,
  title,
  subtitle,
  amount,
  income,
  onConfirm,
  onPostpone,
  onMore,
}: {
  tile: React.ReactNode; // <IconTile letter="N" tone="danger" />
  title: string;
  subtitle: string; // "Chase Checking · vence hoy"
  amount: string; // ya formateado sin signo
  income?: boolean;
  onConfirm: () => void;
  onPostpone: () => void;
  onMore: () => void; // abre menú: +3 días, +7 días, Omitir
}) {
  const { c } = useUI();
  return (
    <Card padding={14} style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {tile}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.rowTitle, { color: c.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[T.caption, { color: c.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <Text style={[T.amountTile, { color: income ? c.primary : c.danger }]}>
          {income ? '+' : '−'}
          {amount}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Confirmar" icon={Check} onPress={onConfirm} flex />
        <Button label="Posponer" icon={Clock} variant="secondary" onPress={onPostpone} flex />
        <IconButton icon={Ellipsis} label="Más opciones" variant="alt" onPress={onMore} />
      </View>
    </Card>
  );
}

/** Tarjeta de Runway: días que alcanza el dinero. */
export function RunwayCard({
  days,
  progress,
  dailySafe,
  nextPaycheck,
  onDetail,
  onAddIncome,
}: {
  days: number;
  progress: number; // 0..1
  dailySafe: string; // "$42"
  nextPaycheck?: string; // "31 dic"
  onDetail?: () => void;
  onAddIncome?: () => void;
}) {
  const { c } = useUI();
  const tone = days < 7 ? c.danger : days < 15 ? c.warning : c.primary;
  const durationText =
    days > 365 ? 'más de 1 año' : days > 90 ? 'más de 3 meses' : `${days} días`;
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text style={[T.caption, { fontFamily: F.medium, color: c.textSecondary }]}>Runway</Text>
          <Text style={[T.section, { color: c.text, marginTop: 2 }]}>
            Te alcanza para <Text style={{ fontFamily: F.num, color: tone }}>{durationText}</Text>
          </Text>
        </View>
        {onDetail ? <LinkText label="Detalle" onPress={onDetail} /> : null}
      </View>
      <ProgressBar value={progress} color={tone} />
      <MetaRow
        left={
          <>
            Gasto diario seguro <Strong num>{dailySafe}</Strong>
          </>
        }
        right={
          nextPaycheck ? (
            `Próximo cheque: ${nextPaycheck}`
          ) : onAddIncome ? (
            <Text style={[T.caption, { color: c.textSecondary }]}>
              Sin ingreso programado ·{' '}
              <Text style={[T.link, { color: c.primary }]} onPress={onAddIncome}>
                Agregar
              </Text>
            </Text>
          ) : (
            'Sin ingreso programado'
          )
        }
      />
    </Card>
  );
}

/** Movimiento dentro de la lista agrupada por día. */
export function TransactionItem({
  icon,
  letter,
  tone = 'neutral',
  tile,
  title,
  subtitle,
  amount,
  kind,
  onPress,
}: {
  icon?: LucideIcon;
  letter?: string;
  tone?: Tone;
  tile?: React.ReactNode; // para íconos de categoría: <IconTile color={cat.color} node={<Ionicons …/>} />
  title: string;
  subtitle: string; // "Hormiga · Capital One"
  amount: string; // sin signo
  kind: 'expense' | 'income' | 'transfer';
  onPress?: () => void;
}) {
  const { c } = useUI();
  const color = kind === 'income' ? c.primary : c.text;
  const masked = amount.startsWith('•');
  const sign = masked ? '' : kind === 'income' ? '+' : kind === 'expense' ? '−' : '';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
      {tile ?? <IconTile icon={icon} letter={letter} tone={tone} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.rowTitle, { color: c.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[T.caption, { color: c.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Text style={[T.amountRow, { color }]}>
        {sign}
        {amount}
      </Text>
    </Pressable>
  );
}

/* ───────────── Bancos ───────────── */

export function utilizationTone(ratio: number): { tone: Tone; label: string } {
  if (ratio < 0.1) return { tone: 'primary', label: 'Óptimo' };
  if (ratio < 0.3) return { tone: 'warning', label: 'Moderado' };
  return { tone: 'danger', label: 'Alto' };
}

/**
 * Fondo de "Diseños de tarjeta" (perk de nivel 6). Se pinta detrás del contenido de la tarjeta.
 * 'normal' no dibuja nada.
 */
export function CardSkinBackground({ radius = R.cardLg }: { radius?: number }) {
  const { c } = useUI();
  const { appearance } = useAppearance();
  const gid = `cardSkin${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (!appearance.gameEnabled || appearance.cardSkin === 'normal') return null;
  const metal = appearance.cardSkin === 'metal';
  const stops = metal
    ? [c.surfaceAlt, c.border, c.surface, c.border]
    : [c.primarySoft, c.surface, c.surface, c.infoSoft];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius, overflow: 'hidden' }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={stops[0]} />
            <Stop offset={metal ? '0.35' : '0.55'} stopColor={stops[1]} />
            <Stop offset={metal ? '0.6' : '0.8'} stopColor={stops[2]} />
            <Stop offset="1" stopColor={stops[3]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gid})`} />
      </Svg>
    </View>
  );
}

/** Tarjeta de crédito con barra de uso y marcas en 10% y 30%. */
export function CreditCardItem({
  name,
  last4,
  used,
  limit,
  ratio,
  cutDay,
  dueDate,
  highlighted,
  note,
  onPress,
  onLongPress,
  onMenuPress,
}: {
  name: string;
  last4: string;
  used: string; // "$820"
  limit: string; // "$3,000"
  ratio: number; // 0..1
  cutDay: number | string;
  dueDate: string; // "7 ene"
  highlighted?: boolean; // la que vence primero va con fondo surfaceAlt
  note?: React.ReactNode; // <PayBeforeCutNote … /> (pago antes del corte)
  onPress?: () => void;
  onLongPress?: () => void;
  onMenuPress?: () => void;
}) {
  const { c } = useUI();
  const u = utilizationTone(ratio);
  const fg = toneColors(c, u.tone).fg;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button">
      <Card alt={highlighted} radius={R.cardLg} style={{ gap: 12, overflow: 'hidden' }}>
        <CardSkinBackground />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.cardTitle, { color: c.text }]} numberOfLines={1}>{name}</Text>
            <Text style={{ fontFamily: F.num, fontSize: 12, letterSpacing: 1, color: c.textSecondary }}>•••• {last4}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Badge label={`${Math.round(ratio * 100)}% · ${u.label}`} tone={u.tone} />
            {onMenuPress ? (
              <IconButton icon={Ellipsis} label="Opciones" variant="alt" size={32} onPress={onMenuPress} />
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text style={[T.amountL, { color: c.text }]}>{used}</Text>
          <Text style={{ fontFamily: F.num, fontSize: 13, color: c.textSecondary }}>de {limit}</Text>
        </View>
        <ProgressBar
          value={ratio}
          color={fg}
          deep
          markers={[
            { at: 0.1, color: c.primary },
            { at: 0.3, color: c.textMuted },
          ]}
        />
        <MetaRow
          left={`Corte: día ${cutDay}`}
          right={
            <>
              Pagar antes del <Strong>{dueDate}</Strong>
            </>
          }
        />
        {note}
      </Card>
    </Pressable>
  );
}

/** Fila plegada de "Dinero ajeno" al final de Bancos. */
export function OtherMoneyRow({ count, hidden, onPress }: { count: number; hidden: boolean; onPress: () => void }) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.card, borderWidth: 1, borderStyle: 'dashed', borderColor: c.otherMoneyBorder, backgroundColor: c.otherMoneyBg }}
    >
      <IconTile icon={EyeOff} tone="warning" />
      <View style={{ flex: 1 }}>
        <Text style={[T.rowTitle, { color: c.text }]}>Dinero ajeno</Text>
        <Text style={[T.caption, { color: c.textSecondary }]}>
          {count} {count === 1 ? 'cuenta' : 'cuentas'} · {hidden ? 'oculto' : 'visible'} · no suma a tu saldo
        </Text>
      </View>
      <ChevronRight size={20} color={c.textSecondary} strokeWidth={STROKE} />
    </Pressable>
  );
}

/* ───────────── Presupuesto ───────────── */

export type DonutSlice = { label: string; value: number; color: string; amount: string };

/** Dona de 168 px con total al centro + leyenda con %, igual al diseño. */
export function DonutWithLegend({ slices, total, title = 'Gastos por categoría' }: { slices: DonutSlice[]; total: string; title?: string }) {
  const { c } = useUI();
  const size = 168;
  const r = 60;
  const circ = 2 * Math.PI * r;
  const sum = slices.reduce((a, s) => a + s.value, 0) || 1;
  const gap = slices.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <Card padding={18} radius={R.panel} style={{ gap: 18 }}>
      <Text style={[T.cardTitle, { color: c.text }]}>{title}</Text>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: size, height: size }}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
              {slices.length === 0 ? (
                <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.track} strokeWidth={18} fill="none" />
              ) : (
                slices.map((s, i) => {
                  const len = (s.value / sum) * circ;
                  const el = (
                    <Circle
                      key={i}
                      cx={size / 2}
                      cy={size / 2}
                      r={r}
                      stroke={s.color}
                      strokeWidth={18}
                      fill="none"
                      strokeDasharray={`${Math.max(0, len - gap)} ${circ}`}
                      strokeDashoffset={-offset}
                    />
                  );
                  offset += len;
                  return el;
                })
              )}
            </G>
          </Svg>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={[T.tileLabel, { color: c.textSecondary }]}>Total</Text>
            <Text style={{ fontFamily: F.num, fontSize: 22, color: c.text }}>{total}</Text>
          </View>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {slices.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} />
            <Text style={[T.body, { color: c.text, flex: 1 }]} numberOfLines={1}>
              {s.label}
            </Text>
            <Text style={{ fontFamily: F.num, fontSize: 14, color: c.textSecondary, width: 44, textAlign: 'right' }}>{Math.round((s.value / sum) * 100)}%</Text>
            <Text style={{ fontFamily: F.num, fontSize: 14, color: c.text, width: 72, textAlign: 'right' }}>{s.amount}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Colores fijos de la dona, en orden. */
export function useDonutColors() {
  const { c } = useUI();
  return [c.info, c.primary, c.warning, c.danger, c.textMuted, c.violet, c.pink];
}

/** Límite mensual de una categoría con barra y mensaje. Varios van dentro de una Card con gap 16. */
export function BudgetLimitRow({ name, spent, limit, ratio, remaining }: { name: string; spent: string; limit: string; ratio: number; remaining: string }) {
  const { c } = useUI();
  const over = ratio > 1;
  const color = over ? c.danger : ratio >= 0.75 ? c.warning : c.primary;
  const msg = over ? `Te pasaste por ${remaining}` : ratio >= 0.75 ? `Quedan ${remaining} · ${Math.round(ratio * 100)}% usado` : `Quedan ${remaining}`;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[T.bodyStrong, { color: c.text }]}>{name}</Text>
        <Text style={{ fontFamily: F.num, fontSize: 14, color: c.textSecondary }}>
          <Text style={{ color: c.text }}>{spent}</Text> / {limit}
        </Text>
      </View>
      <ProgressBar value={Math.min(1, ratio)} color={color} />
      <Text style={[T.caption, { color: over || ratio >= 0.75 ? color : c.textSecondary }]}>{msg}</Text>
    </View>
  );
}

/* ───────────── Control ───────────── */

/** Plan de cuotas (Affirm, Klarna…). */
export function InstallmentCard({
  tile,
  title,
  subtitle,
  total,
  paid,
  remaining,
  nextDate,
  nextAmount,
  first,
  overdue,
  note,
  onPress,
}: {
  tile: React.ReactNode;
  title: string;
  subtitle: string; // "Affirm · mensual · 0% APR"
  total: number;
  paid: number;
  remaining: string;
  nextDate: string;
  nextAmount: string;
  first?: boolean; // el que la estrategia elige pagar primero
  overdue?: boolean;
  note?: string;
  onPress?: () => void;
}) {
  const { c } = useUI();
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {tile}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.rowTitle, { color: c.text }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[T.caption, { color: c.textSecondary }]} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          {overdue ? (
            <Badge label="Atrasada" tone="danger" />
          ) : first ? (
            <Badge label="1º A PAGAR" tone="primary" />
          ) : null}
        </View>
        <SegmentBar total={total} done={paid} />
        <MetaRow
          left={
            <>
              {paid} de {total} pagadas · faltan <Strong num>{remaining}</Strong>
            </>
          }
          right={
            <>
              Próxima: <Strong>{nextDate}</Strong> · <Strong num>{nextAmount}</Strong>
            </>
          }
        />
        {note ? (
          <Text style={[T.caption, { color: c.textSecondary }]}>{note}</Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

/* ───────────── Hoja inferior (Nuevo movimiento y otros formularios) ───────────── */

export function BottomSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode; // botón grande "Guardar gasto"
}) {
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<React.ComponentRef<typeof View>>(null);
  const scrollYRef = useRef(0);
  const viewportHRef = useRef(0);

  const scrollFocusedIntoView = () => {
    const focused = (TextInput.State as any)?.currentlyFocusedInput?.();
    if (!focused || !contentRef.current || !scrollRef.current) return;
    if (typeof focused.measureLayout !== 'function') return;
    focused.measureLayout(
      contentRef.current,
      (_x: number, y: number, _w: number, h: number) => {
        const visibleH = viewportHRef.current;
        if (visibleH <= 0) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
          return;
        }
        const top = scrollYRef.current;
        const bottom = top + visibleH;
        if (y + h + 16 > bottom) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y + h - visibleH + 24), animated: true });
        } else if (y < top) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
        }
      },
      () => {}
    );
  };

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
      setTimeout(scrollFocusedIntoView, 60);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const maxSheetHeight =
    keyboardHeight > 0
      ? Math.max(220, screenHeight - keyboardHeight - Math.max(insets.top, 24))
      : Math.round(screenHeight * 0.88);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: keyboardHeight }}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: c.sheetBackdrop }]}
          onPress={onClose}
          accessibilityLabel="Cerrar"
        />
        <View
          style={{
            maxHeight: maxSheetHeight,
            backgroundColor: c.surface,
            borderTopLeftRadius: R.hero,
            borderTopRightRadius: R.hero,
            borderTopWidth: 1,
            borderColor: c.border,
            paddingTop: 10,
            paddingHorizontal: S.screenX,
            paddingBottom: keyboardHeight > 0 ? 12 : Math.max(insets.bottom, 16) + 12,
          }}
        >
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: c.handle, marginBottom: 18 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[T.sheetTitle, { color: c.text }]}>{title}</Text>
              {subtitle ? (
                <Text style={[T.caption, { color: c.textSecondary, marginTop: 2 }]} numberOfLines={2}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <IconButton icon={X} label="Cerrar" variant="alt" size={40} onPress={onClose} />
          </View>
          <ScrollView
            ref={scrollRef}
            style={{ flexShrink: 1 }}
            onLayout={(e) => {
              viewportHRef.current = e.nativeEvent.layout.height;
            }}
            onScroll={(e) => {
              scrollYRef.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 18 }}
          >
            <View
              ref={contentRef}
              collapsable={false}
              onFocusCapture={() => {
                setTimeout(scrollFocusedIntoView, 80);
              }}
              style={{ gap: 18 }}
            >
              {children}
            </View>
          </ScrollView>
          {footer}
        </View>
      </View>
    </Modal>
  );
}

/** Monto grande del formulario: "$24.50" con el signo atenuado. */
export function AmountDisplay({ value, currency, color }: { value: string; currency: string; color?: string }) {
  const { c } = useUI();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 4 }}>
      <Text style={{ fontFamily: F.num, fontSize: 52, lineHeight: 58, letterSpacing: -2, color: color ?? c.text }} numberOfLines={1} adjustsFontSizeToFit>
        <Text style={{ color: c.textMuted }}>$</Text>
        {value || '0'}
      </Text>
      <Text style={[T.label, { fontFamily: F.regular, color: c.textSecondary, marginTop: 6 }]}>{currency}</Text>
    </View>
  );
}

/** Rótulo de grupo dentro de un formulario ("CATEGORÍA"). */
export function FormLabel({ children }: { children: string }) {
  const { c } = useUI();
  return <Text style={{ fontFamily: F.semibold, fontSize: 12, letterSpacing: 0.6, color: c.textMuted }}>{children.toUpperCase()}</Text>;
}
