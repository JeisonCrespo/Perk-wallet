/**
 * Perk Wallet — componentes de las mejoras nuevas (MEJORAS_GEMINI.md).
 * Mismo sistema visual: solo tokens de ./theme y piezas de ./components.
 */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CalendarClock,
  Eye,
  EyeOff,
  Fingerprint,
  Send,
  ShieldCheck,
  Smartphone,
  Target,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react-native';
import { F, R, S, SIZE, T, toneColors, useUI, type Tone } from './theme';
import { Badge, Button, Card, IconTile, ListGroup, ListRow, MetaRow, ProgressBar, StatRow, StatTile, Strong } from './components';

const STROKE = 1.8;
export const HIDDEN = '••••';

/* ───────────── Marca ───────────── */

/** Logo de Perk Wallet (la billetera del ícono), dibujado con Views. */
export function BrandMark({ size = 72 }: { size?: number }) {
  const { c } = useUI();
  const k = size / 72;
  return (
    <View style={{ width: size, height: size, borderRadius: 20 * k, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 14 * k, top: 22 * k, width: 44 * k, height: 32 * k, borderRadius: 9 * k, backgroundColor: c.primary }} />
      <View style={{ position: 'absolute', left: 37 * k, top: 31 * k, width: 21 * k, height: 13 * k, borderTopLeftRadius: 7 * k, borderBottomLeftRadius: 7 * k, backgroundColor: c.surface }} />
      <View style={{ position: 'absolute', left: 41 * k, top: 35 * k, width: 5 * k, height: 5 * k, borderRadius: 3 * k, backgroundColor: c.primary }} />
    </View>
  );
}

/* ───────────── 3 · Modo privado ───────────── */

type PrivacyCtx = { hidden: boolean; toggle: () => void; mask: (formatted: string) => string };
const PrivacyContext = createContext<PrivacyCtx>({ hidden: false, toggle: () => {}, mask: (s) => s });

/**
 * Envuelve la app (dentro de ThemeProvider). Gemini guarda el valor en app_settings
 * con `onChange` y lo pasa como `initialHidden` al iniciar.
 */
export function PrivacyProvider({
  children,
  initialHidden = false,
  onChange,
}: {
  children: React.ReactNode;
  initialHidden?: boolean;
  onChange?: (hidden: boolean) => void;
}) {
  const [hidden, setHidden] = useState(initialHidden);
  const toggle = useCallback(() => {
    setHidden((h) => {
      onChange?.(!h);
      return !h;
    });
  }, [onChange]);
  const value = useMemo<PrivacyCtx>(() => ({ hidden, toggle, mask: (s) => (hidden ? HIDDEN : s) }), [hidden, toggle]);
  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

/** `const { mask } = usePrivacy(); <Amount formatted={mask(formatMoney(x, cur))} />` */
export function usePrivacy() {
  return useContext(PrivacyContext);
}

/** Ojo pequeño junto a "Saldo disponible". */
export function PrivacyEye() {
  const { c } = useUI();
  const { hidden, toggle } = usePrivacy();
  const Icon = hidden ? EyeOff : Eye;
  return (
    <Pressable onPress={toggle} hitSlop={12} accessibilityRole="button" accessibilityLabel={hidden ? 'Mostrar montos' : 'Ocultar montos'}>
      <Icon size={16} color={c.textSecondary} strokeWidth={STROKE} />
    </Pressable>
  );
}

/* ───────────── 1 · Pago antes del corte ───────────── */

/** Aviso dentro de CreditCardItem: cuánto pagar antes del corte para quedar en 10%. */
export function PayBeforeCutNote({ amount, cutDate, urgent }: { amount: string; cutDate: string; urgent?: boolean }) {
  const { c } = useUI();
  const t = toneColors(c, urgent ? 'warning' : 'primary');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: R.icon, backgroundColor: t.bg }}>
      <CalendarClock size={18} color={t.fg} strokeWidth={STROKE} />
      <Text style={[T.caption, { color: c.text, flex: 1 }]}>
        Paga <Strong num>{amount}</Strong> antes del corte (<Strong>{cutDate}</Strong>) para quedar en 10%
      </Text>
    </View>
  );
}

