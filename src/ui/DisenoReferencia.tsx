/**
 * Pantallas de referencia con datos de ejemplo, armadas exactamente como el diseño.
 * Sirven para dos cosas:
 *  1. Ver el diseño real en Expo Go (ruta /diseno).
 *  2. Que Gemini copie esta misma composición en cada pantalla real, cambiando
 *     los datos de ejemplo por los de useFinance().
 */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  Bell,
  Calendar,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Cloud,
  Coffee,
  Ellipsis,
  Eye,
  FileDown,
  Fingerprint,
  Lock,
  Moon,
  Plus,
  RotateCcw,
  ShoppingCart,
  Tag,
  Utensils,
} from 'lucide-react-native';
import { F, S, T, useUI } from './theme';
import {
  Button,
  Card,
  CategoryOption,
  Chip,
  ChipRow,
  ChoiceCard,
  DayHeader,
  FormInput,
  FormRow,
  GreetingHeader,
  HeroAmount,
  IconButton,
  IconTile,
  ListGroup,
  ListRow,
  Overline,
  QuickAction,
  QuickActionRow,
  Screen,
  ScreenHeader,
  SearchField,
  Section,
  SectionHeader,
  Segmented,
  SettingRow,
  StatRow,
  StatTile,
  Toggle,
  Amount,
  Badge,
} from './components';
import {
  AmountDisplay,
  BalanceCard,
  BottomSheet,
  BudgetLimitRow,
  CreditCardItem,
  DonutWithLegend,
  FormLabel,
  InstallmentCard,
  OtherMoneyRow,
  PendingCard,
  RunwayCard,
  TransactionItem,
  useDonutColors,
} from './blocks';
import { PayBeforeCutNote, PrivacyEye, RemittanceCard } from './features';
import { MEJORAS_SCREENS } from './MejorasReferencia';

/* ───────────── 1 · Resumen ───────────── */
export function ResumenRef() {
  const { c } = useUI();
  const [filter, setFilter] = useState('todos');
  const [sheet, setSheet] = useState(false);
  return (
    <>
      <Screen gap={S.section}>
        <GreetingHeader name="Jeison" initial="J" hasAlert />
        <BalanceCard
          currency="USD"
          labelAccessory={<PrivacyEye />}
          amount={<HeroAmount formatted="$4,218.36" />}
          trend={{ text: '+$312.40 este mes', positive: true }}
          actions={
            <QuickActionRow>
              <QuickAction icon={Plus} label="Registrar" primary onPress={() => setSheet(true)} />
              <QuickAction icon={ArrowLeftRight} label="Pasar" />
              <QuickAction icon={Coffee} label="Hormiga" />
              <QuickAction icon={Calendar} label="Calendario" />
            </QuickActionRow>
          }
        />
        <StatRow>
          <StatTile label="Mis ahorros" value="$2,950" />
          <StatTile label="Dinero ajeno" labelIcon={Eye} value="••••" valueColor={c.warning} onPress={() => {}} />
          <StatTile label="Patrimonio" value="$9,804" valueColor={c.info} />
        </StatRow>
        <Section header={<SectionHeader title="Por confirmar" count={2} actionLabel="Ver todo" />}>
          <PendingCard
            tile={<IconTile letter="N" tone="danger" />}
            title="Netflix"
            subtitle="Chase Checking · vence hoy"
            amount="$15.49"
            onConfirm={() => {}}
            onPostpone={() => {}}
            onMore={() => {}}
          />
        </Section>
        <RunwayCard days={23} progress={0.62} dailySafe="$42" nextPaycheck="31 dic" onDetail={() => {}} />
        <Section header={<SectionHeader title="Movimientos" actionLabel="Ver todo" />}>
          <SearchField placeholder="Buscar comercio, categoría o cuenta" />
          <ChipRow>
            <Chip label="Todos" active={filter === 'todos'} onPress={() => setFilter('todos')} />
            <Chip label="Hormiga" active={filter === 'hormiga'} onPress={() => setFilter('hormiga')} />
            <Chip label="Diciembre" active={filter === 'dic'} onPress={() => setFilter('dic')} />
            <Chip label="Noviembre" active={filter === 'nov'} onPress={() => setFilter('nov')} />
          </ChipRow>
          <Card padding={0} style={{ paddingHorizontal: 14, paddingVertical: 6 }}>
            <DayHeader label="Hoy" total="−$58.20" />
            <TransactionItem icon={Coffee} tone="warning" title="Café" subtitle="Hormiga · Capital One" amount="$6.75" kind="expense" />
            <View style={{ height: 1, backgroundColor: c.divider }} />
            <TransactionItem icon={ShoppingCart} tone="info" title="Walmart" subtitle="Supermercado · Chase" amount="$51.45" kind="expense" />
            <DayHeader label="Ayer" total="+$1,240.00" positive />
            <TransactionItem icon={ArrowDownLeft} tone="primary" title="Quincena" subtitle="Salario · Chase" amount="$1,240.00" kind="income" />
          </Card>
        </Section>
      </Screen>
      <NuevoMovimientoRef visible={sheet} onClose={() => setSheet(false)} />
    </>
  );
}

