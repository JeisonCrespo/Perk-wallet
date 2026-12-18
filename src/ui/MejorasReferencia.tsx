/**
 * Referencia visual de las mejoras nuevas (MEJORAS_GEMINI.md), con datos de ejemplo.
 * Se ven en Expo Go desde /diseno. Gemini copia esta composición y conecta datos reales.
 */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  Clock,
  Coffee,
  FileDown,
  Home,
  Layers,
  Plus,
  Send,
  ShoppingCart,
  SkipForward,
  Utensils,
  Car,
  Ellipsis,
} from 'lucide-react-native';
import { F, S, T, useUI } from './theme';
import {
  Button,
  CategoryOption,
  Chip,
  ChipRow,
  FormInput,
  FormRow,
  GreetingHeader,
  HeroAmount,
  IconTile,
  ListGroup,
  QuickAction,
  QuickActionRow,
  Screen,
  ScreenHeader,
  Section,
  SectionHeader,
  Segmented,
  StatRow,
  StatTile,
  Overline,
  IconButton,
  Card,
} from './components';
import { AmountDisplay, BalanceCard, BottomSheet, FormLabel, TransactionItem, CreditCardItem } from './blocks';
import {
  ActionList,
  AvatarPicker,
  EmptyState,
  GoalCard,
  MonthSummary,
  PayBeforeCutNote,
  PrivacyEye,
  PrivacyProvider,
  RemittanceCard,
  Snackbar,
  UnlockScreen,
  WelcomeScreen,
  usePrivacy,
} from './features';

/* 3 · Modo privado + 7 · Deshacer: Resumen con montos ocultos y aviso flotante */
function ResumenPrivadoInner() {
  const { c } = useUI();
  const { mask, hidden } = usePrivacy();
  return (
    <View style={{ flex: 1 }}>
      <Screen gap={S.section}>
        <GreetingHeader name="Jeison" initial="J" />
        <BalanceCard
          currency="USD"
          labelAccessory={<PrivacyEye />}
          amount={<HeroAmount formatted="$4,218.36" hidden={hidden} />}
          trend={hidden ? undefined : { text: '+$312.40 este mes', positive: true }}
          actions={
            <QuickActionRow>
              <QuickAction icon={Plus} label="Registrar" primary />
              <QuickAction icon={ArrowLeftRight} label="Pasar" />
              <QuickAction icon={Coffee} label="Hormiga" />
              <QuickAction icon={Calendar} label="Calendario" />
            </QuickActionRow>
          }
        />
        <StatRow>
          <StatTile label="Mis ahorros" value={mask('$2,950')} />
          <StatTile label="Dinero ajeno" value={mask('$640')} valueColor={c.warning} />
          <StatTile label="Patrimonio" value={mask('$9,804')} valueColor={c.info} />
        </StatRow>
        <Section header={<SectionHeader title="Movimientos" actionLabel="Ver todo" />}>
          <Card padding={0} style={{ paddingHorizontal: 14, paddingVertical: 6 }}>
            <TransactionItem icon={Coffee} tone="warning" title="Café" subtitle="Hormiga · Capital One" amount={mask('$6.75')} kind="expense" />
            <TransactionItem icon={ArrowDownLeft} tone="primary" title="Quincena" subtitle="Salario · Chase" amount={mask('$1,240.00')} kind="income" />
          </Card>
        </Section>
      </Screen>
      <Snackbar visible message="Movimiento eliminado" onAction={() => {}} />
    </View>
  );
}
export function ResumenPrivadoRef() {
  return (
    <PrivacyProvider initialHidden>
      <ResumenPrivadoInner />
    </PrivacyProvider>
  );
}

/* 1 · Pago antes del corte */
export function BancosCorteRef() {
  return (
    <Screen>
      <ScreenHeader title="Bancos" right={<IconButton icon={Plus} label="Agregar cuenta" variant="primary" />} />
      <Section header={<Overline>Tarjetas de crédito</Overline>}>
        <CreditCardItem
          name="Citi Double Cash"
          last4="4821"
          used="$820"
          limit="$3,000"
          ratio={0.27}
          cutDay={12}
          dueDate="7 ene"
          highlighted
          note={<PayBeforeCutNote amount="$520" cutDate="12 dic" urgent />}
        />
        <CreditCardItem name="Discover it" last4="0937" used="$300" limit="$5,000" ratio={0.06} cutDay={3} dueDate="28 dic" />
      </Section>
    </Screen>
  );
}

