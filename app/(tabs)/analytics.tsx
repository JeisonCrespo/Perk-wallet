import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  BackHandler,
} from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFinance } from '../../src/context/FinanceContext';
import { DonutChart } from '../../src/components/DonutChart';
import { GENERAL_ICONS, SmartIcon } from '../../src/components/BrandIcon';
import { KeyboardSafeModal } from '../../src/components/KeyboardSafeModal';
import { CategorySelectorField } from '../../src/components/PickerModal';
import { useTheme, ThemeColors, FONTS, MONEY_TEXT_STYLE } from '../../src/context/ThemeContext';
import { CategoryBreakdown } from '../../src/types/finance';
import { formatMoney } from '../../src/constants/currencies';

export default function AnalyticsAndBudgetsScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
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

  const params = useLocalSearchParams<{ tab?: string }>();
  const [viewMode, setViewMode] = useState<'budgets' | 'chart'>('budgets');
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    if (params.tab === 'budgets' || params.tab === 'chart') {
      setViewMode(params.tab);
    }
  }, [params.tab]);

  // Al cambiar y volver a esta pestaña, siempre volver al inicio (arriba del todo)
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );
  const [selectedType, setSelectedType] = useState<'expense' | 'income'>('expense');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  // Solo cuentas de balance activo (checking, billeteras, efectivo) excluyendo ahorros y dinero ajeno
  const balanceAccounts = useMemo(() => {
    return accounts.filter((acc) => !isOtherPersonAccount(acc) && !isOwnSavingsAccount(acc));
  }, [accounts, isOtherPersonAccount, isOwnSavingsAccount]);

  const balanceAccountIds = useMemo(() => {
    return new Set(balanceAccounts.map((a) => a.id));
  }, [balanceAccounts]);

  // Simulación de días hasta el sueldo si el usuario desea ajustar
  const [customDaysToSalary, setCustomDaysToSalary] = useState<number | null>(null);

  const today = new Date().toISOString().split('T')[0];

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    set.add(today.slice(0, 7));
    for (const t of transactions) {
      if (t.date && t.date.length >= 7) {
        set.add(t.date.slice(0, 7));
      }
    }
    return Array.from(set).sort().reverse();
  }, [transactions, today]);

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
        map.set(tx.categoryId, {
          total: prev.total + tx.amount,
          count: prev.count + 1,
        });
        grandTotal += tx.amount;
      }

      if (selectedType === 'expense' && tx.fee && tx.fee > 0) {
        const feeCatId = 'fee-auto';
        const prev = map.get(feeCatId) || { total: 0, count: 0 };
        map.set(feeCatId, {
          total: prev.total + tx.fee,
          count: prev.count + 1,
        });
        grandTotal += tx.fee;
      }
    }

    const categoriesMap = new Map(categories.map((c) => [c.id, c]));
    const result: CategoryBreakdown[] = [];

    for (const [catId, stats] of map.entries()) {
      if (catId === 'fee-auto') {
        result.push({
          categoryId: 'fee-auto',
          categoryName: 'Comisiones de Envío / Retiro',
          total: stats.total,
          count: stats.count,
          percentage: grandTotal > 0 ? (stats.total / grandTotal) * 100 : 0,
          color: '#F43F5E',
          icon: 'receipt-outline',
        });
        continue;
      }

      const cat = categoriesMap.get(catId);
      result.push({
        categoryId: catId,
        categoryName: cat?.name || 'Sin Categoría',
        total: stats.total,
        count: stats.count,
        percentage: grandTotal > 0 ? (stats.total / grandTotal) * 100 : 0,
        color: cat?.color || '#94A3B8',
        icon: cat?.icon || 'pricetag',
      });
    }

    return result.sort((a, b) => b.total - a.total);
  }, [filteredTx, selectedType, categories]);

  const totalIncome = useMemo(() => {
    return filteredTx
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [filteredTx]);

  const totalExpense = useMemo(() => {
    return filteredTx
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount + (t.fee || 0), 0);
  }, [filteredTx]);

  // CÁLCULOS DE RUNWAY / SUPERVIVENCIA FINANCIERA CON TU SUELDO
  const nextPaycheckItem = useMemo(() => {
    return recurringItems
      .filter((r) => r.type === 'income' && r.active)
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  }, [recurringItems]);

  const autoDaysToPaycheck = useMemo(() => {
    if (!nextPaycheckItem) return null;
    const nextDate = new Date(nextPaycheckItem.nextDueDate);
    const nowDate = new Date(today);
    const diffTime = nextDate.getTime() - nowDate.getTime();
    return Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }, [nextPaycheckItem, today]);

  const daysToNextPaycheck = customDaysToSalary ?? autoDaysToPaycheck ?? 15;

  const currentDayOfMonth = parseInt(today.slice(8, 10), 10) || 1;
  const currentMonthExpenses = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(today.slice(0, 7)))
      .reduce((sum, t) => sum + t.amount + (t.fee || 0), 0);
  }, [transactions, today]);

  const dailyBurnRate = useMemo(() => {
    if (currentMonthExpenses > 0 && currentDayOfMonth > 0) {
      return currentMonthExpenses / currentDayOfMonth;
    }
    if (totalExpense > 0) {
      return totalExpense / 30;
    }
    return 0;
  }, [currentMonthExpenses, currentDayOfMonth, totalExpense]);

  const availableFunds = Math.max(0, includedTotalBalance);

  const runwayDays = useMemo(() => {
    if (dailyBurnRate <= 0) return availableFunds > 0 ? 999 : 0;
    return Math.floor(availableFunds / dailyBurnRate);
  }, [availableFunds, dailyBurnRate]);

  const safeDailyBudget = useMemo(() => {
    if (daysToNextPaycheck <= 0) return availableFunds;
    return availableFunds / daysToNextPaycheck;
  }, [availableFunds, daysToNextPaycheck]);

  const canSurviveUntilPaycheck = runwayDays >= daysToNextPaycheck;
  const leftoverAtPaycheck = Math.max(0, availableFunds - dailyBurnRate * daysToNextPaycheck);
  const deficitAtPaycheck = Math.max(0, dailyBurnRate * daysToNextPaycheck - availableFunds);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (viewMode === 'chart') {
        setViewMode('budgets');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [viewMode]);

  // Modal para Crear / Modificar un Presupuesto Mensual Independiente
  const [showAddBudgetModal, setShowAddBudgetModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState<any | null>(null);
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [linkedCategoryId, setLinkedCategoryId] = useState<string>('');
  const [budgetIcon, setBudgetIcon] = useState('cart-outline');
  const [budgetColor, setBudgetColor] = useState('#10B981');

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
    setBudgetColor('#10B981');
    setShowAddBudgetModal(true);
  };

  // Modal para sumar un gasto rápido directo a un presupuesto
  const [addingSpendBudgetId, setAddingSpendBudgetId] = useState<string | null>(null);
  const [manualSpendInput, setManualSpendInput] = useState('');

  // Radar de Gastos Hormiga del mes actual
  const currentMonthPrefix = new Date().toISOString().slice(0, 7);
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

  const handleSaveNewBudget = async () => {
    const parsedLimit = parseFloat(budgetLimit);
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
  };

  return (
    <View style={styles.container}>
      {/* Selector Superior: Presupuestos del Mes vs Gráfica Circular */}
      <View style={styles.topSwitchRow}>
        <TouchableOpacity
          style={[
            styles.topSwitchBtn,
            viewMode === 'budgets' && styles.topSwitchBtnActive,
          ]}
          onPress={() => setViewMode('budgets')}
        >
          <Ionicons
            name="speedometer-outline"
            size={16}
            color={viewMode === 'budgets' ? colors.onPrimary : colors.textSecondary}
          />
          <Text
            style={[
              styles.topSwitchText,
              viewMode === 'budgets' && styles.topSwitchTextActive,
            ]}
            numberOfLines={1}
          >
            Presupuesto
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.topSwitchBtn,
            viewMode === 'chart' && styles.topSwitchBtnActive,
          ]}
          onPress={() => setViewMode('chart')}
        >
          <Ionicons
            name="pie-chart-outline"
            size={16}
            color={viewMode === 'chart' ? colors.onPrimary : colors.textSecondary}
          />
          <Text
            style={[
              styles.topSwitchText,
              viewMode === 'chart' && styles.topSwitchTextActive,
            ]}
            numberOfLines={1}
          >
            Gráficas
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent}>
        {viewMode === 'budgets' ? (
          <>
            <View style={styles.infoBanner}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.info} />
              <Text style={styles.infoBannerText}>
                Aquí agregas todos los presupuestos mensuales que quieras (ej. Comida $200, Salidas $100) separados de tus categorías. Si te pasas del monto no pasa nada ni se bloquea nada, solo te avisa para tu control.
              </Text>
            </View>

            {/* Tarjeta Especial: Radar de Gastos Hormiga del Mes */}
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 20,
                padding: 16,
                borderWidth: 1,
                borderColor: colors.warning + '55',
                marginBottom: 24,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      backgroundColor: colors.warning + '22',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="cafe-outline" size={20} color={colors.warning} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: colors.text, fontSize: 14, fontFamily: FONTS.bodyBold }} numberOfLines={1}>
                      Radar de Gastos Hormiga
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontFamily: FONTS.body }} numberOfLines={1}>
                      Cafés, snacks, bebidas y salidas
                    </Text>
                  </View>
                </View>
                <Text style={[{ color: colors.warning, fontSize: 17 }, MONEY_TEXT_STYLE]}>
                  {formatMoney(antTotalThisMonth, cur)}
                </Text>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(antPctOfMonth, 100)}%`,
                      backgroundColor: antPctOfMonth > 20 ? colors.danger : colors.warning,
                    },
                  ]}
                />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontFamily: FONTS.bodySemi }}>
                  {antTransactionsThisMonth.length} gasto(s) hormiga este mes
                </Text>
                <Text style={{ color: colors.warning, fontSize: 11, fontFamily: FONTS.bodyBold }}>
                  {antPctOfMonth.toFixed(1)}% del total gastado
                </Text>
              </View>
            </View>

            <View style={styles.headerSpread}>
              <Text style={styles.sectionTitle} numberOfLines={1}>
                Mis Presupuestos ({monthlyBudgets.length})
              </Text>
              <TouchableOpacity
                style={styles.newBudgetBtn}
                onPress={handleOpenNewBudget}
              >
                <Ionicons name="add" size={18} color={colors.onPrimary} />
                <Text style={styles.newBudgetBtnText} numberOfLines={1}>Presupuesto</Text>
              </TouchableOpacity>
            </View>

            {monthlyBudgets.map((b) => {
              const spent = getBudgetSpentAmount(b);
              const limit = b.limitAmount;
              const pct = limit > 0 ? (spent / limit) * 100 : 0;
              const isOver = spent > limit;
              const linkedCat = b.categoryId ? categoryMap.get(b.categoryId) : undefined;

              return (
                <View key={b.id} style={styles.budgetCard}>
                  <View style={styles.breakdownTop}>
                    <View style={styles.breakdownLeft}>
                      <SmartIcon iconName={b.icon} color={b.color} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.budgetTitleText}>{b.title}</Text>
                        <Text style={styles.catCount}>
                          {linkedCat
                            ? `Suma automático gastos de: ${linkedCat.name}`
                            : 'Presupuesto libre / manual'}
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <TouchableOpacity onPress={() => handleStartEditBudget(b)}>
                        <Ionicons name="create-outline" size={18} color={isDark ? '#34D399' : '#059669'} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteMonthlyBudget(b.id)}>
                        <Ionicons name="trash-outline" size={18} color="#64748B" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.budgetNumbersRow}>
                    <Text style={styles.budgetSpentBig}>
                      ${spent.toFixed(2)}{' '}
                      <Text style={styles.budgetLimitSmall}>
                        / ${limit.toFixed(2)} ({pct.toFixed(0)}%)
                      </Text>
                    </Text>

                    <Text
                      style={[
                        styles.budgetStatusBadge,
                        { color: isOver ? '#F87171' : '#4ADE80' },
                      ]}
                    >
                      {isOver
                        ? `Sobrepasado por $${(spent - limit).toFixed(2)}`
                        : `Disponibles: $${(limit - spent).toFixed(2)}`}
                    </Text>
                  </View>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(pct, 100)}%`,
                          backgroundColor: isOver
                            ? '#EF4444'
                            : pct > 80
                            ? '#F59E0B'
                            : '#22C55E',
                        },
                      ]}
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.addManualSpendBtn}
                    onPress={() => {
                      setAddingSpendBudgetId(b.id);
                      setManualSpendInput('');
                    }}
                  >
                    <Ionicons name="add-circle-outline" size={15} color="#CBD5E1" />
                    <Text style={styles.addManualSpendText}>
                      Anote rápido al presupuesto
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </>
        ) : (
          <>
            {/* Selector de Filtro por Mes */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 8 }}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  selectedMonth === 'all' && styles.filterChipActive,
                ]}
                onPress={() => setSelectedMonth('all')}
              >
                <Text style={styles.filterChipText}>Todo el Historial</Text>
              </TouchableOpacity>

              {availableMonths.map((ym) => (
                <TouchableOpacity
                  key={ym}
                  style={[
                    styles.filterChip,
                    selectedMonth === ym && styles.filterChipActive,
                  ]}
                  onPress={() => setSelectedMonth(ym)}
                >
                  <Text style={styles.filterChipText}>Mes: {ym}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Selector de Filtro por Cuenta (Solo cuentas propias de balance disponible, excluyendo ahorros) */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.accountFilterScroll}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  selectedAccountId === 'all' && styles.filterChipActive,
                ]}
                onPress={() => setSelectedAccountId('all')}
              >
                <Text style={styles.filterChipText}>Mi Balance Disponible</Text>
              </TouchableOpacity>

              {balanceAccounts.map((acc) => (
                <TouchableOpacity
                  key={acc.id}
                  style={[
                    styles.filterChip,
                    selectedAccountId === acc.id && styles.filterChipActive,
                  ]}
                  onPress={() => setSelectedAccountId(acc.id)}
                >
                  <Text style={styles.filterChipText}>{acc.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Tarjeta Comparativa Ingresos vs Gastos */}
            <View style={styles.cashflowCard}>
              <View style={styles.cashflowCol}>
                <Text style={styles.cashflowLabel} numberOfLines={1}>INGRESOS</Text>
                <Text style={[styles.cashflowVal, MONEY_TEXT_STYLE, { color: colors.primary }]} numberOfLines={1} adjustsFontSizeToFit>
                  +{formatMoney(totalIncome, cur, true)}
                </Text>
              </View>
              <View style={styles.cashflowDivider} />
              <View style={styles.cashflowCol}>
                <Text style={styles.cashflowLabel} numberOfLines={1}>GASTOS</Text>
                <Text style={[styles.cashflowVal, MONEY_TEXT_STYLE, { color: colors.danger }]} numberOfLines={1} adjustsFontSizeToFit>
                  -{formatMoney(totalExpense, cur, true)}
                </Text>
              </View>
              <View style={styles.cashflowDivider} />
              <View style={styles.cashflowCol}>
                <Text style={styles.cashflowLabel} numberOfLines={1}>FLUJO NETO</Text>
                <Text
                  style={[
                    styles.cashflowVal,
                    { color: totalIncome - totalExpense >= 0 ? '#38BDF8' : '#FB923C' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatMoney(totalIncome - totalExpense, cur, true)}
                </Text>
              </View>
            </View>

            {/* Selector Gastos vs Ingresos para la Gráfica Circular */}
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  selectedType === 'expense' && styles.toggleExpenseActive,
                ]}
                onPress={() => setSelectedType('expense')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    selectedType === 'expense' ? styles.toggleTextActive : styles.toggleTextInactive,
                  ]}
                  numberOfLines={1}
                >
                  Gastos
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  selectedType === 'income' && styles.toggleIncomeActive,
                ]}
                onPress={() => setSelectedType('income')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    selectedType === 'income' ? styles.toggleTextActive : styles.toggleTextInactive,
                  ]}
                  numberOfLines={1}
                >
                  Ingresos
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.chartCard}>
              <DonutChart
                data={breakdown}
                centerLabel={selectedType === 'expense' ? 'Total Gastado' : 'Total Ingresado'}
                currency={cur}
              />

              {breakdown.length === 0 ? (
                <Text style={styles.emptyText}>
                  No hay movimientos registrados para este filtro.
                </Text>
              ) : (
                <View style={styles.legendList}>
                  {breakdown.map((item) => (
                    <View key={item.categoryId} style={styles.breakdownRow}>
                      <View style={styles.breakdownTop}>
                        <View style={[styles.breakdownLeft, { flex: 1, minWidth: 0, marginRight: 8 }]}>
                          <SmartIcon
                            iconName={item.icon}
                            color={item.color}
                            size={18}
                            boxSize={38}
                          />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.catName} numberOfLines={1} ellipsizeMode="tail">
                              {item.categoryName}
                            </Text>
                            <Text style={styles.catCount}>
                              {item.count} {item.count === 1 ? 'movimiento' : 'movimientos'}
                            </Text>
                          </View>
                        </View>

                        <View style={{ alignItems: 'flex-end', marginLeft: 6 }}>
                          <Text style={styles.catTotal} numberOfLines={1} adjustsFontSizeToFit>
                            {formatMoney(item.total, cur, true)}
                          </Text>
                          <Text style={[styles.catPercent, { color: item.color }]}>
                            {item.percentage.toFixed(1)}%
                          </Text>
                        </View>
                      </View>

                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${Math.min(item.percentage, 100)}%`,
                              backgroundColor: item.color,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Tarjeta Aparte: Gráfica / Control de Gastos Modificados (Ajustes de Saldo por Gastos Olvidados) */}
            {(() => {
              const adjustedTxs = filteredTx.filter(
                (t) => t.type === 'expense' && t.categoryId === 'cat-adjusted'
              );
              const adjustedTotal = adjustedTxs.reduce((s, t) => s + t.amount, 0);
              const adjustedPct = totalExpense > 0 ? (adjustedTotal / totalExpense) * 100 : 0;

              return (
                <View style={styles.chartCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          backgroundColor: isDark ? '#451A03' : '#FEF3C7',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="create-outline" size={18} color="#F59E0B" />
                      </View>
                      <View>
                        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>
                          Gastos Modificados
                        </Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                          Diferencias al ajustar saldo (gastos olvidados)
                        </Text>
                      </View>
                    </View>
                    <Text style={{ color: '#F59E0B', fontSize: 16, fontWeight: '900' }}>
                      {formatMoney(adjustedTotal, cur, true)}
                    </Text>
                  </View>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(adjustedPct, 100)}%`,
                          backgroundColor: '#F59E0B',
                        },
                      ]}
                    />
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 6, marginBottom: adjustedTxs.length > 0 ? 10 : 0 }}>
                    {adjustedTxs.length === 0
                      ? 'No hay gastos modificados en este período.'
                      : `${adjustedTxs.length} ${adjustedTxs.length === 1 ? 'ajuste' : 'ajustes'} • Representa el ${adjustedPct.toFixed(1)}% de tus gastos`}
                  </Text>

                  {adjustedTxs.slice(0, 5).map((atx) => {
                    const accName = accountMap.get(atx.accountId)?.name || 'Cuenta';
                    return (
                      <View
                        key={atx.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 7,
                          borderTopWidth: 1,
                          borderTopColor: colors.cardBorder,
                        }}
                      >
                        <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                          <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                            {accName}
                          </Text>
                          <Text style={{ color: colors.textMuted, fontSize: 11 }}>{atx.date}</Text>
                        </View>
                        <Text style={{ color: '#F59E0B', fontSize: 13, fontWeight: '800' }}>
                          -{formatMoney(atx.amount, cur, true)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              );
            })()}

            {/* Runway / Supervivencia Financiera con tu Sueldo */}
            <View style={styles.runwayCard}>
              <View style={styles.runwayHeaderRow}>
                <View
                  style={[
                    styles.runwayBadgeIcon,
                    {
                      backgroundColor: canSurviveUntilPaycheck
                        ? (isDark ? '#052E16' : '#DCFCE7')
                        : (isDark ? '#450A0A' : '#FEE2E2'),
                    },
                  ]}
                >
                  <Ionicons
                    name={canSurviveUntilPaycheck ? 'shield-checkmark-outline' : 'warning-outline'}
                    size={20}
                    color={
                      canSurviveUntilPaycheck
                        ? (isDark ? '#4ADE80' : '#16A34A')
                        : (isDark ? '#F87171' : '#DC2626')
                    }
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                  <Text style={styles.runwayCardTitle} numberOfLines={1}>
                    Runway y Supervivencia Financiera
                  </Text>
                  <Text style={styles.runwayCardSub} numberOfLines={1}>
                    {canSurviveUntilPaycheck
                      ? 'Supervivencia asegurada hasta el próximo sueldo'
                      : 'Cuidado: Tu saldo se agotará antes de cobrar'}
                  </Text>
                </View>
              </View>

              {/* 3 Métricas Principales */}
              <View style={styles.runwayStatsRow}>
                <View style={styles.runwayStatCol}>
                  <Text style={styles.runwayStatLabel} numberOfLines={1}>SALDO DISPONIBLE</Text>
                  <Text style={[styles.runwayStatVal, { color: isDark ? '#38BDF8' : '#0284C7' }]} numberOfLines={1} adjustsFontSizeToFit>
                    ${availableFunds.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </Text>
                </View>
                <View style={styles.runwayDivider} />
                <View style={styles.runwayStatCol}>
                  <Text style={styles.runwayStatLabel} numberOfLines={1}>GASTO DIARIO</Text>
                  <Text style={[styles.runwayStatVal, { color: isDark ? '#F87171' : '#DC2626' }]} numberOfLines={1} adjustsFontSizeToFit>
                    ${dailyBurnRate.toFixed(2)}/día
                  </Text>
                </View>
                <View style={styles.runwayDivider} />
                <View style={styles.runwayStatCol}>
                  <Text style={styles.runwayStatLabel} numberOfLines={1}>TIEMPO RUNWAY</Text>
                  <Text
                    style={[
                      styles.runwayStatVal,
                      { color: runwayDays > 15 ? (isDark ? '#4ADE80' : '#16A34A') : runwayDays >= 7 ? (isDark ? '#FBBF24' : '#D97706') : (isDark ? '#F87171' : '#DC2626') },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {runwayDays >= 999 ? '+90 días' : `${runwayDays} ${runwayDays === 1 ? 'día' : 'días'}`}
                  </Text>
                </View>
              </View>

              {/* Barra Visual de Runway */}
              <View style={styles.runwayProgressBox}>
                <View style={styles.runwayProgressBar}>
                  <View
                    style={[
                      styles.runwayProgressFill,
                      {
                        width: `${Math.min(100, Math.max(8, (runwayDays / 30) * 100))}%`,
                        backgroundColor:
                          runwayDays >= 20 ? '#22C55E' : runwayDays >= 10 ? '#F59E0B' : '#EF4444',
                      },
                    ]}
                  />
                </View>
                <Text style={styles.runwayProgressSub}>
                  {runwayDays >= 30
                    ? 'Excelente: Tienes más de 1 mes de autonomía'
                    : runwayDays >= 15
                    ? 'Buen colchón: Tienes más de 2 semanas cubiertas'
                    : runwayDays >= 7
                    ? 'Atención: Te queda 1 semana de saldo a tu ritmo actual'
                    : 'Crítico: Menos de 7 días de saldo disponible'}
                </Text>
              </View>

              {/* Diagnóstico vs Sueldo */}
              <View
                style={[
                  styles.runwayVerdictBox,
                  {
                    backgroundColor: canSurviveUntilPaycheck
                      ? (isDark ? '#052E16' : '#F0FDF4')
                      : (isDark ? '#450A0A' : '#FEF2F2'),
                    borderColor: canSurviveUntilPaycheck
                      ? (isDark ? '#166534' : '#86EFAC')
                      : (isDark ? '#991B1B' : '#FECACA'),
                  },
                ]}
              >
                <Text
                  style={[
                    styles.runwayVerdictTitle,
                    {
                      color: canSurviveUntilPaycheck
                        ? (isDark ? '#86EFAC' : '#15803D')
                        : (isDark ? '#FCA5A5' : '#B91C1C'),
                    },
                  ]}
                >
                  {canSurviveUntilPaycheck
                    ? `Llegas a salvo al día de tu sueldo (en ${daysToNextPaycheck} días)`
                    : `Alerta: Te faltarán ${formatMoney(deficitAtPaycheck, cur)} para llegar a tu sueldo`}
                </Text>

                <Text
                  style={[
                    styles.runwayVerdictDesc,
                    {
                      color: canSurviveUntilPaycheck
                        ? (isDark ? '#E2E8F0' : '#166534')
                        : (isDark ? '#E2E8F0' : '#991B1B'),
                    },
                  ]}
                >
                  {canSurviveUntilPaycheck
                    ? `A tu ritmo de gasto actual ($${dailyBurnRate.toFixed(2)}/día), tu saldo te durará ${runwayDays >= 999 ? '+90' : runwayDays} días. Al día del sueldo te quedarán aproximadamente $${leftoverAtPaycheck.toFixed(2)} de colchón.`
                    : `A tu ritmo de gasto actual ($${dailyBurnRate.toFixed(2)}/día), tu saldo se agotará en ${runwayDays} días, pero aún faltan ${daysToNextPaycheck} días para cobrar tu sueldo. Para sobrevivir hasta ese día, tu gasto diario máximo no debe superar $${safeDailyBudget.toFixed(2)}/día.`}
                </Text>

                <View style={styles.runwaySafeBudgetRow}>
                  <Ionicons name="calculator-outline" size={16} color={isDark ? '#FDE68A' : '#B45309'} />
                  <Text style={[styles.runwaySafeBudgetText, { color: isDark ? '#FDE68A' : '#92400E' }]}>
                    Gasto diario máximo recomendado:{' '}
                    <Text style={{ fontWeight: '800', color: isDark ? '#FBBF24' : '#B45309' }}>
                      ${safeDailyBudget.toFixed(2)} / día
                    </Text>
                  </Text>
                </View>
              </View>

              {/* Selector de Días hasta el próximo cobro */}
              <View style={{ marginTop: 12 }}>
                <Text style={styles.runwaySelectorLabel}>
                  {nextPaycheckItem
                    ? `Ingreso programado: ${nextPaycheckItem.title} (${nextPaycheckItem.nextDueDate}) • O simula cuándo cobras:`
                    : '¿En cuántos días cobras tu próximo sueldo / ingreso?'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                  {[3, 5, 7, 10, 15, 30].map((d) => (
                    <TouchableOpacity
                      key={d}
                      style={[
                        styles.runwayDaysChip,
                        daysToNextPaycheck === d && styles.runwayDaysChipActive,
                      ]}
                      onPress={() => setCustomDaysToSalary(d)}
                    >
                      <Text
                        style={[
                          styles.runwayDaysChipText,
                          daysToNextPaycheck === d && styles.runwayDaysChipTextActive,
                        ]}
                      >
                        {d}d
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {customDaysToSalary !== null && autoDaysToPaycheck !== null && (
                    <TouchableOpacity
                      style={[styles.runwayDaysChip, { backgroundColor: '#334155' }]}
                      onPress={() => setCustomDaysToSalary(null)}
                    >
                      <Text style={[styles.runwayDaysChipText, { color: '#E2E8F0' }]}>
                        Auto ({autoDaysToPaycheck}d)
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Modal para Agregar / Modificar Presupuesto Mensual */}
      <KeyboardSafeModal
        visible={showAddBudgetModal}
        animationType="slide"
        onClose={() => setShowAddBudgetModal(false)}
      >
        <Text style={styles.modalTitle}>
          {editingBudget ? 'Modificar Presupuesto' : 'Nuevo Presupuesto para el Mes'}
        </Text>

        <Text style={styles.inputLabel}>
          Nombre del Presupuesto (Ej. Comida, Salidas, Juegos...)
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Comida del mes"
          placeholderTextColor="#64748B"
          value={budgetTitle}
          onChangeText={setBudgetTitle}
        />

        <Text style={styles.inputLabel}>Tope / Meta Mensual ({cur})</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. 200.00"
          placeholderTextColor="#64748B"
          keyboardType="decimal-pad"
          value={budgetLimit}
          onChangeText={setBudgetLimit}
        />

        <CategorySelectorField
          label="Opcional: ¿Vincular automáticamente con una categoría de gastos?"
          categories={categories.filter((c) => c.type === 'expense')}
          selectedId={linkedCategoryId}
          onSelect={(catId) => {
            setLinkedCategoryId(catId);
            if (catId) {
              const cat = categoryMap.get(catId);
              if (cat) {
                setBudgetIcon(cat.icon);
                setBudgetColor(cat.color);
                if (!budgetTitle.trim()) setBudgetTitle(cat.name);
              }
            }
          }}
          allowEmpty
          emptyLabel="No vincular (Solo manual)"
        />

        <Text style={styles.inputLabel}>Ícono</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
          {GENERAL_ICONS.slice(0, 24).map((item) => (
            <TouchableOpacity
              key={item.icon}
              style={[
                styles.filterChip,
                budgetIcon === item.icon && styles.filterChipActive,
              ]}
              onPress={() => setBudgetIcon(item.icon)}
            >
              <Text style={styles.filterChipText}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setShowAddBudgetModal(false)}
          >
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveNewBudget}>
            <Text style={styles.saveBtnText}>
              {editingBudget ? 'Guardar Cambios' : 'Guardar Presupuesto'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal para Anotar Gasto Manual a un Presupuesto */}
      <KeyboardSafeModal
        visible={Boolean(addingSpendBudgetId)}
        animationType="fade"
        onClose={() => setAddingSpendBudgetId(null)}
      >
        <Text style={styles.modalTitle}>Sumar al Presupuesto</Text>
        <Text style={styles.inputLabel}>Monto a sumar a lo gastado este mes ({cur})</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. 25.00"
          placeholderTextColor="#64748B"
          keyboardType="decimal-pad"
          value={manualSpendInput}
          onChangeText={setManualSpendInput}
        />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setAddingSpendBudgetId(null)}
          >
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={async () => {
              if (addingSpendBudgetId) {
                const amt = parseFloat(manualSpendInput);
                if (!isNaN(amt) && amt !== 0) {
                  await addManualSpendToBudget(addingSpendBudgetId, amt);
                }
                setAddingSpendBudgetId(null);
              }
            }}
          >
            <Text style={styles.saveBtnText}>Sumar</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    topSwitchRow: {
      flexDirection: 'row',
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 6,
      gap: 8,
    },
    topSwitchBtn: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    topSwitchBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    topSwitchText: { color: colors.textMuted, fontFamily: FONTS.bodyBold, fontSize: 13 },
    topSwitchTextActive: { color: colors.onPrimary, fontFamily: FONTS.bodyBold },
    scrollContent: { padding: 20, paddingBottom: 40 },
    infoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surfaceAlt,
      padding: 16,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 24,
    },
    infoBannerText: { flex: 1, color: colors.textSecondary, fontFamily: FONTS.body, fontSize: 12, lineHeight: 17 },
    headerSpread: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    sectionTitle: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 17 },
    newBudgetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingHorizontal: 14,
      minHeight: 44,
      borderRadius: 14,
      gap: 4,
    },
    newBudgetBtnText: { color: colors.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 12 },
    budgetCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    budgetTitleText: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 16 },
    budgetNumbersRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginTop: 10,
      marginBottom: 6,
    },
    budgetSpentBig: { color: colors.text, fontSize: 18, ...MONEY_TEXT_STYLE },
    budgetLimitSmall: { color: colors.textMuted, fontSize: 13, ...MONEY_TEXT_STYLE },
    budgetStatusBadge: { fontSize: 12, fontFamily: FONTS.bodyBold },
    addManualSpendBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 12,
      minHeight: 44,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
    },
    addManualSpendText: { color: colors.textSecondary, fontSize: 12, fontFamily: FONTS.bodySemi },
    accountFilterScroll: { marginBottom: 16 },
    filterChip: {
      paddingHorizontal: 14,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 8,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: { color: colors.text, fontSize: 12, fontFamily: FONTS.bodySemi },
    cashflowCard: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 24,
    },
    cashflowCol: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 4 },
    cashflowDivider: { width: 1, backgroundColor: colors.border, marginHorizontal: 6 },
    cashflowLabel: { color: colors.textMuted, fontFamily: FONTS.bodyBold, fontSize: 10 },
    cashflowVal: { fontSize: 15, marginTop: 4, ...MONEY_TEXT_STYLE },
    toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    toggleBtn: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 8,
      borderRadius: 14,
      backgroundColor: colors.surface,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      minWidth: 0,
    },
    toggleExpenseActive: { backgroundColor: colors.danger, borderColor: colors.danger },
    toggleIncomeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    toggleText: { fontSize: 12 },
    toggleTextActive: { color: colors.onPrimary, fontFamily: FONTS.bodyBold },
    toggleTextInactive: { color: colors.textSecondary, fontFamily: FONTS.bodyBold },
    chartCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 24,
    },
    runwayCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 8,
      marginBottom: 24,
    },
    runwayHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    runwayBadgeIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    runwayCardTitle: {
      color: colors.text,
      fontSize: 15,
      fontFamily: FONTS.bodyBold,
    },
    runwayCardSub: {
      color: colors.textMuted,
      fontSize: 11,
      marginTop: 2,
      fontFamily: FONTS.bodySemi,
    },
    runwayStatsRow: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    runwayStatCol: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    runwayDivider: {
      width: 1,
      backgroundColor: colors.border,
      marginHorizontal: 4,
    },
    runwayStatLabel: {
      color: colors.textMuted,
      fontSize: 9,
      fontFamily: FONTS.bodyBold,
      letterSpacing: 0.5,
    },
    runwayStatVal: {
      color: colors.text,
      fontSize: 15,
      ...MONEY_TEXT_STYLE,
      marginTop: 4,
    },
    runwayProgressBox: {
      marginBottom: 12,
    },
    runwayProgressBar: {
      height: 8,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      overflow: 'hidden',
    },
    runwayProgressFill: {
      height: '100%',
      borderRadius: 999,
    },
    runwayProgressSub: {
      color: colors.textMuted,
      fontSize: 11,
      fontFamily: FONTS.bodySemi,
      marginTop: 5,
      textAlign: 'center',
    },
    runwayVerdictBox: {
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      marginBottom: 8,
    },
    runwayVerdictTitle: {
      fontSize: 13,
      fontFamily: FONTS.bodyBold,
      marginBottom: 4,
    },
    runwayVerdictDesc: {
      color: colors.textSecondary,
      fontFamily: FONTS.body,
      fontSize: 12,
      lineHeight: 18,
    },
    runwaySafeBudgetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    runwaySafeBudgetText: {
      color: colors.warning,
      fontSize: 12,
      fontFamily: FONTS.bodySemi,
    },
    runwaySelectorLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontFamily: FONTS.bodySemi,
      marginBottom: 4,
    },
    runwayDaysChip: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    runwayDaysChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    runwayDaysChipText: {
      color: colors.textMuted,
      fontSize: 11,
      fontFamily: FONTS.bodyBold,
    },
    runwayDaysChipTextActive: {
      color: colors.onPrimary,
      fontFamily: FONTS.bodyBold,
    },
    emptyText: {
      color: colors.textMuted,
      fontFamily: FONTS.body,
      textAlign: 'center',
      marginVertical: 20,
    },
    legendList: { marginTop: 12 },
    breakdownRow: {
      marginBottom: 16,
    },
    breakdownTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    breakdownLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    catName: { color: colors.text, fontSize: 14, fontFamily: FONTS.bodyBold },
    catCount: { color: colors.textMuted, fontSize: 11, marginTop: 1, fontFamily: FONTS.bodySemi },
    catTotal: { color: colors.text, fontSize: 15, ...MONEY_TEXT_STYLE },
    catPercent: { fontSize: 12, ...MONEY_TEXT_STYLE, marginTop: 1 },
    progressTrack: {
      height: 7,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 999,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: isDark ? 'rgba(7, 19, 15, 0.85)' : 'rgba(11, 31, 24, 0.5)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      borderTopWidth: 1,
      borderColor: colors.border,
    },
    modalTitle: { color: colors.text, fontSize: 18, fontFamily: FONTS.bodyBold, marginBottom: 10 },
    inputLabel: { color: colors.textMuted, fontSize: 12, fontFamily: FONTS.bodySemi, marginTop: 8, marginBottom: 4 },
    input: {
      backgroundColor: colors.surfaceAlt,
      color: colors.text,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      minHeight: 44,
      fontFamily: FONTS.body,
      fontSize: 15,
    },
    cancelBtn: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    cancelBtnText: { color: colors.textSecondary, fontFamily: FONTS.bodyBold },
    saveBtn: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: 'center',
    },
    saveBtnText: { color: colors.onPrimary, fontFamily: FONTS.bodyBold },
  });