/* ───────────── 6 · Nuevo movimiento ───────────── */
export function NuevoMovimientoRef({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useUI();
  const [type, setType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [cat, setCat] = useState('comida');
  const [day, setDay] = useState<'hoy' | 'ayer'>('hoy');
  return (
    <BottomSheet
      visible={visible}
      title="Nuevo movimiento"
      onClose={onClose}
      footer={<Button label={type === 'income' ? 'Guardar ingreso' : type === 'transfer' ? 'Guardar transferencia' : 'Guardar gasto'} height={56} onPress={onClose} />}
    >
      <Segmented
        options={[
          { key: 'expense', label: 'Gasto' },
          { key: 'income', label: 'Ingreso' },
          { key: 'transfer', label: 'Transferencia' },
        ]}
        value={type}
        onChange={setType}
        activeTone={type === 'expense' ? 'danger' : type === 'income' ? 'primary' : 'info'}
      />
      <AmountDisplay value="24.50" currency="USD" />
      <View style={{ gap: 8 }}>
        <FormLabel>Categoría</FormLabel>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <CategoryOption icon={Utensils} label="Comida" selected={cat === 'comida'} onPress={() => setCat('comida')} />
          <CategoryOption icon={ShoppingCart} label="Súper" selected={cat === 'super'} onPress={() => setCat('super')} />
          <CategoryOption icon={Car} label="Transporte" selected={cat === 'transporte'} onPress={() => setCat('transporte')} />
          <CategoryOption icon={Ellipsis} label="Más" />
        </View>
      </View>
      <ListGroup>
        <FormRow label="Cuenta">
          <Pressable onPress={() => {}} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[T.rowTitle, { flex: 1, color: c.text }]}>Chase Checking</Text>
            <ChevronDown size={18} color={c.textMuted} strokeWidth={1.8} />
          </Pressable>
        </FormRow>
        <FormRow label="Nota">
          <FormInput placeholder="Ej. Almuerzo con Ana" />
        </FormRow>
        <FormRow label="Fecha">
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip label="Hoy" active={day === 'hoy'} onPress={() => setDay('hoy')} />
            <Chip label="Ayer" active={day === 'ayer'} onPress={() => setDay('ayer')} />
            <IconButton icon={Calendar} label="Elegir fecha" variant="alt" size={34} />
          </View>
        </FormRow>
      </ListGroup>
    </BottomSheet>
  );
}

/* ───────────── 2 · Bancos ───────────── */
export function BancosRef() {
  const { c } = useUI();
  return (
    <Screen>
      <ScreenHeader
        title="Bancos"
        right={
          <>
            <IconButton icon={ArrowUpDown} label="Reordenar cuentas" />
            <IconButton icon={Plus} label="Agregar cuenta" variant="primary" />
          </>
        }
      />
      <StatRow>
        <StatTile label="Disponible" value="$4,218" />
        <StatTile label="Deuda tarjetas" value="$1,120" valueColor={c.danger} />
        <StatTile label="Uso de crédito" value="18%" valueColor={c.warning} />
      </StatRow>
      <Section header={<Overline>Cuentas</Overline>}>
        <ListGroup>
          <ListRow left={<IconTile letter="C" tone="info" />} title="Chase Checking" subtitle="•• 2210" subtitleAccessory={<Badge label="PRINCIPAL" />} right={<Amount formatted="$3,104.12" />} />
          <ListRow left={<IconTile letter="C" tone="danger" />} title="Capital One" subtitle="Ahorro · Mis ahorros" right={<Amount formatted="$2,950.00" />} />
          <ListRow left={<IconTile letter="P" tone="violet" />} title="PayPal" subtitle="Billetera digital" right={<Amount formatted="$1,114.24" />} />
        </ListGroup>
      </Section>
      <Section header={<Overline>Tarjetas de crédito</Overline>}>
        <CreditCardItem name="Citi Double Cash" last4="4821" used="$820" limit="$3,000" ratio={0.27} cutDay={12} dueDate="7 ene" highlighted note={<PayBeforeCutNote amount="$520" cutDate="12 dic" urgent />} />
        <CreditCardItem name="Discover it" last4="0937" used="$300" limit="$5,000" ratio={0.06} cutDay={3} dueDate="28 dic" />
      </Section>
      <OtherMoneyRow count={2} hidden onPress={() => {}} />
    </Screen>
  );
}

/* ───────────── 3 · Presupuesto ───────────── */
export function PresupuestoRef() {
  const { c } = useUI();
  const colors = useDonutColors();
  const [tab, setTab] = useState<'graficas' | 'presupuestos' | 'runway'>('graficas');
  return (
    <Screen>
      <ScreenHeader title="Presupuesto" right={<Button label="Resumen del mes" variant="secondary" height={36} />} />
      <Segmented
        options={[
          { key: 'graficas', label: 'Gráficas' },
          { key: 'presupuestos', label: 'Presupuestos' },
          { key: 'runway', label: 'Runway' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon={ChevronLeft} label="Mes anterior" />
        <Text style={{ fontFamily: F.semibold, fontSize: 16, color: c.text }}>Diciembre 2026</Text>
        <IconButton icon={ChevronRight} label="Mes siguiente" />
      </View>
      <StatRow>
        <StatTile label="Ingresos" value="$3,480" valueColor={c.primary} />
        <StatTile label="Gastos" value="$2,167" valueColor={c.danger} />
        <StatTile label="Flujo neto" value="+$1,313" />
      </StatRow>
      <DonutWithLegend
        total="$2,167"
        slices={[
          { label: 'Vivienda', value: 824, amount: '$824', color: colors[0] },
          { label: 'Comida', value: 520, amount: '$520', color: colors[1] },
          { label: 'Transporte', value: 303, amount: '$303', color: colors[2] },
          { label: 'Gastos hormiga', value: 195, amount: '$195', color: colors[3] },
          { label: 'Otros', value: 325, amount: '$325', color: colors[4] },
        ]}
      />
      <RemittanceCard total="$2,400" fees="$59.88" count={12} last={{ country: 'Colombia', date: '2 dic', amount: '$300' }} />
      <Section header={<SectionHeader title="Límites del mes" actionLabel="Editar" />}>
        <Card style={{ gap: 16 }}>
          <BudgetLimitRow name="Comida" spent="$520" limit="$650" ratio={0.8} remaining="$130" />
          <BudgetLimitRow name="Gastos hormiga" spent="$195" limit="$150" ratio={1.3} remaining="$45" />
          <BudgetLimitRow name="Transporte" spent="$303" limit="$500" ratio={0.61} remaining="$197" />
        </Card>
      </Section>
    </Screen>
  );
}

/* ───────────── 4 · Control ───────────── */
export function ControlRef() {
  const { c } = useUI();
  const [tab, setTab] = useState<'rec' | 'cuotas' | 'prest' | 'metas'>('cuotas');
  const [strategy, setStrategy] = useState<'snowball' | 'avalanche'>('snowball');
  return (
    <Screen>
      <ScreenHeader title="Control" right={<IconButton icon={Plus} label="Agregar" variant="primary" />} />
      <Segmented
        options={[
          { key: 'rec', label: 'Recurrentes' },
          { key: 'cuotas', label: 'Cuotas' },
          { key: 'prest', label: 'Préstamos' },
          { key: 'metas', label: 'Metas' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <Card padding={18} radius={24} style={{ gap: 14 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Deuda total en cuotas</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text style={[T.amountXL, { color: c.text }]}>$1,284</Text>
          <Text style={[T.label, { fontFamily: F.regular, color: c.textSecondary }]}>en 3 planes</Text>
        </View>
        <Text style={[T.caption, { fontFamily: F.medium, color: c.textSecondary }]}>Estrategia de pago</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <ChoiceCard title="Bola de nieve" subtitle="Menor saldo primero" selected={strategy === 'snowball'} onPress={() => setStrategy('snowball')} />
          <ChoiceCard title="Avalancha" subtitle="Mayor APR primero" selected={strategy === 'avalanche'} onPress={() => setStrategy('avalanche')} />
        </View>
      </Card>
      <Section header={<Overline>Planes activos</Overline>}>
        <InstallmentCard tile={<IconTile letter="A" tone="violet" />} title="Laptop" subtitle="Affirm · mensual · 0% APR" total={6} paid={4} remaining="$178" nextDate="22 dic" nextAmount="$89" first />
        <InstallmentCard tile={<IconTile letter="K" tone="pink" />} title="Muebles sala" subtitle="Klarna · quincenal · 0% APR" total={4} paid={1} remaining="$456" nextDate="29 dic" nextAmount="$152" />
      </Section>
      <Section header={<Overline>Préstamos</Overline>}>
        <StatRow>
          <StatTile large label="Me deben" value="$350" valueColor={c.primary} hint="2 personas" />
          <StatTile large label="Yo debo" value="$200" valueColor={c.danger} hint="1 persona" />
        </StatRow>
      </Section>
    </Screen>
  );
}

/* ───────────── 5 · Ajustes ───────────── */
export function AjustesRef() {
  const { c, isDark } = useUI();
  const [reminder, setReminder] = useState(true);
  const [pin, setPin] = useState(true);
  const [bio, setBio] = useState(true);
  return (
    <Screen>
      <ScreenHeader title="Ajustes" />
      <Card padding={16} radius={22}>
        <ListRow
          left={
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.numBold, fontSize: 20, color: c.onPrimary }}>J</Text>
            </View>
          }
          title="Jeison"
          subtitle="Editar perfil y correo"
          chevron
          minHeight={52}
          onPress={() => {}}
        />
      </Card>
      <Section header={<Overline>Preferencias</Overline>}>
        <ListGroup>
          <SettingRow icon={Moon} title="Modo oscuro" right={<Toggle value={isDark} onChange={() => {}} label="Modo oscuro" />} />
          <SettingRow icon={CircleDollarSign} title="Monedas" value="USD · COP" chevron onPress={() => {}} />
          <SettingRow icon={Bell} title="Recordatorio diario" subtitle="Todos los días a las 8:00 p. m." right={<Toggle value={reminder} onChange={setReminder} label="Recordatorio diario" />} />
          <SettingRow icon={Tag} title="Categorías" value="24" chevron onPress={() => {}} />
        </ListGroup>
      </Section>
      <Section header={<Overline>Seguridad y respaldo</Overline>}>
        <ListGroup>
          <SettingRow icon={Fingerprint} title="Desbloquear con huella" subtitle="Si falla, se pide el PIN" right={<Toggle value={bio} onChange={setBio} label="Desbloquear con huella" />} />
          <SettingRow icon={Lock} title="Bloqueo con PIN" subtitle="Se pide al abrir la app" right={<Toggle value={pin} onChange={setPin} label="Bloqueo con PIN" />} />
          <SettingRow icon={Cloud} tone="info" title="Google Drive" subtitle="Conectado · último respaldo hace 2 h" subtitleColor={c.primary} chevron onPress={() => {}} />
          <SettingRow icon={RotateCcw} title="Restaurar copia" chevron onPress={() => {}} />
          <SettingRow icon={FileDown} title="Exportar movimientos" subtitle="Archivo CSV para Excel" chevron onPress={() => {}} />
        </ListGroup>
      </Section>
      <Section header={<Overline>Privacidad</Overline>}>
        <ListGroup>
          <SettingRow title="Política de privacidad" right={<ArrowUpRight size={18} color={c.textMuted} strokeWidth={1.8} />} onPress={() => {}} />
          <SettingRow title="Borrar todos mis datos" danger onPress={() => {}} />
        </ListGroup>
        <Text style={[T.caption, { color: c.textMuted, textAlign: 'center', marginTop: 4, lineHeight: 18 }]}>
          Tus datos se guardan solo en este teléfono.{'\n'}Perk Wallet · versión 1.1.0
        </Text>
      </Section>
    </Screen>
  );
}

/** Visor para Expo Go: cambia entre pantallas de referencia. */
export default function DisenoReferencia() {
  const { c } = useUI();
  type Key = 'resumen' | 'bancos' | 'presupuesto' | 'control' | 'ajustes' | keyof typeof MEJORAS_SCREENS;
  const [screen, setScreen] = useState<Key>('resumen');
  const Extra = screen in MEJORAS_SCREENS ? MEJORAS_SCREENS[screen as keyof typeof MEJORAS_SCREENS] : null;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {screen === 'resumen' ? <ResumenRef /> : null}
      {screen === 'bancos' ? <BancosRef /> : null}
      {screen === 'presupuesto' ? <PresupuestoRef /> : null}
      {screen === 'control' ? <ControlRef /> : null}
      {screen === 'ajustes' ? <AjustesRef /> : null}
      {Extra ? <Extra /> : null}
      <View style={{ paddingHorizontal: S.screenX, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.tabBorder, backgroundColor: c.tabBar }}>
        <ChipRow>
          {(['resumen', 'bancos', 'presupuesto', 'control', 'ajustes', ...(Object.keys(MEJORAS_SCREENS) as (keyof typeof MEJORAS_SCREENS)[])] as Key[]).map((k) => (
            <Chip key={k} label={k[0].toUpperCase() + k.slice(1)} active={screen === k} onPress={() => setScreen(k)} />
          ))}
        </ChipRow>
      </View>
    </View>
  );
}
