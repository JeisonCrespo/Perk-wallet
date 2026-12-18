import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SectionList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Switch,
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFinance } from '../../src/context/FinanceContext';
import { Transaction, TransactionType, RecurringItem } from '../../src/types/finance';
import { SmartIcon } from '../../src/components/BrandIcon';
import { TransactionRow } from '../../src/components/TransactionRow';
import { KeyboardSafeModal } from '../../src/components/KeyboardSafeModal';
import { AccountSelectorField, CategorySelectorField } from '../../src/components/PickerModal';
import { DateField } from '../../src/components/DatePickerModal';
import { OnboardingView } from '../../src/components/OnboardingView';
import { useTheme, ThemeColors, FONTS, MONEY_TEXT_STYLE } from '../../src/context/ThemeContext';
import { formatMoney, getCurrencyPrefix, POPULAR_CURRENCIES } from '../../src/constants/currencies';

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const {
    accounts,
    categories,
    accountMap,
    categoryMap,
    transactions,
    recurringItems,
    savingsGoals,
    includedTotalBalance,
    ownSavingsBalance,
    excludedTotalBalance,
    otherPeopleTotalBalance,
    netWorthBalance,
    hideOtherMoney,
    toggleHideOtherMoney,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    addTransaction,
    updateTransaction,
    importBankMovementsText,
    transferBetweenAccounts,
    deleteTransaction,
    confirmRecurringItem,
    postponeRecurringItem,
    skipRecurringCycle,
    userProfile,
    updateUserProfile,
    hasCompletedOnboarding,
    setHasCompletedOnboarding,
  } = useFinance();

  const cur = userProfile.currency || 'USD';
  const curPrefix = getCurrencyPrefix(cur);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');

  const scrollRef = useRef<SectionList<Transaction, { title: string; date: string; dayTotal: number; data: Transaction[] }> | null>(null);

  // Al cambiar y volver a esta pestaña, siempre volver al inicio (arriba del todo)
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.getScrollResponder()?.scrollTo?.({ y: 0, animated: false });
    }, [])
  );

  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editTxType, setEditTxType] = useState<TransactionType>('expense');
  const [editTxAmount, setEditTxAmount] = useState('');
  const [editTxFee, setEditTxFee] = useState('');
  const [editTxDesc, setEditTxDesc] = useState('');
  const [editTxDate, setEditTxDate] = useState('');
  const [editTxAccId, setEditTxAccId] = useState('');
  const [editTxToAccId, setEditTxToAccId] = useState('');
  const [editTxCatId, setEditTxCatId] = useState('');
  const [editTxIsAnt, setEditTxIsAnt] = useState(false);
  const [showGWalletModal, setShowGWalletModal] = useState(false);
  const [gWalletAmount, setGWalletAmount] = useState('');
  const [gWalletMerchant, setGWalletMerchant] = useState('');
  const [gWalletText, setGWalletText] = useState('');
  const [gWalletAccId, setGWalletAccId] = useState('');

  // Modal Rápido y Filtro de Gastos Hormiga
  const [showAntModal, setShowAntModal] = useState(false);
  const [antAmount, setAntAmount] = useState('');
  const [antPreset, setAntPreset] = useState('Café / Starbucks');
  const [antCustomDesc, setAntCustomDesc] = useState('');
  const [antAccId, setAntAccId] = useState('');
  const [onlyAntFilter, setOnlyAntFilter] = useState(false);

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [description, setDescription] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [toAccountId, setToAccountId] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [isAntExpense, setIsAntExpense] = useState(false);

  // Buscador con debounce de 200 ms y Filtro por Mes en Historial
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  // Menú "Más" para ítems Por Confirmar
  const [moreRecurringItem, setMoreRecurringItem] = useState<RecurringItem | null>(null);

  // Límite de movimientos en pantalla principal + Calendario "Ver más"
  const MAX_RECENT_TX = 6;
  const [showCalendarHistoryModal, setShowCalendarHistoryModal] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedCalDate, setSelectedCalDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Ordenar cuentas para registrar movimientos: solo cuentas de la moneda activa (activas primero, luego ahorros, luego ajenas)
  const sortedAccountsForSelection = useMemo(() => {
    const curAccounts = accounts.filter((a) => (a.currency || 'USD') === cur);
    const ownActive = curAccounts.filter((a) => !isOtherPersonAccount(a) && !isOwnSavingsAccount(a));
    const ownSavings = curAccounts.filter((a) => !isOtherPersonAccount(a) && isOwnSavingsAccount(a));
    const otherPeople = curAccounts.filter((a) => isOtherPersonAccount(a));
    return [...ownActive, ...ownSavings, ...otherPeople];
  }, [accounts, cur, isOtherPersonAccount, isOwnSavingsAccount]);

  const today = new Date().toISOString().split('T')[0];
  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }, []);
  const [txDate, setTxDate] = useState(today);

  const dueRecurring = useMemo(() => {
    return recurringItems.filter((item) => {
      if (item.nextDueDate > today) return false;
      const acc = accountMap.get(item.accountId);
      return (acc?.currency || 'USD') === cur;
    });
  }, [recurringItems, accountMap, today, cur]);

  // Obtener lista única de meses (YYYY-MM) presentes en las transacciones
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

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const txAcc = accountMap.get(tx.accountId);
      if ((txAcc?.currency || 'USD') !== cur) return false;

      const matchesMonth =
        selectedMonth === 'all' || tx.date.startsWith(selectedMonth);

      if (!matchesMonth) return false;
      if (onlyAntFilter && !(tx.isAntExpense || tx.categoryId === 'cat-ant')) {
        return false;
      }
      if (!debouncedSearchQuery.trim()) return true;

      const q = debouncedSearchQuery.toLowerCase();
      const cat = categoryMap.get(tx.categoryId);
      const acc = accountMap.get(tx.accountId);
      return (
        tx.description.toLowerCase().includes(q) ||
        (cat?.name.toLowerCase().includes(q) ?? false) ||
        (acc?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [transactions, selectedMonth, onlyAntFilter, debouncedSearchQuery, categoryMap, accountMap, cur]);

  // Resumen mensual de Gastos Hormiga
  const currentMonthPrefix = today.slice(0, 7);
  const antExpensesThisMonth = useMemo(() => {
    return transactions.filter(
      (tx) =>
        tx.type === 'expense' &&
        tx.date.startsWith(currentMonthPrefix) &&
        (tx.isAntExpense || tx.categoryId === 'cat-ant')
    );
  }, [transactions, currentMonthPrefix]);

  const antMonthTotal = useMemo(() => {
    return antExpensesThisMonth.reduce((sum, tx) => sum + tx.amount + (tx.fee || 0), 0);
  }, [antExpensesThisMonth]);

  const filteredTotalExpense = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount + (t.fee || 0), 0);
  }, [filteredTransactions]);

  const runwayMetrics = useMemo(() => {
    const curPrefix = today.slice(0, 7);
    const daysElapsed = Math.max(1, parseInt(today.slice(8, 10), 10) || 1);
    const monthExpenses = transactions
      .filter((t) => {
        if (t.type !== 'expense' || !t.date.startsWith(curPrefix)) return false;
        const acc = accountMap.get(t.accountId);
        return (acc?.currency || 'USD') === cur;
      })
      .reduce((sum, t) => sum + t.amount + (t.fee || 0), 0);

    const dailyBurnRate = monthExpenses / daysElapsed;
    const availableFunds = Math.max(0, includedTotalBalance);
    const runwayDays =
      dailyBurnRate <= 0
        ? availableFunds > 0
          ? 999
          : 0
        : Math.floor(availableFunds / dailyBurnRate);

    const nextIncome = recurringItems
      .filter((r) => {
        if (r.type !== 'income') return false;
        const acc = accountMap.get(r.accountId);
        return (acc?.currency || 'USD') === cur;
      })
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];

    let daysToNextPaycheck = 15;
    if (nextIncome) {
      const diffMs = new Date(`${nextIncome.nextDueDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime();
      daysToNextPaycheck = Math.max(1, Math.ceil(diffMs / 86400000));
    }

    const ratio = daysToNextPaycheck > 0 ? Math.min(1, runwayDays / daysToNextPaycheck) : 1;
    return {
      dailyBurnRate,
      runwayDays,
      daysToNextPaycheck,
      progressPct: Math.round(ratio * 100),
      isHealthy: runwayDays >= daysToNextPaycheck,
    };
  }, [transactions, accounts, cur, today, includedTotalBalance, recurringItems]);

  const groupedTransactionSections = useMemo(() => {
    const slice = filteredTransactions.slice(0, MAX_RECENT_TX);
    const groups: { title: string; date: string; dayTotal: number; data: Transaction[] }[] = [];
    const map = new Map<string, { title: string; date: string; dayTotal: number; data: Transaction[] }>();
    for (const tx of slice) {
      let g = map.get(tx.date);
      if (!g) {
        const label = tx.date === today ? 'Hoy' : tx.date === yesterday ? 'Ayer' : tx.date;
        g = { title: label, date: tx.date, dayTotal: 0, data: [] };
        map.set(tx.date, g);
        groups.push(g);
      }
      g.data.push(tx);
      if (tx.type === 'income') {
        g.dayTotal += tx.amount;
      } else if (tx.type === 'expense') {
        g.dayTotal -= tx.amount + (tx.fee || 0);
      }
    }
    return groups;
  }, [filteredTransactions, today, yesterday]);

  const handlePressTx = useCallback(
    (tx: Transaction) => {
      setEditingTx(tx);
      setEditTxType(tx.type);
      setEditTxAmount(String(tx.amount));
      setEditTxFee(tx.fee ? String(tx.fee) : '');
      setEditTxDesc(tx.description);
      setEditTxDate(tx.date);
      setEditTxAccId(tx.accountId);
      setEditTxToAccId(tx.toAccountId || accounts[1]?.id || accounts[0]?.id || '');
      setEditTxCatId(tx.categoryId);
      setEditTxIsAnt(Boolean(tx.isAntExpense || tx.categoryId === 'cat-ant'));
    },
    [accounts]
  );

  const openNewTransactionModal = (initialType: TransactionType = 'expense') => {
    setTxType(initialType);
    setSelectedAccountId(sortedAccountsForSelection[0]?.id || accounts[0]?.id || '');
    setToAccountId(sortedAccountsForSelection[1]?.id || sortedAccountsForSelection[0]?.id || accounts[0]?.id || '');
    const defaultCat = categories.find(
      (c) => c.type === (initialType === 'income' ? 'income' : 'expense')
    );
    setSelectedCategoryId(defaultCat?.id || '');
    setAmount('');
    setFee('');
    setDescription('');
    setTxDate(today);
    setIsAntExpense(false);
    setShowAddModal(true);
  };

  const handleSaveTransaction = async () => {
    const parsedAmount = parseFloat(amount.replace(',', '.'));
    const parsedFee = parseFloat(fee.replace(',', '.')) || 0;

    if (!parsedAmount || parsedAmount <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto mayor a 0.');
      return;
    }
    if (!selectedAccountId) {
      Alert.alert('Falta la cuenta', 'Selecciona o crea una cuenta bancaria primero.');
      return;
    }

    try {
      if (txType === 'transfer') {
        if (!toAccountId || selectedAccountId === toAccountId) {
          Alert.alert(
            'Cuentas iguales',
            'Elige una cuenta de origen y una cuenta de destino diferentes.'
          );
          return;
        }
        await transferBetweenAccounts({
          fromAccountId: selectedAccountId,
          toAccountId,
          amount: parsedAmount,
          fee: parsedFee,
          description: description.trim() || undefined,
          date: txDate || today,
        });
        setShowAddModal(false);
        return;
      }

      const finalCatId =
        selectedCategoryId ||
        categories.find((c) => c.type === (txType === 'income' ? 'income' : 'expense'))?.id;
      if (!finalCatId) {
        Alert.alert('Falta la categoría', 'Selecciona una categoría para continuar.');
        return;
      }

      await addTransaction({
        accountId: selectedAccountId,
        categoryId: finalCatId,
        type: txType,
        amount: parsedAmount,
        fee: parsedFee,
        description:
          description.trim() || (txType === 'expense' ? 'Gasto manual' : 'Ingreso manual'),
        date: txDate || today,
        isAntExpense: txType === 'expense' ? (isAntExpense || finalCatId === 'cat-ant') : false,
      });
      setShowAddModal(false);
    } catch (err: any) {
      Alert.alert('Error al guardar', err?.message || 'No se pudo registrar el movimiento.');
    }
  };

  return (
    <View style={styles.container}>
      <SectionList
        ref={scrollRef}
        sections={groupedTransactionSections}
        keyExtractor={(item) => item.id}
        initialNumToRender={12}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        renderSectionHeader={({ section }) => (
          <View style={[styles.dayGroupHeader, { paddingHorizontal: 20 }]}>
            <Text style={styles.dayGroupDate}>{section.title}</Text>
            <Text
              style={[
                styles.dayGroupTotal,
                MONEY_TEXT_STYLE,
                {
                  color:
                    section.dayTotal > 0
                      ? colors.primary
                      : section.dayTotal < 0
                      ? colors.danger
                      : colors.textSecondary,
                },
              ]}
            >
              {section.dayTotal > 0 ? '+' : section.dayTotal < 0 ? '-' : ''}
              {formatMoney(Math.abs(section.dayTotal), cur)}
            </Text>
          </View>
        )}
        renderItem={({ item: tx }) => (
          <View style={{ paddingHorizontal: 20 }}>
            <TransactionRow
              tx={tx}
              category={categoryMap.get(tx.categoryId)}
              account={accountMap.get(tx.accountId)}
              destAccount={tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined}
              currency={cur}
              colors={colors}
              onPress={handlePressTx}
            />
          </View>
        )}
        ListEmptyComponent={
          <View style={{ paddingHorizontal: 20 }}>
            <View style={styles.emptyState}>
              <Ionicons name="sparkles-outline" size={30} color={colors.info} />
              <Text style={styles.emptyStateTitle}>Sin movimientos que coincidan</Text>
              <Text style={styles.emptyStateSub}>
                Usa los botones de arriba para anotar un gasto, ingreso o transferencia.
              </Text>
            </View>
          </View>
        }
        ListFooterComponent={
          filteredTransactions.length > 0 ? (
            <View style={{ paddingHorizontal: 20 }}>
              <TouchableOpacity
                style={styles.calendarMoreBtn}
                activeOpacity={0.75}
                onPress={() => {
                  setSelectedCalDate(today);
                  const now = new Date();
                  setCalMonth({ year: now.getFullYear(), month: now.getMonth() });
                  setShowCalendarHistoryModal(true);
                }}
              >
                <Ionicons name="calendar-outline" size={18} color={colors.info} />
                <Text style={styles.calendarMoreBtnText}>
                  {filteredTransactions.length > MAX_RECENT_TX
                    ? `Ver más en Calendario (${filteredTransactions.length - MAX_RECENT_TX} más)`
                    : `Ver historial en Calendario (${filteredTransactions.length})`}
                </Text>
              </TouchableOpacity>
            </View>
          ) : undefined
        }
        ListHeaderComponent={
          <>
        {/* Encabezado Superior Continuo Estilo Mockup (Sin doble barra) */}
        <View style={[styles.topHeaderArea, { paddingTop: Math.max(insets.top + 8, 34) }]}>
          <View style={styles.topProfileBar}>
            <TouchableOpacity
              style={styles.profileInfoRow}
              onPress={() => router.push('/(tabs)/categories')}
              activeOpacity={0.7}
            >
              <View style={styles.avatarCircle}>
                {userProfile.avatarUri ? (
                  <Image source={{ uri: userProfile.avatarUri }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitial}>
                    {(userProfile.name || 'J').charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.greetingText}>Hola, de nuevo</Text>
                <Text style={styles.profileNameText}>{userProfile.name || 'Usuario'}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => router.push('/(tabs)/categories')}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {dueRecurring.length > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>
          </View>

          {/* Tarjeta de Saldo (radio 28) */}
          <View style={styles.heroCard}>
            <View style={styles.heroHeaderRow}>
              <Text style={styles.heroLabel}>Saldo disponible</Text>

              <TouchableOpacity
                style={styles.currencyBadge}
                onPress={() => {
                  setCurrencySearch('');
                  setShowCurrencyModal(true);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.currencyBadgeText}>{cur}</Text>
                <Ionicons name="chevron-down" size={14} color={colors.primary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.heroBalance} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(includedTotalBalance, cur, true)}
            </Text>

            {/* Desglose de Sub-balances: Mis Ahorros, Dinero Ajeno, Patrimonio */}
            <View style={styles.subBalancesRow}>
              <View style={styles.subBalanceBox}>
                <Text style={styles.subBalanceLabel} numberOfLines={1}>Mis ahorros</Text>
                <Text style={[styles.subBalanceValue, { color: colors.primary }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(ownSavingsBalance, cur, true)}
                </Text>
              </View>
              <View style={styles.subBalanceDivider} />
              <TouchableOpacity
                style={styles.subBalanceBox}
                onPress={toggleHideOtherMoney}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.subBalanceLabel} numberOfLines={1}>Dinero ajeno</Text>
                  <Ionicons
                    name={hideOtherMoney ? 'eye-off-outline' : 'eye-outline'}
                    size={12}
                    color={colors.textSecondary}
                  />
                </View>
                <Text style={[styles.subBalanceValue, { color: colors.warning }]} numberOfLines={1} adjustsFontSizeToFit>
                  {hideOtherMoney
                    ? '••••••'
                    : formatMoney(otherPeopleTotalBalance, cur, true)}
                </Text>
              </TouchableOpacity>
              <View style={styles.subBalanceDivider} />
              <View style={styles.subBalanceBox}>
                <Text style={styles.subBalanceLabel} numberOfLines={1}>Patrimonio</Text>
                <Text style={[styles.subBalanceValue, { color: colors.info }]} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(netWorthBalance, cur, true)}
                </Text>
              </View>
            </View>

            {/* Desglose de cuentas separadas / dinero ajeno */}
            {accounts.some((a) => isOtherPersonAccount(a)) && (
              <View style={styles.separatedBoxInHero}>
                <TouchableOpacity
                  onPress={toggleHideOtherMoney}
                  activeOpacity={0.7}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    minHeight: 36,
                    marginBottom: hideOtherMoney ? 0 : 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 }}>
                    <Ionicons name="people-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.separatedTitleText} numberOfLines={1}>
                      Cuentas separadas / Dinero ajeno
                    </Text>
                    <Text style={styles.separatedBadgeText}>
                      {hideOtherMoney ? '(Oculto)' : ''}
                    </Text>
                  </View>
                  {otherPeopleTotalBalance > 0 && (
                    <Text style={styles.separatedSumText} numberOfLines={1} adjustsFontSizeToFit>
                      {hideOtherMoney
                        ? '••••••'
                        : formatMoney(otherPeopleTotalBalance, cur)}
                    </Text>
                  )}
                </TouchableOpacity>

                {!hideOtherMoney && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {accounts
                      .filter((a) => isOtherPersonAccount(a))
                      .map((sep) => (
                        <View key={sep.id} style={styles.separatedPill}>
                          <Text style={styles.separatedPillText} numberOfLines={1} ellipsizeMode="tail">
                            {sep.ownerName ? `${sep.ownerName}: ` : `${sep.name}: `}
                            <Text style={MONEY_TEXT_STYLE}>
                              {formatMoney(sep.balance, cur)}
                            </Text>
                          </Text>
                        </View>
                      ))}
                  </View>
                )}
              </View>
            )}
          </View>

          {/* 4 Acciones rápidas circulares */}
          <View style={styles.quickCircleRow}>
            <TouchableOpacity
              style={styles.quickCircleItem}
              onPress={() => openNewTransactionModal('expense')}
              activeOpacity={0.8}
            >
              <View style={[styles.quickCircleBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <Ionicons name="add" size={22} color={colors.onPrimary} />
              </View>
              <Text style={styles.quickCircleLabel}>Registrar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCircleItem}
              onPress={() => openNewTransactionModal('transfer')}
              activeOpacity={0.8}
            >
              <View style={styles.quickCircleBtn}>
                <Ionicons name="swap-horizontal-outline" size={20} color={colors.text} />
              </View>
              <Text style={styles.quickCircleLabel}>Pasar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCircleItem}
              onPress={() => {
                setAntAccId(sortedAccountsForSelection[0]?.id || accounts[0]?.id || '');
                setAntAmount('');
                setAntPreset('Café / Starbucks');
                setAntCustomDesc('');
                setShowAntModal(true);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.quickCircleBtn}>
                <Ionicons name="cafe-outline" size={20} color={colors.warning} />
              </View>
              <Text style={styles.quickCircleLabel}>Hormiga</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCircleItem}
              onPress={() => {
                setCalMonth({ year: new Date().getFullYear(), month: new Date().getMonth() });
                setSelectedCalDate(today);
                setShowCalendarHistoryModal(true);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.quickCircleBtn}>
                <Ionicons name="calendar-outline" size={20} color={colors.info} />
              </View>
              <Text style={styles.quickCircleLabel}>Calendario</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20 }}>

        {/* Tarjeta de Runway con barra de progreso */}
        <TouchableOpacity
          style={styles.runwayCard}
          activeOpacity={0.85}
          onPress={() => router.push({ pathname: '/(tabs)/analytics', params: { tab: 'budgets' } })}
        >
          <View style={styles.runwayHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={styles.runwayIconBox}>
                <Ionicons
                  name="speedometer-outline"
                  size={20}
                  color={runwayMetrics.isHealthy ? colors.primary : colors.warning}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.runwayTitle}>Runway financiero</Text>
                <Text style={styles.runwaySub}>
                  Gasto diario promedio: {formatMoney(runwayMetrics.dailyBurnRate, cur)}/día
                </Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text
                style={[
                  styles.runwayDaysValue,
                  { color: runwayMetrics.isHealthy ? colors.primary : colors.warning },
                ]}
              >
                {runwayMetrics.runwayDays >= 999 ? '999+' : runwayMetrics.runwayDays} días
              </Text>
              <Text style={styles.runwayDaysHint}>
                Próx. ingreso en {runwayMetrics.daysToNextPaycheck}d
              </Text>
            </View>
          </View>

          <View style={styles.runwayProgressBg}>
            <View
              style={[
                styles.runwayProgressFill,
                {
                  width: `${Math.max(4, runwayMetrics.progressPct)}%`,
                  backgroundColor: runwayMetrics.isHealthy ? colors.primary : colors.warning,
                },
              ]}
            />
          </View>

          <View style={styles.runwayFooterRow}>
            <Text style={styles.runwayFooterText}>
              {runwayMetrics.isHealthy
                ? 'Tu saldo cubre hasta el próximo ingreso'
                : 'Ritmo de gasto por encima del próximo ingreso'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.runwayLinkText}>Presupuesto</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.primary} />
            </View>
          </View>
        </TouchableOpacity>

        {/* Mis metas */}
        {savingsGoals.length > 0 && (
          <View style={styles.goalsSection}>
            <View style={styles.sectionHeaderSpread}>
              <Text style={styles.sectionTitle}>Mis metas</Text>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/recurring')}
                style={{ minHeight: 36, justifyContent: 'center' }}
              >
                <Text style={styles.viewAllText}>Ver todas</Text>
              </TouchableOpacity>
            </View>

            {savingsGoals.slice(0, 2).map((goal) => {
              const pct = goal.targetAmount > 0 ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100) : 0;
              return (
                <View key={goal.id} style={styles.goalCard}>
                  <View style={styles.goalTopRow}>
                    <View style={styles.goalIconCircle}>
                      <Ionicons name="leaf-outline" size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.goalTitle}>{goal.title}</Text>
                      <Text style={[styles.goalSub, MONEY_TEXT_STYLE]}>
                        {formatMoney(goal.savedAmount, cur)} / {formatMoney(goal.targetAmount, cur)}
                      </Text>
                    </View>
                    <Text style={[styles.goalPctText, MONEY_TEXT_STYLE]}>{pct.toFixed(0)}%</Text>
                  </View>
                  <View style={styles.goalProgressBarBg}>
                    <View style={[styles.goalProgressBarFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Por confirmar */}
        {dueRecurring.length > 0 && (
          <View style={styles.pendingSection}>
            <View style={styles.sectionHeader}>
              <Ionicons name="notifications-outline" size={20} color={colors.warning} />
              <Text style={styles.pendingTitle}>
                Por confirmar ({dueRecurring.length}) — No se aplican solos
              </Text>
            </View>

            {dueRecurring.map((rec) => {
              const acc = accountMap.get(rec.accountId);
              const cat = categoryMap.get(rec.categoryId);
              return (
                <View key={rec.id} style={styles.pendingCard}>
                  <View style={styles.pendingTopRow}>
                    <SmartIcon
                      iconName={cat?.icon}
                      color={cat?.color}
                      titleForAutoBrand={rec.title}
                      size={20}
                      boxSize={40}
                    />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.pendingItemTitle}>{rec.title}</Text>
                      <Text style={styles.pendingItemSub}>
                        {acc?.name || 'Cuenta'} • Programado: {rec.nextDueDate}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.pendingAmount,
                        MONEY_TEXT_STYLE,
                        { color: rec.type === 'income' ? colors.primary : colors.danger },
                      ]}
                    >
                      {rec.type === 'income' ? '+' : '-'}{formatMoney(rec.amount, cur)}
                    </Text>
                  </View>

                  <View style={styles.pendingActionsRow}>
                    <TouchableOpacity
                      style={styles.confirmBtn}
                      onPress={() => confirmRecurringItem(rec.id)}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color={colors.onPrimary} />
                      <Text style={styles.confirmBtnText} numberOfLines={1} adjustsFontSizeToFit>
                        Confirmar
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.postponeBtn}
                      onPress={() => postponeRecurringItem(rec.id, 1)}
                    >
                      <Ionicons name="time-outline" size={15} color={colors.text} />
                      <Text style={styles.postponeBtnText} numberOfLines={1}>
                        Posponer
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.moreActionBtn}
                      onPress={() => setMoreRecurringItem(rec)}
                      accessibilityLabel="Más opciones"
                    >
                      <Ionicons name="ellipsis-horizontal" size={18} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Encabezado de Movimientos */}
        <View style={styles.sectionHeaderSpread}>
          <Text style={styles.sectionTitle}>Historial de movimientos</Text>
          <TouchableOpacity
            style={styles.calHeaderBtn}
            onPress={() => {
              setSelectedCalDate(today);
              const now = new Date();
              setCalMonth({ year: now.getFullYear(), month: now.getMonth() });
              setShowCalendarHistoryModal(true);
            }}
          >
            <Ionicons name="calendar-outline" size={15} color={colors.info} />
            <Text style={styles.calHeaderBtnText}>Calendario</Text>
          </TouchableOpacity>
        </View>

        {/* Buscador y Filtro por Mes */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar comercio, categoría o cuenta..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.monthFilterScroll}
        >
          <TouchableOpacity
            style={[
              styles.monthChip,
              { flexDirection: 'row', alignItems: 'center', gap: 6 },
              onlyAntFilter && {
                backgroundColor: colors.warning + '22',
                borderColor: colors.warning,
              },
            ]}
            onPress={() => setOnlyAntFilter(!onlyAntFilter)}
          >
            <Ionicons
              name="cafe-outline"
              size={14}
              color={onlyAntFilter ? colors.warning : colors.textSecondary}
            />
            <Text style={[styles.monthChipText, onlyAntFilter && { color: colors.warning }]}>
              Solo gastos hormiga
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.monthChip,
              selectedMonth === 'all' && styles.monthChipActive,
            ]}
            onPress={() => setSelectedMonth('all')}
          >
            <Text
              style={[
                styles.monthChipText,
                selectedMonth === 'all' && styles.monthChipTextActive,
              ]}
            >
              Todos los meses
            </Text>
          </TouchableOpacity>

          {availableMonths.map((ym) => (
            <TouchableOpacity
              key={ym}
              style={[
                styles.monthChip,
                selectedMonth === ym && styles.monthChipActive,
              ]}
              onPress={() => setSelectedMonth(ym)}
            >
              <Text
                style={[
                  styles.monthChipText,
                  selectedMonth === ym && styles.monthChipTextActive,
                ]}
              >
                Mes: {ym}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {(searchQuery.trim() !== '' || selectedMonth !== 'all') && (
          <View style={styles.filterSummaryBar}>
            <Text style={styles.filterSummaryText}>
              {filteredTransactions.length} resultados • Total gastos filtrados:{' '}
              <Text style={[{ color: colors.danger, fontFamily: FONTS.bodyBold }, MONEY_TEXT_STYLE]}>
                {formatMoney(filteredTotalExpense, cur)}
              </Text>
            </Text>
          </View>
        )}
        </View>
        </>
        }
      />

      {/* Modal para Agregar Gasto, Ingreso o Transferencia entre Cuentas con Comisión Opcional */}
      <KeyboardSafeModal
        visible={showAddModal}
        animationType="slide"
        onClose={() => setShowAddModal(false)}
      >
        <Text style={styles.modalTitle}>Nuevo Movimiento</Text>

            <View style={styles.segmentRow}>
              <TouchableOpacity
                style={[styles.segmentBtn, txType === 'expense' && styles.segmentExpenseActive]}
                onPress={() => {
                  setTxType('expense');
                  const firstCat = categories.find((c) => c.type === 'expense');
                  if (firstCat) setSelectedCategoryId(firstCat.id);
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    txType === 'expense' ? styles.segmentTextActive : styles.segmentTextInactive,
                  ]}
                >
                  Gasto
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, txType === 'income' && styles.segmentIncomeActive]}
                onPress={() => {
                  setTxType('income');
                  const firstCat = categories.find((c) => c.type === 'income');
                  if (firstCat) setSelectedCategoryId(firstCat.id);
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    txType === 'income' ? styles.segmentTextActive : styles.segmentTextInactive,
                  ]}
                >
                  Ingreso
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, txType === 'transfer' && styles.segmentTransferActive]}
                onPress={() => setTxType('transfer')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    txType === 'transfer' ? styles.segmentTextActive : styles.segmentTextInactive,
                  ]}
                >
                  Transferir
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={{
                backgroundColor: colors.surfaceAlt,
                borderRadius: 20,
                padding: 14,
                borderWidth: 1,
                borderColor: colors.border,
                marginBottom: 10,
                alignItems: 'center',
              }}
            >
              <Text style={[styles.inputLabel, { marginTop: 0, marginBottom: 4 }]}>Monto ({cur})</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Text style={[{ fontSize: 24, color: colors.textSecondary }, MONEY_TEXT_STYLE]}>
                  {curPrefix}
                </Text>
                <TextInput
                  style={[
                    {
                      color: colors.text,
                      fontSize: 34,
                      minWidth: 110,
                      textAlign: 'center',
                      paddingVertical: 4,
                    },
                    MONEY_TEXT_STYLE,
                  ]}
                  placeholder="0.00"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Comisión (Opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00 (Sin comisión)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={fee}
              onChangeText={setFee}
            />

            <Text style={styles.inputLabel}>
              {txType === 'transfer'
                ? 'Nota de la transferencia (Opcional)'
                : 'Descripción (Ej. Steam, Netflix, Walmart...)'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder={
                txType === 'transfer'
                  ? 'Ej. Pasar a cuenta de ahorros / Pago tarjeta...'
                  : 'Ej. Steam, Netflix, Gasolina...'
              }
              placeholderTextColor="#64748B"
              value={description}
              onChangeText={setDescription}
            />

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 6 }}>
              <TouchableOpacity
                style={[
                  styles.chip,
                  { flex: 1, alignItems: 'center', marginRight: 0 },
                  txDate === today && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setTxDate(today)}
              >
                <Text style={[styles.chipText, txDate === today && { color: colors.onPrimary, fontFamily: FONTS.bodyBold }]}>
                  Hoy
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.chip,
                  { flex: 1, alignItems: 'center', marginRight: 0 },
                  txDate === yesterday && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setTxDate(yesterday)}
              >
                <Text style={[styles.chipText, txDate === yesterday && { color: colors.onPrimary, fontFamily: FONTS.bodyBold }]}>
                  Ayer
                </Text>
              </TouchableOpacity>
            </View>

            <DateField
              label="Fecha del movimiento"
              value={txDate}
              onChange={setTxDate}
            />
            {txDate > today && (
              <View
                style={{
                  backgroundColor: isDark ? '#451A03' : '#FEF3C7',
                  borderColor: isDark ? '#D97706' : '#F59E0B',
                  borderWidth: 1,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  marginBottom: 8,
                }}
              >
                <Text style={{ color: isDark ? '#FCD34D' : '#B45309', fontSize: 12, fontWeight: '700' }}>
                  Fecha futura: este monto se aplicará a tu saldo automáticamente el día {txDate}, no hoy.
                </Text>
              </View>
            )}

            <AccountSelectorField
              label={txType === 'transfer' ? 'Cuenta Origen (De dónde sale)' : 'Billetera / Cuenta'}
              accounts={sortedAccountsForSelection}
              selectedId={selectedAccountId}
              onSelect={setSelectedAccountId}
              currency={cur}
              isOtherPersonAccount={isOtherPersonAccount}
              isOwnSavingsAccount={isOwnSavingsAccount}
            />

            {txType === 'transfer' ? (
              <AccountSelectorField
                label="Cuenta Destino (A dónde entra)"
                accounts={sortedAccountsForSelection}
                selectedId={toAccountId}
                onSelect={setToAccountId}
                currency={cur}
                isOtherPersonAccount={isOtherPersonAccount}
                isOwnSavingsAccount={isOwnSavingsAccount}
              />
            ) : (
              <>
                <Text style={styles.inputLabel}>Categoría</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  {categories
                    .filter((c) => c.type === txType)
                    .map((cat) => {
                      const isSel = selectedCategoryId === cat.id;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          onPress={() => setSelectedCategoryId(cat.id)}
                          style={{
                            width: '31%',
                            minHeight: 68,
                            borderRadius: 14,
                            padding: 8,
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 4,
                            backgroundColor: isSel ? colors.primary + '22' : colors.surfaceAlt,
                            borderWidth: 1.5,
                            borderColor: isSel ? colors.primary : colors.border,
                          }}
                        >
                          <SmartIcon
                            iconName={cat.icon}
                            color={cat.color}
                            size={18}
                            boxSize={32}
                          />
                          <Text
                            style={{
                              color: isSel ? colors.primary : colors.text,
                              fontSize: 11,
                              fontFamily: isSel ? FONTS.bodyBold : FONTS.bodySemi,
                              textAlign: 'center',
                            }}
                            numberOfLines={1}
                          >
                            {cat.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                </View>

                {txType === 'expense' && (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.warning + '55',
                      borderRadius: 14,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      marginTop: 6,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={{ color: colors.warning, fontSize: 13, fontFamily: FONTS.bodyBold }}>
                        Es un gasto hormiga
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11, fontFamily: FONTS.body }}>
                        Café, snack, propina, bebida o compra impulsiva pequeña
                      </Text>
                    </View>
                    <Switch
                      value={isAntExpense || selectedCategoryId === 'cat-ant'}
                      onValueChange={(val) => {
                        setIsAntExpense(val);
                        if (val) setSelectedCategoryId('cat-ant');
                      }}
                      trackColor={{ false: colors.border, true: colors.warning }}
                    />
                  </View>
                )}
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowAddModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveTransaction}>
                <Text style={styles.saveBtnText}>
                  {txType === 'transfer' ? 'Transferir' : 'Guardar'}
                </Text>
              </TouchableOpacity>
            </View>
      </KeyboardSafeModal>

      {/* Modal para Ver en Detalle y Modificar o Eliminar un Movimiento del Historial */}
      <KeyboardSafeModal
        visible={Boolean(editingTx)}
        animationType="slide"
        onClose={() => setEditingTx(null)}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <Text style={[styles.modalTitle, { marginBottom: 0, flex: 1, marginRight: 8 }]} numberOfLines={1} adjustsFontSizeToFit>
            Detalle y Edición
          </Text>
          {editingTx && (
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: '#450A0A',
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: '#7F1D1D',
                flexShrink: 0,
              }}
              onPress={() => {
                const idToDelete = editingTx.id;
                setEditingTx(null);
                deleteTransaction(idToDelete);
              }}
            >
              <Ionicons name="trash-outline" size={14} color="#FCA5A5" />
              <Text style={{ color: '#FCA5A5', fontSize: 11, fontWeight: '700' }}>
                Eliminar
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[styles.segmentBtn, editTxType === 'expense' && styles.segmentExpenseActive]}
            onPress={() => {
              setEditTxType('expense');
              const firstCat = categories.find((c) => c.type === 'expense');
              if (firstCat) setEditTxCatId(firstCat.id);
            }}
          >
            <Text
              style={[
                styles.segmentText,
                editTxType === 'expense' ? styles.segmentTextActive : styles.segmentTextInactive,
              ]}
            >
              Gasto
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, editTxType === 'income' && styles.segmentIncomeActive]}
            onPress={() => {
              setEditTxType('income');
              const firstCat = categories.find((c) => c.type === 'income');
              if (firstCat) setEditTxCatId(firstCat.id);
            }}
          >
            <Text
              style={[
                styles.segmentText,
                editTxType === 'income' ? styles.segmentTextActive : styles.segmentTextInactive,
              ]}
            >
              Ingreso
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, editTxType === 'transfer' && styles.segmentTransferActive]}
            onPress={() => setEditTxType('transfer')}
          >
            <Text
              style={[
                styles.segmentText,
                editTxType === 'transfer' ? styles.segmentTextActive : styles.segmentTextInactive,
              ]}
            >
              Transferir
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Monto ({cur})</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={editTxAmount}
              onChangeText={setEditTxAmount}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Comisión ({cur})</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={editTxFee}
              onChangeText={setEditTxFee}
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Descripción / Comercio</Text>
        <TextInput
          style={styles.input}
          value={editTxDesc}
          onChangeText={setEditTxDesc}
        />

        <DateField
          label="Fecha de la transacción"
          value={editTxDate}
          onChange={setEditTxDate}
        />

        <AccountSelectorField
          label={editTxType === 'transfer' ? 'Cuenta Origen (De dónde salió)' : 'Billetera / Cuenta'}
          accounts={sortedAccountsForSelection}
          selectedId={editTxAccId}
          onSelect={setEditTxAccId}
          currency={cur}
          isOtherPersonAccount={isOtherPersonAccount}
          isOwnSavingsAccount={isOwnSavingsAccount}
        />

        {editTxType === 'transfer' ? (
          <AccountSelectorField
            label="Cuenta Destino (A dónde entró)"
            accounts={sortedAccountsForSelection}
            selectedId={editTxToAccId}
            onSelect={setEditTxToAccId}
            currency={cur}
            isOtherPersonAccount={isOtherPersonAccount}
            isOwnSavingsAccount={isOwnSavingsAccount}
          />
        ) : (
          <>
            <CategorySelectorField
              label="Categoría"
              categories={categories.filter((c) => c.type === editTxType)}
              selectedId={editTxCatId}
              onSelect={setEditTxCatId}
            />

            {editTxType === 'expense' && (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: '#1C1917',
                  borderWidth: 1,
                  borderColor: '#78350F',
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  marginTop: 10,
                }}
              >
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ color: colors.warning, fontSize: 13, fontFamily: FONTS.bodyBold }}>
                    Marcar como gasto hormiga
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    Aparecerá en tu Radar de Gastos Hormiga del mes
                  </Text>
                </View>
                <Switch
                  value={editTxIsAnt || editTxCatId === 'cat-ant'}
                  onValueChange={(val) => {
                    setEditTxIsAnt(val);
                    if (val) setEditTxCatId('cat-ant');
                  }}
                  trackColor={{ false: '#334155', true: '#F59E0B' }}
                />
              </View>
            )}
          </>
        )}

        <View style={styles.modalActions}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setEditingTx(null)}
          >
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={async () => {
              if (!editingTx) return;
              const parsedAmt = parseFloat(editTxAmount);
              const parsedFee = parseFloat(editTxFee) || 0;
              if (!parsedAmt || parsedAmt <= 0 || !editTxAccId) return;

              await updateTransaction(editingTx.id, {
                accountId: editTxAccId,
                toAccountId: editTxType === 'transfer' ? editTxToAccId : undefined,
                categoryId: editTxCatId,
                type: editTxType,
                amount: parsedAmt,
                fee: parsedFee,
                description: editTxDesc.trim() || editingTx.description,
                date: editTxDate.trim() || editingTx.date,
                isAntExpense: editTxType === 'expense' ? (editTxIsAnt || editTxCatId === 'cat-ant') : false,
              });
              setEditingTx(null);
            }}
          >
            <Text style={styles.saveBtnText}>Guardar Cambios</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal Rápido para Registrar Gasto Hormiga 🐜 */}
      <KeyboardSafeModal
        visible={showAntModal}
        animationType="slide"
        onClose={() => setShowAntModal(false)}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <Ionicons name="cafe-outline" size={22} color={colors.warning} />
          <Text style={[styles.modalTitle, { marginBottom: 0 }]}>
            Registrar gasto hormiga
          </Text>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: 10 }}>
          Anota en segundos esos pequeños gastos diarios (café, snacks, bebidas, propinas, compras impulsivas) que a fin de mes suman mucho:
        </Text>

        <Text style={styles.inputLabel}>1. ¿En qué se te fue el antojo?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {[
            'Café / Starbucks',
            'Snack / Dulce',
            'Bebida / Refresco',
            'Antojo / Fast Food',
            'Compra Impulsiva',
            'Micro-compra / Juego',
            'Propina / Tip',
            'Delivery / Cargo extra',
          ].map((preset) => {
            const isSelected = antPreset === preset;
            return (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.chip,
                  isSelected && {
                    borderColor: colors.warning,
                    backgroundColor: colors.warning + '22',
                  },
                ]}
                onPress={() => setAntPreset(preset)}
              >
                <Text
                  style={[
                    styles.chipText,
                    isSelected && { color: colors.warning, fontFamily: FONTS.bodyBold },
                  ]}
                >
                  {preset}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>2. Monto ($ USD)</Text>
            <TextInput
              style={[styles.input, { fontSize: 17, fontWeight: '800', color: isDark ? '#FDE68A' : '#92400E' }]}
              placeholder="Ej. 5.50"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={antAmount}
              onChangeText={setAntAmount}
            />
          </View>
          <View style={{ flex: 1.3 }}>
            <Text style={styles.inputLabel}>Nota opcional</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Iced Latte, Doritos..."
              placeholderTextColor="#64748B"
              value={antCustomDesc}
              onChangeText={setAntCustomDesc}
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>O toca un monto rápido:</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginVertical: 4 }}>
          {['2.50', '5.00', '7.50', '10.00', '15.00'].map((qAmt) => {
            const isSelected = antAmount === qAmt;
            return (
              <TouchableOpacity
                key={qAmt}
                style={[
                  styles.chip,
                  { flex: 1, marginRight: 0, alignItems: 'center' },
                  isSelected && {
                    borderColor: '#F59E0B',
                    backgroundColor: isDark ? '#451A03' : '#FEF3C7',
                  },
                ]}
                onPress={() => setAntAmount(qAmt)}
              >
                <Text
                  style={[
                    styles.chipText,
                    isSelected && { color: isDark ? '#FDE68A' : '#92400E', fontWeight: '700' },
                  ]}
                >
                  ${qAmt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <AccountSelectorField
          label="3. ¿Con qué cuenta o tarjeta pagaste?"
          accounts={sortedAccountsForSelection}
          selectedId={antAccId}
          onSelect={setAntAccId}
          currency={cur}
          isOtherPersonAccount={isOtherPersonAccount}
          isOwnSavingsAccount={isOwnSavingsAccount}
        />

        <View style={styles.modalActions}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setShowAntModal(false)}
          >
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: '#F59E0B' }]}
            onPress={async () => {
              const parsed = parseFloat(antAmount);
              const accId = antAccId || accounts[0]?.id;
              if (!parsed || parsed <= 0 || !accId) {
                Alert.alert('Falta el monto', 'Ingresa cuánto gastaste en este gasto hormiga.');
                return;
              }
              const finalDesc = antCustomDesc.trim()
                ? `${antPreset} — ${antCustomDesc.trim()}`
                : antPreset;
              await addTransaction({
                accountId: accId,
                categoryId: 'cat-ant',
                type: 'expense',
                amount: parsed,
                description: finalDesc,
                date: today,
                isAntExpense: true,
              });
              setShowAntModal(false);
            }}
          >
            <Text style={[styles.saveBtnText, { color: '#451A03' }]}>
              Guardar hormiga
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal Rápido para Pagos con Google Billetera / Alertas */}
      <KeyboardSafeModal
        visible={showGWalletModal}
        animationType="slide"
        onClose={() => setShowGWalletModal(false)}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <Ionicons name="logo-google" size={20} color="#4ADE80" />
          <Text style={[styles.modalTitle, { marginBottom: 0 }]}>
            Pago Rápido con Google Billetera
          </Text>
        </View>
        <Text style={{ color: '#94A3B8', fontSize: 12, lineHeight: 18, marginBottom: 8 }}>
          Registra en 2 segundos lo que acabas de pagar acercando el teléfono con Google Billetera (sin necesidad de copiar notificaciones):
        </Text>

        <Text style={styles.inputLabel}>1. ¿Con qué tarjeta de tu Google Billetera pagaste?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {sortedAccountsForSelection.map((acc) => (
            <TouchableOpacity
              key={acc.id}
              style={[
                styles.chip,
                gWalletAccId === acc.id && {
                  borderColor: '#4ADE80',
                  backgroundColor: '#14532D',
                },
              ]}
              onPress={() => setGWalletAccId(acc.id)}
            >
              <Text style={styles.chipText}>
                {acc.name} {acc.mask ? `(•••• ${acc.mask})` : ''}{isOtherPersonAccount(acc) ? ' (Ajeno)' : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>2. Monto Pagado ($ USD)</Text>
            <TextInput
              style={[styles.input, { fontSize: 17, fontWeight: '800', color: '#4ADE80' }]}
              placeholder="0.00"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={gWalletAmount}
              onChangeText={setGWalletAmount}
            />
          </View>
          <View style={{ flex: 1.4 }}>
            <Text style={styles.inputLabel}>3. ¿Dónde pagaste?</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Walmart, Gasolina..."
              placeholderTextColor="#64748B"
              value={gWalletMerchant}
              onChangeText={setGWalletMerchant}
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>O toca un comercio rápido:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {[
            'Walmart',
            'Target',
            'Publix',
            'Gasolina / Shell',
            "McDonald's",
            'Starbucks',
            'Chick-fil-A',
            'Uber / Lyft',
            'Costco',
            'CVS / Walgreens',
            'Amazon',
            'Restaurante',
          ].map((place) => (
            <TouchableOpacity
              key={place}
              style={[
                styles.chip,
                gWalletMerchant === place && {
                  borderColor: '#38BDF8',
                  backgroundColor: '#0C4A6E',
                },
              ]}
              onPress={() => setGWalletMerchant(place)}
            >
              <Text style={styles.chipText}>{place}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={[styles.inputLabel, { marginTop: 8 }]}>
          Opcional: Si te llegó por SMS de tu banco y lo copiaste, pégalo aquí:
        </Text>
        <TextInput
          style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
          placeholder={'Ej. Wells Fargo SMS: Purchase of $24.50 at WALMART...'}
          placeholderTextColor="#64748B"
          multiline
          value={gWalletText}
          onChangeText={setGWalletText}
        />

        <View style={styles.modalActions}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setShowGWalletModal(false)}
          >
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: '#22C55E' }]}
            onPress={async () => {
              // Si ingresó monto arriba (modo rápido de 2 segundos sin copiar nada)
              const quickAmt = parseFloat(gWalletAmount);
              if (!isNaN(quickAmt) && quickAmt > 0) {
                const place = gWalletMerchant.trim() || 'Pago con Google Billetera';
                const count = await importBankMovementsText(
                  `${place} $${quickAmt.toFixed(2)}`,
                  gWalletAccId || accounts[0]?.id
                );
                if (count > 0) {
                  setGWalletAmount('');
                  setGWalletMerchant('');
                  setShowGWalletModal(false);
                  return;
                }
              }

              // Si pegó un SMS o texto abajo
              const count = await importBankMovementsText(
                gWalletText,
                gWalletAccId || accounts[0]?.id
              );
              if (count > 0) {
                setGWalletText('');
                setShowGWalletModal(false);
                Alert.alert(
                  '✓ Pago de Google Billetera Registrado',
                  `Se descontó automáticamente de tu tarjeta y se asignó su categoría e ícono.`
                );
              } else {
                Alert.alert(
                  'Ingresa el monto',
                  'Escribe el monto en la casilla de arriba (ej. 18.50) o pega el SMS del banco.'
                );
              }
            }}
          >
            <Text style={[styles.saveBtnText, { color: '#052E16' }]}>
              Registrar Pago
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal de Calendario de Movimientos (Ver más -> Gastos e Ingresos por Día) */}
      <KeyboardSafeModal
        visible={showCalendarHistoryModal}
        animationType="slide"
        onClose={() => setShowCalendarHistoryModal(false)}
      >
        {(() => {
          const monthNames = [
            'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
          ];
          const firstDay = new Date(calMonth.year, calMonth.month, 1).getDay();
          const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
          const cells: (number | null)[] = [];
          for (let i = 0; i < firstDay; i++) cells.push(null);
          for (let d = 1; d <= daysInMonth; d++) cells.push(d);

          const dayTxs = transactions.filter((t) => t.date === selectedCalDate);
          const dayIncome = dayTxs
            .filter((t) => t.type === 'income')
            .reduce((s, t) => s + t.amount, 0);
          const dayExpense = dayTxs
            .filter((t) => t.type === 'expense')
            .reduce((s, t) => s + t.amount + (t.fee || 0), 0);

          return (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={styles.modalTitle}>Historial por día</Text>
                <TouchableOpacity onPress={() => setShowCalendarHistoryModal(false)}>
                  <Ionicons name="close" size={22} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Navegador de Mes */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <TouchableOpacity
                  style={{ padding: 6, borderRadius: 8, backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }}
                  onPress={() =>
                    setCalMonth((prev) =>
                      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
                    )
                  }
                >
                  <Ionicons name="chevron-back" size={18} color={colors.text} />
                </TouchableOpacity>

                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>
                  {monthNames[calMonth.month]} {calMonth.year}
                </Text>

                <TouchableOpacity
                  style={{ padding: 6, borderRadius: 8, backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }}
                  onPress={() =>
                    setCalMonth((prev) =>
                      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
                    )
                  }
                >
                  <Ionicons name="chevron-forward" size={18} color={colors.text} />
                </TouchableOpacity>
              </View>

              {/* Cabecera Días */}
              <View style={{ flexDirection: 'row', marginBottom: 4 }}>
                {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((wd, idx) => (
                  <Text
                    key={idx}
                    style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.textMuted }}
                  >
                    {wd}
                  </Text>
                ))}
              </View>

              {/* Cuadrícula de Días */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
                {cells.map((dayNum, idx) => {
                  if (dayNum === null) {
                    return <View key={`empty-${idx}`} style={{ width: '14.28%', height: 40 }} />;
                  }
                  const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const isSelected = selectedCalDate === dateStr;
                  const isToday = today === dateStr;
                  const txsForDay = transactions.filter((t) => t.date === dateStr);
                  const hasInc = txsForDay.some((t) => t.type === 'income');
                  const hasExp = txsForDay.some((t) => t.type === 'expense');
                  const hasTr = txsForDay.some((t) => t.type === 'transfer');

                  return (
                    <TouchableOpacity
                      key={dateStr}
                      style={{
                        width: '14.28%',
                        height: 40,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 10,
                        backgroundColor: isSelected
                          ? '#10B981'
                          : isToday
                          ? (isDark ? '#1E293B' : '#E0F2FE')
                          : 'transparent',
                        borderWidth: isToday && !isSelected ? 1 : 0,
                        borderColor: '#38BDF8',
                      }}
                      onPress={() => setSelectedCalDate(dateStr)}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: isSelected || isToday ? '800' : '600',
                          color: isSelected ? '#064E3B' : colors.text,
                        }}
                      >
                        {dayNum}
                      </Text>
                      {(hasInc || hasExp || hasTr) && (
                        <View style={{ flexDirection: 'row', gap: 2, marginTop: 2 }}>
                          {hasInc && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? '#064E3B' : '#22C55E' }} />}
                          {hasExp && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? '#7F1D1D' : '#EF4444' }} />}
                          {hasTr && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? '#0C4A6E' : '#38BDF8' }} />}
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Resumen y Lista de Movimientos del Día Seleccionado */}
              <View
                style={{
                  backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                  borderRadius: 12,
                  padding: 10,
                  marginBottom: 8,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                  Día: {selectedCalDate}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Text style={{ color: '#22C55E', fontSize: 12, fontWeight: '800' }}>
                    +{formatMoney(dayIncome, cur)}
                  </Text>
                  <Text style={{ color: '#F87171', fontSize: 12, fontWeight: '800' }}>
                    -{formatMoney(dayExpense, cur)}
                  </Text>
                </View>
              </View>

              <ScrollView style={{ maxHeight: 200 }}>
                {dayTxs.length === 0 ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center', paddingVertical: 16 }}>
                    No hubo gastos ni ingresos registrados el {selectedCalDate}.
                  </Text>
                ) : (
                  dayTxs.map((tx) => {
                    const cat = categoryMap.get(tx.categoryId);
                    const acc = accountMap.get(tx.accountId);
                    return (
                      <TouchableOpacity
                        key={tx.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 8,
                          borderBottomWidth: 1,
                          borderBottomColor: colors.cardBorder,
                        }}
                        onPress={() => {
                          setShowCalendarHistoryModal(false);
                          setEditingTx(tx);
                          setEditTxType(tx.type);
                          setEditTxAmount(String(tx.amount));
                          setEditTxFee(tx.fee ? String(tx.fee) : '');
                          setEditTxDesc(tx.description);
                          setEditTxDate(tx.date);
                          setEditTxAccId(tx.accountId);
                          setEditTxToAccId(tx.toAccountId || accounts[1]?.id || accounts[0]?.id || '');
                          setEditTxCatId(tx.categoryId);
                          setEditTxIsAnt(Boolean(tx.isAntExpense || tx.categoryId === 'cat-ant'));
                        }}
                      >
                        <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                          <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                            {tx.description}
                          </Text>
                          <Text style={{ color: colors.textMuted, fontSize: 11 }} numberOfLines={1}>
                            {cat?.name || 'Movimiento'} • {acc?.name || 'Cuenta'}
                            {tx.isApplied === false ? ' • Programado' : ''}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '800',
                            color: tx.type === 'income' ? '#22C55E' : tx.type === 'transfer' ? '#38BDF8' : '#F87171',
                          }}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}{formatMoney(tx.amount, cur)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </>
          );
        })()}
      </KeyboardSafeModal>

      {/* Modal Selector Rápido de Moneda desde Inicio (Solo Principal + Secundarias configuradas) */}
      <KeyboardSafeModal
        visible={showCurrencyModal}
        animationType="slide"
        onClose={() => setShowCurrencyModal(false)}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={styles.modalTitle}>Cambiar moneda ({cur})</Text>
          <TouchableOpacity onPress={() => setShowCurrencyModal(false)}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 10 }}>
          Muestra tu moneda principal y las secundarias que agregaste en Ajustes:
        </Text>
        <ScrollView style={{ maxHeight: 300 }}>
          {(() => {
            const secList = userProfile.secondaryCurrencies || [];
            const configuredCodes = new Set([cur, ...secList]);
            return POPULAR_CURRENCIES.filter((c) => configuredCodes.has(c.code)).map((c) => {
              const isSel = c.code === cur;
              return (
                <TouchableOpacity
                  key={c.code}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 11,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    marginBottom: 6,
                    backgroundColor: isSel
                      ? (isDark ? '#064E3B' : '#ECFDF5')
                      : (isDark ? '#1E293B' : '#F8FAFC'),
                    borderWidth: 1,
                    borderColor: isSel ? '#10B981' : colors.cardBorder,
                  }}
                  onPress={async () => {
                    if (c.code !== cur) {
                      const nextSec = Array.from(new Set([cur, ...secList.filter((x) => x !== c.code)]));
                      await updateUserProfile({ currency: c.code, secondaryCurrencies: nextSec });
                    }
                    setShowCurrencyModal(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={{ fontSize: 20 }}>{c.flag}</Text>
                    <View>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>
                        {c.code} ({c.symbol})
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>{c.name}</Text>
                    </View>
                  </View>
                  {isSel && <Ionicons name="checkmark-circle" size={20} color="#10B981" />}
                </TouchableOpacity>
              );
            });
          })()}
        </ScrollView>

        <TouchableOpacity
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 12,
            borderRadius: 12,
            marginTop: 8,
            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
            borderWidth: 1,
            borderColor: colors.cardBorder,
          }}
          onPress={() => {
            setShowCurrencyModal(false);
            router.push('/(tabs)/categories');
          }}
        >
          <Ionicons name="settings-outline" size={16} color={colors.text} />
          <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
            Agregar monedas secundarias en Ajustes
          </Text>
        </TouchableOpacity>
      </KeyboardSafeModal>

      {/* Modal "Más" para ítems Por Confirmar (+3 días, +7 días, Omitir) */}
      <KeyboardSafeModal
        visible={moreRecurringItem !== null}
        animationType="fade"
        onClose={() => setMoreRecurringItem(null)}
      >
        {moreRecurringItem && (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={[styles.modalTitle, { marginBottom: 0 }]}>{moreRecurringItem.title}</Text>
              <TouchableOpacity
                onPress={() => setMoreRecurringItem(null)}
                style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 14 }}>
              Elige qué hacer con este movimiento programado:
            </Text>

            <TouchableOpacity
              style={styles.moreOptionRow}
              onPress={() => {
                postponeRecurringItem(moreRecurringItem.id, 3);
                setMoreRecurringItem(null);
              }}
            >
              <Ionicons name="time-outline" size={20} color={colors.text} />
              <Text style={styles.moreOptionText}>Posponer +3 días</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.moreOptionRow}
              onPress={() => {
                postponeRecurringItem(moreRecurringItem.id, 7);
                setMoreRecurringItem(null);
              }}
            >
              <Ionicons name="calendar-outline" size={20} color={colors.info} />
              <Text style={styles.moreOptionText}>Posponer +7 días</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.moreOptionRow, { borderColor: colors.danger + '55', backgroundColor: colors.danger + '14' }]}
              onPress={() => {
                skipRecurringCycle(moreRecurringItem.id);
                setMoreRecurringItem(null);
              }}
            >
              <Ionicons name="close-circle-outline" size={20} color={colors.danger} />
              <Text style={[styles.moreOptionText, { color: colors.danger }]}>Omitir este ciclo</Text>
            </TouchableOpacity>
          </>
        )}
      </KeyboardSafeModal>

      {/* Vista de Onboarding y Animación Inicial */}
      <OnboardingView
        visible={!hasCompletedOnboarding || showOnboardingModal}
        onFinish={() => {
          setShowOnboardingModal(false);
          setHasCompletedOnboarding(true);
        }}
      />
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scrollContent: { paddingBottom: 40 },
    topHeaderArea: {
      paddingHorizontal: 20,
      marginBottom: 24,
    },
    avatarImg: {
      width: 44,
      height: 44,
      borderRadius: 22,
    },
    topProfileBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 18,
    },
    profileInfoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 44,
    },
    avatarCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.primary,
      overflow: 'hidden',
    },
    avatarInitial: {
      color: colors.primary,
      fontFamily: FONTS.bodyBold,
      fontSize: 16,
    },
    greetingText: {
      color: colors.textSecondary,
      fontFamily: FONTS.body,
      fontSize: 12,
    },
    profileNameText: {
      color: colors.text,
      fontFamily: FONTS.bodyBold,
      fontSize: 17,
    },
    bellBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bellDot: {
      position: 'absolute',
      top: 10,
      right: 10,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },
    heroCard: {
      backgroundColor: colors.surface,
      borderRadius: 28,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 20,
    },
    heroHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    heroLabel: {
      color: colors.textSecondary,
      fontFamily: FONTS.bodySemi,
      fontSize: 13,
      letterSpacing: 0.3,
    },
    currencyBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 12,
      minHeight: 36,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    currencyBadgeText: {
      color: colors.primary,
      fontFamily: FONTS.bodyBold,
      fontSize: 12,
    },
    heroBalance: {
      color: colors.text,
      fontSize: 36,
      ...MONEY_TEXT_STYLE,
      marginTop: 8,
      marginBottom: 16,
    },
    quickCircleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
    },
    quickCircleItem: {
      flex: 1,
      alignItems: 'center',
      gap: 8,
    },
    quickCircleBtn: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickCircleLabel: {
      color: colors.text,
      fontFamily: FONTS.bodySemi,
      fontSize: 12,
      textAlign: 'center',
    },
    subBalancesRow: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subBalanceBox: { flex: 1, minWidth: 0 },
    subBalanceDivider: { width: 1, backgroundColor: colors.border, marginHorizontal: 8 },
    subBalanceLabel: {
      color: colors.textSecondary,
      fontFamily: FONTS.bodySemi,
      fontSize: 11,
      marginBottom: 3,
    },
    subBalanceValue: {
      color: colors.text,
      fontSize: 13,
      ...MONEY_TEXT_STYLE,
    },
    separatedBoxInHero: {
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    separatedTitleText: {
      color: colors.textSecondary,
      fontFamily: FONTS.bodySemi,
      fontSize: 12,
    },
    separatedBadgeText: {
      color: colors.primary,
      fontFamily: FONTS.bodySemi,
      fontSize: 11,
    },
    separatedSumText: {
      color: colors.text,
      fontSize: 12,
      ...MONEY_TEXT_STYLE,
    },
    separatedPill: {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    separatedPillText: {
      color: colors.textSecondary,
      fontFamily: FONTS.bodySemi,
      fontSize: 11,
    },
    runwayCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 18,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.border,
    },
    runwayHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    runwayIconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    runwayTitle: {
      color: colors.text,
      fontFamily: FONTS.bodyBold,
      fontSize: 15,
    },
    runwaySub: {
      color: colors.textSecondary,
      fontFamily: FONTS.body,
      fontSize: 12,
      marginTop: 2,
    },
    runwayDaysValue: {
      fontSize: 18,
      ...MONEY_TEXT_STYLE,
    },
    runwayDaysHint: {
      color: colors.textMuted,
      fontFamily: FONTS.body,
      fontSize: 11,
      marginTop: 2,
    },
    runwayProgressBg: {
      height: 8,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      marginTop: 14,
      overflow: 'hidden',
    },
    runwayProgressFill: {
      height: '100%',
      borderRadius: 999,
    },
    runwayFooterRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 12,
      gap: 8,
    },
    runwayFooterText: {
      flex: 1,
      color: colors.textSecondary,
      fontFamily: FONTS.body,
      fontSize: 12,
    },
    runwayLinkText: {
      color: colors.primary,
      fontFamily: FONTS.bodyBold,
      fontSize: 12,
    },
    goalsSection: {
      marginBottom: 24,
    },
    viewAllText: {
      color: colors.primary,
      fontFamily: FONTS.bodyBold,
      fontSize: 12,
    },
    goalCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 8,
    },
    goalTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    goalIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    goalTitle: {
      color: colors.text,
      fontFamily: FONTS.bodyBold,
      fontSize: 14,
    },
    goalSub: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    goalPctText: {
      color: colors.primary,
      fontSize: 14,
    },
    goalProgressBarBg: {
      height: 6,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      marginTop: 10,
      overflow: 'hidden',
    },
    goalProgressBarFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: 999,
    },
    pendingSection: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.warning + '55',
      marginBottom: 24,
    },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
    pendingTitle: { color: colors.warning, fontFamily: FONTS.bodyBold, fontSize: 13, flex: 1 },
    pendingCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 14,
      marginTop: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pendingTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    pendingItemTitle: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 15 },
    pendingItemSub: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 12, marginTop: 2 },
    pendingAmount: { fontSize: 16 },
    pendingActionsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    confirmBtn: {
      flex: 1.3,
      minWidth: 0,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      borderRadius: 14,
    },
    confirmBtnText: { color: colors.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 13 },
    postponeBtn: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 10,
      borderRadius: 14,
    },
    postponeBtnText: { color: colors.text, fontSize: 13, fontFamily: FONTS.bodySemi },
    moreActionBtn: {
      width: 44,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
    },
    moreOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 10,
    },
    moreOptionText: {
      color: colors.text,
      fontFamily: FONTS.bodySemi,
      fontSize: 14,
    },
    sectionHeaderSpread: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    sectionTitle: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 17 },
    calHeaderBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 12,
      minHeight: 44,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    calHeaderBtnText: {
      color: colors.info,
      fontFamily: FONTS.bodyBold,
      fontSize: 12,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 14,
      paddingHorizontal: 14,
      minHeight: 44,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontFamily: FONTS.body,
      fontSize: 14,
      paddingVertical: 8,
    },
    monthFilterScroll: {
      marginBottom: 14,
    },
    monthChip: {
      paddingHorizontal: 14,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 8,
    },
    monthChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    monthChipText: {
      color: colors.text,
      fontFamily: FONTS.bodySemi,
      fontSize: 12,
    },
    monthChipTextActive: {
      color: colors.onPrimary,
      fontFamily: FONTS.bodyBold,
    },
    filterSummaryBar: {
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterSummaryText: { color: colors.textSecondary, fontFamily: FONTS.body, fontSize: 12 },
    emptyState: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyStateTitle: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 16, marginTop: 8 },
    emptyStateSub: {
      color: colors.textMuted,
      fontFamily: FONTS.body,
      fontSize: 13,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 19,
    },
    dayGroupBlock: {
      marginBottom: 16,
    },
    dayGroupHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 4,
      marginBottom: 8,
    },
    dayGroupDate: {
      color: colors.textSecondary,
      fontFamily: FONTS.bodySemi,
      fontSize: 12,
      textTransform: 'capitalize',
    },
    dayGroupTotal: {
      fontSize: 13,
    },
    txRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: 14,
      minHeight: 64,
      borderRadius: 20,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    txInfo: { flex: 1, marginRight: 8, minWidth: 0 },
    txDescription: { color: colors.text, fontFamily: FONTS.bodySemi, fontSize: 15 },
    txMeta: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 12, marginTop: 2 },
    feeBadgeText: {
      color: colors.warning,
      fontFamily: FONTS.bodySemi,
      fontSize: 11,
      marginTop: 3,
    },
    txAmount: { fontSize: 15 },
    txDate: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 11 },
    calendarMoreBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      minHeight: 44,
      paddingVertical: 12,
      marginTop: 4,
      marginBottom: 8,
    },
    calendarMoreBtnText: {
      color: colors.info,
      fontFamily: FONTS.bodyBold,
      fontSize: 13,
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
    modalTitle: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 19, marginBottom: 14 },
    segmentRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    segmentBtn: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    segmentExpenseActive: { backgroundColor: colors.danger, borderColor: colors.danger },
    segmentIncomeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    segmentTransferActive: { backgroundColor: colors.info, borderColor: colors.info },
    segmentText: { fontSize: 13 },
    segmentTextActive: { color: colors.onPrimary, fontFamily: FONTS.bodyBold },
    segmentTextInactive: { color: colors.textSecondary, fontFamily: FONTS.bodySemi },
    inputLabel: { color: colors.textMuted, fontFamily: FONTS.bodySemi, fontSize: 12, marginTop: 10, marginBottom: 6 },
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
    chipScroll: { flexDirection: 'row', marginVertical: 4 },
    chip: {
      paddingHorizontal: 14,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 8,
    },
    chipText: { color: colors.text, fontFamily: FONTS.bodySemi, fontSize: 13 },
    modalActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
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