/* ───────────── 2 · Desbloqueo con huella ───────────── */

/** Pantalla completa de bloqueo. Gemini llama a LocalAuthentication en onUnlock. */
export function UnlockScreen({ onUnlock, onUsePin, error }: { onUnlock: () => void; onUsePin?: () => void; error?: string }) {
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 96, paddingBottom: insets.bottom + 40, paddingHorizontal: S.screenX, alignItems: 'center' }}>
      <BrandMark size={72} />
      <Text style={[T.screenTitle, { color: c.text, marginTop: 20 }]}>Perk Wallet</Text>
      <Text style={[T.body, { color: c.textSecondary, marginTop: 6, textAlign: 'center' }]}>Desbloquea para ver tus finanzas</Text>
      <View style={{ flex: 1 }} />
      <Pressable
        onPress={onUnlock}
        accessibilityRole="button"
        accessibilityLabel="Desbloquear con huella"
        style={({ pressed }) => ({
          width: 96,
          height: 96,
          borderRadius: 48,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.primarySoft,
          borderWidth: 1.5,
          borderColor: c.primary,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Fingerprint size={44} color={c.primary} strokeWidth={1.6} />
      </Pressable>
      <Text style={[T.bodyStrong, { color: c.text, marginTop: 16 }]}>Toca para usar tu huella</Text>
      {error ? <Text style={[T.caption, { color: c.danger, marginTop: 6 }]}>{error}</Text> : null}
      <View style={{ flex: 1 }} />
      {onUsePin ? (
        <Pressable onPress={onUsePin} hitSlop={12} accessibilityRole="button">
          <Text style={[T.link, { color: c.primary, fontSize: 15 }]}>Usar PIN</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ───────────── 4 · Cierre de mes ───────────── */

/** Contenido de la BottomSheet "Tu noviembre en resumen". */
export function MonthSummary({
  income,
  expense,
  net,
  netPositive,
  topCategories,
  ant,
  goals,
}: {
  income: string;
  expense: string;
  net: string;
  netPositive: boolean;
  topCategories: { label: string; amount: string; tile: React.ReactNode }[];
  ant: { total: string; changePct: number }; // +12 = gastaste 12% más que el mes anterior
  goals?: { title: string; added: string }[];
}) {
  const { c } = useUI();
  const up = ant.changePct > 0;
  return (
    <View style={{ gap: 18 }}>
      <StatRow>
        <StatTile label="Ingresos" value={income} valueColor={c.primary} />
        <StatTile label="Gastos" value={expense} valueColor={c.danger} />
        <StatTile label="Flujo neto" value={net} valueColor={netPositive ? c.text : c.danger} />
      </StatRow>
      <View style={{ gap: 8 }}>
        <Text style={[T.captionStrong, { color: c.textMuted, letterSpacing: 0.6 }]}>DONDE MÁS GASTASTE</Text>
        <ListGroup>
          {topCategories.map((t, i) => (
            <ListRow key={i} left={t.tile} title={t.label} right={<Text style={[T.amountRow, { color: c.text }]}>{t.amount}</Text>} minHeight={56} />
          ))}
        </ListGroup>
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconTile icon={up ? TrendingUp : TrendingDown} tone={up ? 'danger' : 'primary'} />
        <View style={{ flex: 1 }}>
          <Text style={[T.rowTitle, { color: c.text }]}>Gastos hormiga: {ant.total}</Text>
          <Text style={[T.caption, { color: up ? c.danger : c.primary }]}>
            {up ? '+' : '−'}
            {Math.abs(ant.changePct)}% que el mes anterior
          </Text>
        </View>
      </Card>
      {goals && goals.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={[T.captionStrong, { color: c.textMuted, letterSpacing: 0.6 }]}>METAS QUE AVANZARON</Text>
          <ListGroup>
            {goals.map((g, i) => (
              <ListRow key={i} left={<IconTile icon={Target} tone="primary" />} title={g.title} right={<Text style={[T.amountRow, { color: c.primary }]}>+{g.added}</Text>} minHeight={56} />
            ))}
          </ListGroup>
        </View>
      ) : null}
    </View>
  );
}

/* ───────────── 5 · Envíos de dinero ───────────── */

export function RemittanceCard({
  total,
  fees,
  count,
  last,
  onPress,
}: {
  total: string;
  fees: string;
  count: number;
  last?: { country: string; date: string; amount: string };
  onPress?: () => void;
}) {
  const { c } = useUI();
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon={Send} tone="violet" />
          <View style={{ flex: 1 }}>
            <Text style={[T.caption, { fontFamily: F.medium, color: c.textSecondary }]}>Envíos a familia este año</Text>
            <Text style={[T.amountL, { color: c.text }]}>{total}</Text>
          </View>
        </View>
        <MetaRow
          left={
            <>
              {count} envíos · comisiones <Strong num color={c.danger}>{fees}</Strong>
            </>
          }
          right={last ? `Último: ${last.country} · ${last.date}` : undefined}
        />
      </Card>
    </Pressable>
  );
}

/* ───────────── 6 · Metas con fecha ───────────── */

export function GoalCard({
  title,
  saved,
  target,
  ratio,
  perWeek,
  dueDate,
  status,
  onAdd,
  onPress,
}: {
  title: string;
  saved: string;
  target: string;
  ratio: number;
  perWeek?: string; // "$45"
  dueDate?: string; // "15 mar"
  status?: 'on_track' | 'behind' | 'done';
  onAdd?: () => void;
  onPress?: () => void;
}) {
  const { c } = useUI();
  const tone: Tone = status === 'behind' ? 'warning' : 'primary';
  const color = toneColors(c, tone).fg;
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconTile icon={Target} tone={tone} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.rowTitle, { color: c.text }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={{ fontFamily: F.num, fontSize: 13, color: c.textSecondary }}>
              <Text style={{ color: c.text }}>{saved}</Text> de {target}
            </Text>
          </View>
          {status === 'behind' ? <Badge label="ATRASADA" tone="warning" /> : status === 'done' ? <Badge label="LOGRADA" tone="primary" /> : null}
          {!status || status === 'on_track' ? <Text style={{ fontFamily: F.num, fontSize: 15, color }}>{Math.round(ratio * 100)}%</Text> : null}
        </View>
        <ProgressBar value={ratio} color={color} />
        {status !== 'done' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[T.caption, { color: c.textSecondary, flex: 1 }]}>
              {perWeek && dueDate ? (
                <>
                  Ahorra <Strong num>{perWeek} por semana</Strong> para llegar el <Strong>{dueDate}</Strong>
                </>
              ) : (
                'Sin fecha límite'
              )}
            </Text>
            {onAdd ? (
              <Pressable onPress={onAdd} hitSlop={8} accessibilityRole="button" style={{ flexShrink: 0 }}>
                <Text style={[T.link, { color: c.primary }]}>Abonar</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

/* ───────────── 7 · Deshacer ───────────── */

/** Aviso flotante sobre la barra de pestañas. Gemini lo oculta a los 5 s. */
export function Snackbar({ visible, message, actionLabel = 'Deshacer', onAction }: { visible: boolean; message: string; actionLabel?: string; onAction?: () => void }) {
  const { c } = useUI();
  if (!visible) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: S.screenX,
        right: S.screenX,
        bottom: 16,
        minHeight: 52,
        borderRadius: R.button,
        backgroundColor: c.text,
        paddingLeft: 16,
        paddingRight: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
      }}
    >
      <Text style={[T.body, { color: c.background, flex: 1 }]} numberOfLines={2}>
        {message}
      </Text>
      {onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" style={{ height: 40, paddingHorizontal: 12, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: c.snackAction }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ───────────── 9 · Estados vacíos ───────────── */

export function EmptyState({
  icon,
  title,
  text,
  actionLabel,
  onAction,
  tone = 'primary',
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: Tone;
}) {
  const { c } = useUI();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 10, borderRadius: R.card, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>
      <IconTile icon={icon} tone={tone} size={56} />
      <Text style={[T.section, { color: c.text, textAlign: 'center', marginTop: 4 }]}>{title}</Text>
      <Text style={[T.body, { color: c.textSecondary, textAlign: 'center' }]}>{text}</Text>
      {actionLabel ? (
        <View style={{ marginTop: 6 }}>
          <Button label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/* ───────────── Menú de acciones (botón "más") ───────────── */

export function ActionList({ items }: { items: { icon: LucideIcon; label: string; onPress: () => void; danger?: boolean }[] }) {
  const { c } = useUI();
  return (
    <ListGroup>
      {items.map((it, i) => (
        <Pressable key={i} onPress={it.onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, opacity: pressed ? 0.7 : 1 })}>
          <IconTile icon={it.icon} tone={it.danger ? 'danger' : 'neutral'} size={SIZE.settingTile} />
          <Text style={[T.rowTitleRegular, { color: it.danger ? c.danger : c.text }]}>{it.label}</Text>
        </Pressable>
      ))}
    </ListGroup>
  );
}

/* ───────────── Bienvenida ───────────── */

/** Primer paso de la bienvenida. El segundo paso (nombre y correo) se arma con FormRow. */
export function WelcomeScreen({ onStart, onSkip }: { onStart: () => void; onSkip?: () => void }) {
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  const benefits: { icon: LucideIcon; tone: Tone; title: string; text: string }[] = [
    { icon: Smartphone, tone: 'primary', title: 'Tus datos, en tu teléfono', text: 'Sin cuentas obligatorias ni servidores.' },
    { icon: ShieldCheck, tone: 'info', title: 'Cuida tu crédito', text: 'Uso de tarjetas, cortes y fechas de pago.' },
    { icon: TrendingUp, tone: 'warning', title: 'Sabe cuánto te alcanza', text: 'Runway, presupuestos y gastos hormiga.' },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: S.screenX }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', minHeight: 24 }}>
        {onSkip ? (
          <Pressable onPress={onSkip} hitSlop={12} accessibilityRole="button">
            <Text style={[T.link, { color: c.textSecondary }]}>Saltar</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
        <BrandMark size={72} />
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.num, fontSize: 36, lineHeight: 40, letterSpacing: -1, color: c.text }}>Tus finanzas, claras y en un solo lugar</Text>
          <Text style={[T.body, { fontSize: 16, lineHeight: 22, color: c.textSecondary }]}>Cuentas, tarjetas, cuotas y metas, en dólares o en tu moneda.</Text>
        </View>
        <View style={{ gap: 16 }}>
          {benefits.map((b, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <IconTile icon={b.icon} tone={b.tone} />
              <View style={{ flex: 1 }}>
                <Text style={[T.rowTitle, { color: c.text }]}>{b.title}</Text>
                <Text style={[T.caption, { color: c.textSecondary }]}>{b.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      <Button label="Empezar" height={56} onPress={onStart} />
    </View>
  );
}

/** Foto de perfil grande con botón para cambiarla (hoja de Perfil). */
export function AvatarPicker({ initial, photo, onPress }: { initial: string; photo?: React.ReactNode; onPress?: () => void }) {
  const { c } = useUI();
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      {photo ?? (
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.numBold, fontSize: 34, color: c.onPrimary }}>{initial}</Text>
        </View>
      )}
      <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
        <Text style={[T.link, { color: c.primary }]}>Cambiar foto</Text>
      </Pressable>
    </View>
  );
}