/* 2 · Desbloqueo con huella */
export function DesbloqueoRef() {
  return <UnlockScreen onUnlock={() => {}} onUsePin={() => {}} />;
}

/* 4 · Cierre de mes */
export function CierreMesRef() {
  return (
    <BottomSheet visible title="Tu noviembre en resumen" onClose={() => {}} footer={<Button label="Ver detalle" height={56} />}>
      <MonthSummary
        income="$3,480"
        expense="$2,167"
        net="+$1,313"
        netPositive
        topCategories={[
          { label: 'Vivienda', amount: '$824', tile: <IconTile icon={Home} tone="info" /> },
          { label: 'Comida', amount: '$520', tile: <IconTile icon={Utensils} tone="primary" /> },
          { label: 'Transporte', amount: '$303', tile: <IconTile icon={Car} tone="warning" /> },
        ]}
        ant={{ total: '$195', changePct: 12 }}
        goals={[{ title: 'Fondo de emergencia', added: '$200' }]}
      />
    </BottomSheet>
  );
}

/* Menú del botón "más" de Por confirmar */
export function MasOpcionesRef() {
  return (
    <BottomSheet visible title="Netflix · $15.49" onClose={() => {}}>
      <ActionList
        items={[
          { icon: Clock, label: 'Posponer 7 días', onPress: () => {} },
          { icon: Calendar, label: 'Elegir otra fecha', onPress: () => {} },
          { icon: SkipForward, label: 'Omitir este ciclo', onPress: () => {}, danger: true },
        ]}
      />
    </BottomSheet>
  );
}

/* 5 · Envíos a familia: formulario con campos extra */
export function EnvioRef() {
  const { c } = useUI();
  return (
    <BottomSheet visible title="Nuevo movimiento" onClose={() => {}} footer={<Button label="Guardar envío" height={56} />}>
      <Segmented
        options={[
          { key: 'expense', label: 'Gasto' },
          { key: 'income', label: 'Ingreso' },
          { key: 'transfer', label: 'Transferencia' },
        ]}
        value="expense"
        onChange={() => {}}
        activeTone="danger"
      />
      <AmountDisplay value="300.00" currency="USD" />
      <View style={{ gap: 8 }}>
        <FormLabel>Categoría</FormLabel>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <CategoryOption icon={Utensils} label="Comida" />
          <CategoryOption icon={ShoppingCart} label="Súper" />
          <CategoryOption icon={Send} label="Envíos" selected />
          <CategoryOption icon={Ellipsis} label="Más" />
        </View>
      </View>
      <ListGroup>
        <FormRow label="País">
          <Pressable style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityRole="button">
            <Text style={[T.rowTitle, { flex: 1, color: c.text }]}>Colombia</Text>
            <ChevronDown size={18} color={c.textMuted} strokeWidth={1.8} />
          </Pressable>
        </FormRow>
        <FormRow label="Comisión">
          <FormInput placeholder="$0.00" keyboardType="decimal-pad" defaultValue="$4.99" />
        </FormRow>
        <FormRow label="Cambio">
          <FormInput placeholder="1 USD = ? COP" keyboardType="decimal-pad" defaultValue="1 USD = 4,020 COP" />
        </FormRow>
      </ListGroup>
      <Text style={[T.caption, { color: c.textSecondary, textAlign: 'center' }]}>
        Llegan <Text style={{ fontFamily: F.num, color: c.text }}>1,206,000 COP</Text> · costo total <Text style={{ fontFamily: F.num, color: c.text }}>$304.99</Text>
      </Text>
    </BottomSheet>
  );
}

/* 5 · Tarjeta de envíos en Presupuesto + 6 · Metas con fecha + 9 · Estado vacío */
export function MetasYEnviosRef() {
  const [tab, setTab] = useState<'rec' | 'cuotas' | 'prest' | 'metas'>('metas');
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
      <GoalCard title="Fondo de emergencia" saved="$1,850" target="$3,000" ratio={0.62} perWeek="$45" dueDate="15 jun" status="on_track" onAdd={() => {}} />
      <GoalCard title="Viaje a Colombia" saved="$400" target="$1,500" ratio={0.27} perWeek="$110" dueDate="1 mar" status="behind" onAdd={() => {}} />
      <Section header={<Overline>En Presupuesto</Overline>}>
        <RemittanceCard total="$2,400" fees="$59.88" count={12} last={{ country: 'Colombia', date: '2 dic', amount: '$300' }} />
      </Section>
      <Section header={<Overline>Lista vacía</Overline>}>
        <EmptyState icon={Layers} title="Aún no tienes cuotas" text="Agrega tus compras de Affirm, Klarna o Afterpay para ver cuándo terminas de pagar." actionLabel="Agregar cuota" />
      </Section>
    </Screen>
  );
}

