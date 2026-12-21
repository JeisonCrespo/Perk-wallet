import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useFocusEffect, useRouter } from 'expo-router';
import { Coffee, Compass, Edit3, PieChart, Plus, Trash2 } from 'lucide-react-native';
import { useFinance } from '../../src/context/FinanceContext';
import { GENERAL_ICONS, SmartIcon } from '../../src/components/BrandIcon';
import { CategorySelectorField } from '../../src/components/PickerModal';
import { MonthSummarySheet } from '../../src/components/MonthSummarySheet';
import { CategoryBreakdown } from '../../src/types/finance';
import { formatMoney } from '../../src/constants/currencies';
import { formatMoneyWhole, pluralCount, shortName, signed } from '../../src/utils/formatters';
import { formatMoneyFit, parseMoneyInput } from '../../src/utils/money';
import { getRunway } from '../../src/utils/runway';
import { localDateKey } from '../../src/utils/dates';
import { CATEGORY_COLOR_PALETTE, DEFAULT_CATEGORY_COLOR } from '../../src/constants/palette';
import { S, T, useUI } from '../../src/ui/theme';
import {
  Amount,
  BannerBox,
  Button,
  Card,
  Chip,
  ChipRow,
  ColorSwatchRow,
  FormInput,
  FormRow,
  IconButton,
  IconTile,
  LinkText,
  ListGroup,
  ListRow,
  MetaRow,
  MonthStepper,
  Overline,
  ProgressBar,
  Row,
  Screen,
  ScreenHeader,
  Section,
  SectionHeader,
  Segmented,
  StatRow,
  StatTile,
  Strong,
} from '../../src/ui/components';
import {
  BottomSheet,
  BudgetLimitRow,
  DonutSlice,
  DonutWithLegend,
  FormLabel,
  RunwayCard,
  useDonutColors,
} from '../../src/ui/blocks';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState, RemittanceCard, usePrivacy } from '../../src/ui/features';
import { hapticSuccess } from '../../src/utils/haptics';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function formatMonthLabel(ym: string): string {
  if (ym === 'all') return 'Todo el historial';
  const [y, m] = ym.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_NAMES[idx] || m} ${y}`;
}

export default function AnalyticsAndBudgetsScreen() {
  const router = useRouter();
  const { c } = useUI();
  const { hidden, mask } = usePrivacy();
  const donutColors = useDonutColors();
  const {
    accounts,
    categories,
    accountMap,
    categoryMap,
    transactions,
    recurringItems,
    includedTotalBalance,
    monthlyBudgets,
    addMonthlyBudget,
    updateMonthlyBudget,
    addManualSpendToBudget,
    deleteMonthlyBudget,
    getBudgetSpentAmount,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    userProfile,
  } = useFinance();

  const cur = userProfile.currency || 'USD';

  const params = useLocalSearchParams<{ tab?: string; month?: string }>();
  const [viewMode, setViewMode] = useState<'chart' | 'budgets' | 'runway'>('chart');
  const [showMonthSummary, setShowMonthSummary] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (params.tab === 'budgets' || params.tab === 'chart' || params.tab === 'runway') {
      setViewMode(params.tab);
    }
    if (params.month) {
      setSelectedMonth(params.month);
    }
  }, [params.tab, params.month]);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const [selectedType, setSelectedType] = useState<'expense' | 'income'>('expense');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [customDaysToSalary, setCustomDaysToSalary] = useState<number | null>(null);

  const balanceAccounts = useMemo(
    () => accounts.filter((acc) => !isOtherPersonAccount(acc) && !isOwnSavingsAccount(acc)),
    [accounts, isOtherPersonAccount, isOwnSavingsAccount]
  );

  const balanceAccountIds = useMemo(
    () => new Set(balanceAccounts.map((a) => a.id)),
    [balanceAccounts]
  );

  const today = localDateKey();

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    set.add(today.slice(0, 7));
    if (params.month && params.month !== 'all') {
      set.add(params.month);
    }
    for (const t of transactions) {
      if (t.date && t.date.length >= 7) {
        set.add(t.date.slice(0, 7));
      }
    }
    return ['all', ...Array.from(set).sort().reverse()];
  }, [transactions, today, params.month]);

  const summaryTargetMonth = selectedMonth === 'all' ? today.slice(0, 7) : selectedMonth;

  const monthIndex = Math.max(0, availableMonths.indexOf(selectedMonth));

  const filteredTx = useMemo(() => {
    return transactions.filter((t) => {
      if (selectedAccountId === 'all') {
        if (!balanceAccountIds.has(t.accountId)) return false;
      } else {
        if (t.accountId !== selectedAccountId) return false;
      }
      if (selectedMonth !== 'all' && !t.date.startsWith(selectedMonth)) return false;
      return true;
    });
  }, [transactions, selectedAccountId, selectedMonth, balanceAccountIds]);

  const breakdown = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    let grandTotal = 0;

    for (const tx of filteredTx) {
      if (tx.type === selectedType) {
        const prev = map.get(tx.categoryId) || { total: 0, count: 0 };
        map.set(tx.categoryId, { total: prev.total + tx.amount, count: prev.count + 1 });
        grandTotal += tx.amount;
      }
      if (selectedType === 'expense' && tx.fee && tx.fee > 0) {
        const feeCatId = 'fee-auto';
        const prev = map.get(feeCatId) || { total: 0, count: 0 };
        map.set(feeCatId, { total: prev.total + tx.fee, count: prev.count + 1 });
        grandTotal += tx.fee;
      }
    }

    const result: CategoryBreakdown[] = [];
    for (const [catId, stats] of map.entries()) {
      if (catId === 'fee-auto') {
        result.push({
          categoryId: 'fee-auto',
          categoryName: 'Comisiones',
          total: stats.total,
          count: stats.count,
          percentage: grandTotal > 0 ? (stats.total / grandTotal) * 100 : 0,
          color: c.danger,
          icon: 'receipt-outline',
        });
        continue;
      }
      const cat = categoryMap.get(catId);
      result.push({
        categoryId: catId,
        categoryName: cat?.name || 'Sin Categoría',
        total: stats.total,
        count: stats.count,
        percentage: grandTotal > 0 ? (stats.total / grandTotal) * 100 : 0,
        color: cat?.color || c.textMuted,
        icon: cat?.icon || 'pricetag',
      });
    }

    return result.sort((a, b) => b.total - a.total);
  }, [filteredTx, selectedType, categoryMap, c.danger, c.textMuted]);

  const donutSlices = useMemo<DonutSlice[]>(() => {
    if (breakdown.length === 0) return [];
    const top = breakdown.slice(0, 5);
    const rest = breakdown.slice(5);
    const slices: DonutSlice[] = top.map((item, idx) => ({
      label: shortName(item.categoryName).split('/')[0].trim(),
      value: item.total,
      amount: mask(formatMoneyWhole(item.total, cur)),
      color: donutColors[idx % donutColors.length],
    }));
    if (rest.length > 0) {
      const restTotal = rest.reduce((s, r) => s + r.total, 0);
      slices.push({
        label: 'Otros',
        value: restTotal,
        amount: mask(formatMoneyWhole(restTotal, cur)),
        color: donutColors[5 % donutColors.length],
      });
    }
    return slices;
  }, [breakdown, cur, donutColors, mask]);

  const totalIncome = useMemo(
    () => filteredTx.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0),
    [filteredTx]
  );

  const totalExpense = useMemo(
    () =>
      filteredTx
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount + (t.fee || 0), 0),
    [filteredTx]
  );

  useEffect(() => {
    if (viewMode === 'budgets' && selectedMonth === 'all') {
      const now = new Date();
      setSelectedMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
    }
  }, [viewMode, selectedMonth]);

  const runway = useMemo(
    () =>
      getRunway({
        transactions,
        recurringItems,
        accountMap,
        currency: cur,
        includedTotalBalance,
        customDaysToSalary,
      }),
    [transactions, recurringItems, accountMap, cur, includedTotalBalance, customDaysToSalary]
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (viewMode !== 'chart') {
        setViewMode('chart');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [viewMode]);

  const [showAddBudgetModal, setShowAddBudgetModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState<any | null>(null);
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [linkedCategoryId, setLinkedCategoryId] = useState<string>('');
  const [budgetIcon, setBudgetIcon] = useState('cart-outline');
  const [budgetColor, setBudgetColor] = useState(DEFAULT_CATEGORY_COLOR);

  const handleStartEditBudget = (b: any) => {
    setEditingBudget(b);
    setBudgetTitle(b.title);
    setBudgetLimit(b.limitAmount.toString());
    setLinkedCategoryId(b.categoryId || '');
    setBudgetIcon(b.icon);
    setBudgetColor(b.color);
    setShowAddBudgetModal(true);
  };

  const handleOpenNewBudget = () => {
    setEditingBudget(null);
    setBudgetTitle('');
    setBudgetLimit('');
    setLinkedCategoryId('');
    setBudgetIcon('cart-outline');
    setBudgetColor(DEFAULT_CATEGORY_COLOR);
    setShowAddBudgetModal(true);
  };

  const [addingSpendBudgetId, setAddingSpendBudgetId] = useState<string | null>(null);
  const [manualSpendInput, setManualSpendInput] = useState('');
  const [showRemittanceDetailSheet, setShowRemittanceDetailSheet] = useState(false);

  const currentMonthPrefix = today.slice(0, 7);
  const antTransactionsThisMonth = transactions.filter(
    (t) =>
      t.type === 'expense' &&
      t.date.startsWith(currentMonthPrefix) &&
      (t.isAntExpense || t.categoryId === 'cat-ant')
  );
  const antTotalThisMonth = antTransactionsThisMonth.reduce(
    (sum, t) => sum + t.amount + (t.fee || 0),
    0
  );
  const monthTotalExpenses = transactions
    .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonthPrefix))
    .reduce((sum, t) => sum + t.amount + (t.fee || 0), 0);
  const antPctOfMonth = monthTotalExpenses > 0 ? (antTotalThisMonth / monthTotalExpenses) * 100 : 0;

  const adjustedTxs = useMemo(
    () => filteredTx.filter((t) => t.type === 'expense' && t.categoryId === 'cat-adjusted'),
    [filteredTx]
  );
  const adjustedTotal = useMemo(
    () => adjustedTxs.reduce((s, t) => s + t.amount, 0),
    [adjustedTxs]
  );

  const targetYear = selectedMonth === 'all' ? today.slice(0, 4) : selectedMonth.slice(0, 4);
  const remittanceYearStats = useMemo(() => {
    const list = transactions
      .filter((t) => {
        if (t.type !== 'expense' || t.categoryId !== 'cat-remittance') return false;
        if (!t.date || !t.date.startsWith(targetYear)) return false;
        if (selectedAccountId === 'all') return balanceAccountIds.has(t.accountId);
        return t.accountId === selectedAccountId;
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const total = list.reduce((s, t) => s + t.amount, 0);
    const fees = list.reduce((s, t) => s + (t.fee || 0), 0);
    const latest = list[0];
    let last: { country: string; date: string; amount: string } | undefined;
    if (latest) {
      const d = new Date(`${latest.date}T00:00:00`);
      const shortDate = isNaN(d.getTime())
        ? latest.date
        : d.toLocaleDateString('es-US', { day: 'numeric', month: 'short' }).replace('.', '');
      last = {
        country: latest.remitCountry || latest.description || 'Envío',
        date: shortDate,
        amount: mask(formatMoney(latest.amount, cur)),
      };
    }
    return { list, total, fees, count: list.length, last };
  }, [transactions, targetYear, selectedAccountId, balanceAccountIds, cur, mask]);

  const handleSaveNewBudget = async () => {
    const parsedLimit = parseMoneyInput(budgetLimit, cur);
    if (!budgetTitle.trim() || !parsedLimit || parsedLimit <= 0) return;

    if (editingBudget) {
      await updateMonthlyBudget({
        ...editingBudget,
        title: budgetTitle.trim(),
        limitAmount: parsedLimit,
        categoryId: linkedCategoryId || undefined,
        color: budgetColor,
        icon: budgetIcon,
      });
    } else {
      await addMonthlyBudget({
        title: budgetTitle.trim(),
        limitAmount: parsedLimit,
        categoryId: linkedCategoryId || undefined,
        color: budgetColor,
        icon: budgetIcon,
      });
    }
    setEditingBudget(null);
    setBudgetTitle('');
    setBudgetLimit('');
    setLinkedCategoryId('');
    setShowAddBudgetModal(false);
    hapticSuccess();
  };

  const netCashflow = totalIncome - totalExpense;

  return (
    <>
      <Screen scrollRef={scrollRef}>
        <ScreenHeader
          title="Presupuesto"
          right={
            <IconButton
              icon={Plus}
              label="Nuevo presupuesto"
              variant="primary"
              onPress={handleOpenNewBudget}
            />
          }
        />

        <Segmented
          options={[
            { key: 'chart', label: 'Gráficas' },
            { key: 'budgets', label: 'Presupuestos' },
            { key: 'runway', label: 'Runway' },
          ]}
          value={viewMode}
          onChange={(nextMode) => {
            setViewMode(nextMode);
            if (nextMode === 'budgets' && selectedMonth === 'all') {
              setSelectedMonth(today.slice(0, 7));
            }
          }}
        />

        {viewMode !== 'runway' ? (
          <MonthStepper
            label={formatMonthLabel(selectedMonth)}
            onPrev={() => {
              const stepList =
                viewMode === 'budgets'
                  ? availableMonths.filter((m) => m !== 'all')
                  : availableMonths;
              const curIdx = Math.max(0, stepList.indexOf(selectedMonth));
              const nextIdx = (curIdx + 1) % stepList.length;
              setSelectedMonth(stepList[nextIdx]);
            }}
            onNext={() => {
              const stepList =
                viewMode === 'budgets'
                  ? availableMonths.filter((m) => m !== 'all')
                  : availableMonths;
              const curIdx = Math.max(0, stepList.indexOf(selectedMonth));
              const prevIdx = (curIdx - 1 + stepList.length) % stepList.length;
              setSelectedMonth(stepList[prevIdx]);
            }}
          />
        ) : null}

        {viewMode !== 'runway' ? (
          <>
            {(() => {
              const incFull = formatMoneyWhole(totalIncome, cur);
              const incShort = formatMoneyFit(totalIncome, cur);
              const expFull = formatMoneyWhole(totalExpense, cur);
              const expShort = formatMoneyFit(totalExpense, cur);
              const netAbsFull = formatMoneyWhole(Math.abs(netCashflow), cur);
              const netAbsShort = formatMoneyFit(Math.abs(netCashflow), cur);
              const netFull = signed(netCashflow, netAbsFull);
              const netShort = signed(netCashflow, netAbsShort);
              return (
                <StatRow>
                  <StatTile
                    label="Ingresos"
                    value={mask(incShort)}
                    hint={incShort !== incFull && !hidden ? incFull : undefined}
                    valueColor={c.primary}
                  />
                  <StatTile
                    label="Gastos"
                    value={mask(expShort)}
                    hint={expShort !== expFull && !hidden ? expFull : undefined}
                    valueColor={c.danger}
                  />
                  <StatTile
                    label="Flujo neto"
                    value={mask(netShort)}
                    hint={netShort !== netFull && !hidden ? netFull : undefined}
                  />
                </StatRow>
              );
            })()}

            <Row between>
              <Text style={[T.caption, { color: c.textSecondary }]}>
                {formatMonthLabel(summaryTargetMonth)}
              </Text>
              <LinkText label="Resumen del mes" onPress={() => setShowMonthSummary(true)} />
            </Row>
          </>
        ) : null}

        {viewMode === 'chart' ? (
          <>
            <ChipRow>
              <Chip
                label="Gastos"
                active={selectedType === 'expense'}
                onPress={() => setSelectedType('expense')}
              />
              <Chip
                label="Ingresos"
                active={selectedType === 'income'}
                onPress={() => setSelectedType('income')}
              />
              <View style={{ width: 1, backgroundColor: c.border, alignSelf: 'stretch' }} />
              <Chip
                label="Todas"
                active={selectedAccountId === 'all'}
                onPress={() => setSelectedAccountId('all')}
              />
              {balanceAccounts.map((acc) => (
                <Chip
                  key={acc.id}
                  label={acc.name}
                  active={selectedAccountId === acc.id}
                  onPress={() => setSelectedAccountId(acc.id)}
                />
              ))}
            </ChipRow>

            <DonutWithLegend
              title={selectedType === 'expense' ? 'Gastos por categoría' : 'Ingresos por categoría'}
              total={mask(formatMoneyWhole(selectedType === 'expense' ? totalExpense : totalIncome, cur))}
              slices={donutSlices}
            />

            {monthlyBudgets.length > 0 ? (
              <Section
                header={
                  <SectionHeader
                    title="Límites del mes"
                    actionLabel="Editar"
                    onAction={() => setViewMode('budgets')}
                  />
                }
              >
                <Card style={{ gap: 16 }}>
                  {monthlyBudgets.map((b) => {
                    const spent = getBudgetSpentAmount(b);
                    const ratio = b.limitAmount > 0 ? spent / b.limitAmount : 0;
                    const diff = Math.abs(b.limitAmount - spent);
                    return (
                      <BudgetLimitRow
                        key={b.id}
                        name={shortName(b.title)}
                        spent={mask(formatMoneyWhole(spent, cur))}
                        limit={mask(formatMoneyWhole(b.limitAmount, cur))}
                        ratio={ratio}
                        remaining={mask(formatMoneyWhole(diff, cur))}
                      />
                    );
                  })}
                </Card>
              </Section>
            ) : null}

            <RemittanceCard
              total={mask(formatMoneyWhole(remittanceYearStats.total, cur))}
              fees={mask(formatMoneyWhole(remittanceYearStats.fees, cur))}
              count={remittanceYearStats.count}
              last={remittanceYearStats.last}
              onPress={() => {
                if (remittanceYearStats.count > 0) {
                  setShowRemittanceDetailSheet(true);
                }
              }}
            />

            {adjustedTxs.length > 0 ? (
              <Section header={<Overline>Gastos modificados</Overline>}>
                <Card style={{ gap: 12 }}>
                  <Row between>
                    <Row gap={10}>
                      <IconTile icon={Edit3} tone="warning" />
                      <Text style={[T.rowTitle, { color: c.text }]}>Gastos olvidados</Text>
                    </Row>
                    <Amount formatted={mask(formatMoney(adjustedTotal, cur, true))} kind="warning" />
                  </Row>
                  <ListGroup>
                    {adjustedTxs.slice(0, 5).map((atx) => (
                      <ListRow
                        key={atx.id}
                        title={accountMap.get(atx.accountId)?.name || 'Cuenta'}
                        subtitle={atx.date}
                        right={<Amount formatted={mask(formatMoney(atx.amount, cur))} kind="warning" />}
                      />
                    ))}
                  </ListGroup>
                </Card>
              </Section>
            ) : null}
          </>
        ) : null}

        {viewMode === 'budgets' ? (
          <>
            <Text style={[T.caption, { color: c.textSecondary }]}>
              Presupuestos independientes: crea los límites que quieras sin modificar tus categorías globales.
            </Text>

            <Card style={{ gap: 12 }}>
              <Row between>
                <Row gap={10}>
                  <IconTile icon={Coffee} tone="warning" />
                  <Text style={[T.cardTitle, { color: c.text }]}>Radar de gastos hormiga</Text>
                </Row>
                <Amount formatted={mask(formatMoneyWhole(antTotalThisMonth, cur))} kind="warning" />
              </Row>
              <ProgressBar
                value={Math.min(1, antPctOfMonth / 100)}
                color={antPctOfMonth > 20 ? c.danger : c.warning}
              />
              <MetaRow
                left={pluralCount(
                  antTransactionsThisMonth.length,
                  'gasto este mes',
                  'gastos este mes',
                  'Sin gastos hormiga este mes'
                )}
                right={
                  <>
                    <Strong num>{Math.round(antPctOfMonth)}%</Strong> del total
                  </>
                }
              />
            </Card>

            <Section
              header={
                <SectionHeader
                  title="Mis presupuestos"
                  count={monthlyBudgets.length}
                  countTone="warning"
                />
              }
            >
              {monthlyBudgets.length === 0 ? (
                <EmptyState
                  icon={PieChart}
                  title="Aún no tienes presupuestos"
                  text="Crea límites mensuales para Comida, Salidas o Gasolina."
                  actionLabel="Crear presupuesto"
                  onAction={handleOpenNewBudget}
                />
              ) : (
                monthlyBudgets.map((b) => {
                  const spent = getBudgetSpentAmount(b);
                  const ratio = b.limitAmount > 0 ? spent / b.limitAmount : 0;
                  const diff = Math.abs(b.limitAmount - spent);
                  return (
                    <Card key={b.id} style={{ gap: 12 }}>
                      <BudgetLimitRow
                        name={shortName(b.title)}
                        spent={mask(formatMoneyWhole(spent, cur))}
                        limit={mask(formatMoneyWhole(b.limitAmount, cur))}
                        ratio={ratio}
                        remaining={mask(formatMoneyWhole(diff, cur))}
                      />
                      <Row gap={S.tileGap}>
                        <Button
                          label="Sumar gasto"
                          icon={Plus}
                          variant="secondary"
                          flex
                          onPress={() => {
                            setAddingSpendBudgetId(b.id);
                            setManualSpendInput('');
                          }}
                        />
                        <IconButton
                          icon={Edit3}
                          label="Editar presupuesto"
                          variant="alt"
                          onPress={() => handleStartEditBudget(b)}
                        />
                        <IconButton
                          icon={Trash2}
                          label="Eliminar presupuesto"
                          variant="alt"
                          onPress={() => {
                            Alert.alert(
                              'Eliminar presupuesto',
                              `¿Eliminar "${b.title}"?`,
                              [
                                { text: 'Cancelar', style: 'cancel' },
                                {
                                  text: 'Eliminar',
                                  style: 'destructive',
                                  onPress: () => deleteMonthlyBudget(b.id),
                                },
                              ]
                            );
                          }}
                        />
                      </Row>
                    </Card>
                  );
                })
              )}
            </Section>
          </>
        ) : null}

        {viewMode === 'runway' ? (
          <>
            <RunwayCard
              days={runway.days}
              progress={runway.progress}
              dailySafe={mask(formatMoneyWhole(runway.dailySafe, cur))}
              nextPaycheck={runway.nextPaycheck}
              onAddIncome={() =>
                router.push({ pathname: '/(tabs)/recurring', params: { tab: 'recurring' } })
              }
            />

            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconTile icon={Compass} tone={runway.canSurviveUntilPaycheck ? 'primary' : 'danger'} />
              <View style={{ flex: 1 }}>
                <Text style={[T.rowTitle, { color: c.text }]}>
                  {runway.canSurviveUntilPaycheck
                    ? `Llegas a salvo a tu próximo ingreso (${runway.daysToNextPaycheck} días)`
                    : `Alerta: te faltarán ${mask(formatMoneyWhole(runway.deficitAtPaycheck, cur))}`}
                </Text>
                <Text style={[T.caption, { color: c.textSecondary }]}>
                  {runway.canSurviveUntilPaycheck
                    ? `Al ritmo actual (${mask(formatMoneyWhole(runway.dailyBurnRate, cur))}/día) te sobrarían ${mask(formatMoneyWhole(runway.leftoverAtPaycheck, cur))}.`
                    : `Para llegar sin apuros limita tu gasto diario a ${mask(formatMoneyWhole(runway.dailySafe, cur))}.`}
                </Text>
              </View>
            </Card>

            <Section header={<Overline>Simular días hasta próximo pago</Overline>}>
              <ChipRow>
                {[7, 14, 15, 30].map((d) => (
                  <Chip
                    key={d}
                    label={`${d} días`}
                    active={customDaysToSalary === d}
                    onPress={() => setCustomDaysToSalary(d)}
                  />
                ))}
                <Chip
                  label="Auto"
                  active={customDaysToSalary === null}
                  onPress={() => setCustomDaysToSalary(null)}
                />
              </ChipRow>
            </Section>
          </>
        ) : null}
      </Screen>

      {/* Hoja inferior: Crear o editar presupuesto */}
      {showAddBudgetModal ? (
        <BottomSheet
          visible={showAddBudgetModal}
          title={editingBudget ? 'Editar presupuesto' : 'Nuevo presupuesto mensual'}
          onClose={() => {
            setShowAddBudgetModal(false);
            setEditingBudget(null);
          }}
          footer={<Button label="Guardar presupuesto" onPress={handleSaveNewBudget} />}
        >
          <ListGroup>
            <FormRow label="Nombre">
              <FormInput
                placeholder="Ej. Comida y Café..."
                value={budgetTitle}
                onChangeText={setBudgetTitle}
              />
            </FormRow>
            <FormRow label="Límite">
              <FormInput
                placeholder="Ej. 450"
                keyboardType="decimal-pad"
                value={budgetLimit}
                onChangeText={setBudgetLimit}
              />
            </FormRow>
          </ListGroup>

          <CategorySelectorField
            label="Vincular con categoría (Opcional)"
            categories={categories.filter((cat) => cat.type === 'expense')}
            selectedId={linkedCategoryId}
            onSelect={setLinkedCategoryId}
            allowEmpty
            emptyLabel="Solo manual (Sin categoría)"
          />

          <FormLabel>Color</FormLabel>
          <ColorSwatchRow
            colors={CATEGORY_COLOR_PALETTE}
            selected={budgetColor}
            onSelect={setBudgetColor}
          />

          <FormLabel>Ícono</FormLabel>
          <ChipRow>
            {GENERAL_ICONS.slice(0, 24).map((ic) => (
              <Pressable key={ic.icon} onPress={() => setBudgetIcon(ic.icon)} accessibilityRole="button">
                <IconTile
                  tone={budgetIcon === ic.icon ? 'primary' : 'neutral'}
                  node={<SmartIcon iconName={ic.icon} color={budgetIcon === ic.icon ? c.primary : c.text} size={18} boxSize={32} />}
                />
              </Pressable>
            ))}
          </ChipRow>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Sumar gasto manual a presupuesto */}
      {addingSpendBudgetId ? (
        <BottomSheet
          visible={Boolean(addingSpendBudgetId)}
          title="Sumar gasto al presupuesto"
          onClose={() => setAddingSpendBudgetId(null)}
          footer={
            <Button
              label="Sumar gasto"
              onPress={async () => {
                const val = parseMoneyInput(manualSpendInput, cur);
                if (val && val > 0 && addingSpendBudgetId) {
                  await addManualSpendToBudget(addingSpendBudgetId, val);
                  hapticSuccess();
                }
                setAddingSpendBudgetId(null);
              }}
            />
          }
        >
          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={manualSpendInput}
                onChangeText={setManualSpendInput}
              />
            </FormRow>
          </ListGroup>
        </BottomSheet>
      ) : null}
      {/* Hoja inferior: Resumen del mes */}
      <MonthSummarySheet
        visible={showMonthSummary}
        yearMonth={summaryTargetMonth}
        onClose={() => setShowMonthSummary(false)}
        onViewDetail={() => {
          setSelectedMonth(summaryTargetMonth);
          setViewMode('chart');
          setShowMonthSummary(false);
        }}
      />

      {/* Hoja inferior: Detalle anual de envíos a familia */}
      {showRemittanceDetailSheet ? (
        <BottomSheet
          visible={showRemittanceDetailSheet}
          title={`Envíos a familia (${targetYear})`}
          onClose={() => setShowRemittanceDetailSheet(false)}
        >
          <StatRow>
            <StatTile label="Enviado" value={mask(formatMoney(remittanceYearStats.total, cur))} />
            <StatTile
              label="Comisiones"
              value={mask(formatMoney(remittanceYearStats.fees, cur))}
              valueColor={c.danger}
            />
          </StatRow>
          <ListGroup>
            {remittanceYearStats.list.map((rtx) => {
              const rateText = rtx.remitRate ? ` · Cambio ${rtx.remitRate}` : '';
              const feeText = rtx.fee && rtx.fee > 0 ? ` · Com. ${mask(formatMoney(rtx.fee, cur))}` : '';
              return (
                <ListRow
                  key={rtx.id}
                  title={rtx.remitCountry || rtx.description}
                  subtitle={`${rtx.date}${feeText}${rateText}`}
                  right={<Amount formatted={mask(formatMoney(rtx.amount, cur))} kind="expense" />}
                />
              );
            })}
          </ListGroup>
        </BottomSheet>
      ) : null}
    </>
  );
}