/* 8 · Exportar movimientos */
export function ExportarRef() {
  const { c } = useUI();
  const [range, setRange] = useState('mes');
  return (
    <BottomSheet visible title="Exportar movimientos" onClose={() => {}} footer={<Button label="Exportar CSV" icon={FileDown} height={56} />}>
      <View style={{ gap: 8 }}>
        <FormLabel>Periodo</FormLabel>
        <ChipRow>
          <Chip label="Este mes" active={range === 'mes'} onPress={() => setRange('mes')} />
          <Chip label="Mes pasado" active={range === 'pasado'} onPress={() => setRange('pasado')} />
          <Chip label="Este año" active={range === 'anio'} onPress={() => setRange('anio')} />
          <Chip label="Todo" active={range === 'todo'} onPress={() => setRange('todo')} />
        </ChipRow>
      </View>
      <StatRow>
        <StatTile label="Movimientos" value="142" />
        <StatTile label="Gastos" value="$2,167" valueColor={c.danger} />
        <StatTile label="Ingresos" value="$3,480" valueColor={c.primary} />
      </StatRow>
      <Text style={[T.caption, { color: c.textSecondary, lineHeight: 18 }]}>
        El archivo incluye fecha, tipo, descripción, categoría, cuenta, monto, comisión y moneda. Se abre en Excel o Google Sheets.
      </Text>
    </BottomSheet>
  );
}

/* Bienvenida: paso 1 */
export function BienvenidaRef() {
  return <WelcomeScreen onStart={() => {}} onSkip={() => {}} />;
}

/* Bienvenida: paso 2 */
export function RegistroInicialRef() {
  const { c } = useUI();
  return (
    <Screen>
      <View style={{ gap: 8, marginTop: 24 }}>
        <Text style={[T.screenTitle, { color: c.text }]}>¿Cómo te llamas?</Text>
        <Text style={[T.body, { color: c.textSecondary }]}>Solo se usa para saludarte. Todo se queda en este teléfono.</Text>
      </View>
      <ListGroup>
        <FormRow label="Nombre">
          <FormInput placeholder="Tu nombre" autoFocus />
        </FormRow>
        <FormRow label="Correo">
          <FormInput placeholder="Opcional" keyboardType="email-address" autoCapitalize="none" />
        </FormRow>
        <FormRow label="Moneda">
          <Pressable style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityRole="button">
            <Text style={[T.rowTitle, { flex: 1, color: c.text }]}>USD · Dólar</Text>
            <ChevronDown size={18} color={c.textMuted} strokeWidth={1.8} />
          </Pressable>
        </FormRow>
      </ListGroup>
      <Button label="Guardar y entrar" height={56} />
    </Screen>
  );
}

/* Perfil como hoja inferior */
export function PerfilRef() {
  return (
    <BottomSheet visible title="Perfil" onClose={() => {}} footer={<Button label="Guardar" height={56} />}>
      <AvatarPicker initial="J" onPress={() => {}} />
      <ListGroup>
        <FormRow label="Nombre">
          <FormInput defaultValue="Jeison" />
        </FormRow>
        <FormRow label="Correo">
          <FormInput placeholder="Opcional" keyboardType="email-address" autoCapitalize="none" />
        </FormRow>
        <FormRow label="Teléfono">
          <FormInput placeholder="Opcional" keyboardType="phone-pad" />
        </FormRow>
      </ListGroup>
    </BottomSheet>
  );
}

export const MEJORAS_SCREENS = {
  privado: ResumenPrivadoRef,
  corte: BancosCorteRef,
  huella: DesbloqueoRef,
  cierre: CierreMesRef,
  opciones: MasOpcionesRef,
  envio: EnvioRef,
  metas: MetasYEnviosRef,
  exportar: ExportarRef,
  bienvenida: BienvenidaRef,
  registro: RegistroInicialRef,
  perfil: PerfilRef,
} as const;
