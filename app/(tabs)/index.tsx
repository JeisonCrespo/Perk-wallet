import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  SectionList,
  Text,
  View,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  ArrowLeftRight,
  Bell,
  Calendar,
  Car,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  CreditCard,
  Eye,
  EyeOff,
  Gamepad2,
  Home,
  HeartPulse,
  Plus,
  Send,
  ShoppingBag,
  ShoppingCart,
  SkipForward,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useFinance } from '../../src/context/FinanceContext';
import { Transaction, TransactionType, RecurringItem } from '../../src/types/finance';
import { SmartIcon } from '../../src/components/BrandIcon';
import { AccountSelectorField, CategorySelectorField } from '../../src/components/PickerModal';
import { DateField, DatePickerModal } from '../../src/components/DatePickerModal';
import { OnboardingView } from '../../src/components/OnboardingView';
import { WelcomeGoogle } from '../../src/ui/account';
import { localDateKey } from '../../src/utils/dates';
import { CalendarHistorySheet } from '../../src/components/CalendarHistorySheet';
import { MonthSummarySheet, getPreviousYearMonth } from '../../src/components/MonthSummarySheet';
import { computeGoalMetrics } from '../../src/utils/goalMetrics';
import { formatMoney, POPULAR_CURRENCIES } from '../../src/constants/currencies';
import { formatDayShort, formatMoneyWhole, shortName, signed } from '../../src/utils/formatters';
import { formatMoneyFit, parseMoneyInput } from '../../src/utils/money';
import { getRunway } from '../../src/utils/runway';
import { S, T, useUI } from '../../src/ui/theme';
import {
  BannerBox,
  Button,
  Card,
  CategoryOption,
  Chip,
  ChipRow,
  DayGroupHeaderCard,
  DayGroupItemCard,
  EmptyStateCard,
  FormInput,
  FormRow,
  HeroAmount,
  IconButton,
  IconTile,
  ListGroup,
  OptionRow,
  QuickAction,
  QuickActionRow,
  Row,
  SearchField,
  Section,
  SectionHeader,
  Segmented,
  SettingRow,
  Stack,
  StatRow,
  StatTile,
  Strong,
  Toggle,
  useScreenContainerStyle,
} from '../../src/ui/components';
import {
  AmountDisplay,
  BalanceCard,
  BottomSheet,
  FormLabel,
  PendingCard,
  RunwayCard,
  TransactionItem,
} from '../../src/ui/blocks';
import { ActionList, EmptyState, GoalCard, PrivacyEye, usePrivacy } from '../../src/ui/features';
import {
  GameGreetingHeader,
  LevelBar,
  MissionsCard,
  NextUnlockCard,
  XpStrip,
} from '../../src/ui/game';
import { useUndo } from '../../src/context/UndoContext';
import { hapticSuccess } from '../../src/utils/haptics';

function getCategoryLucideIcon(catId: string, type: string): LucideIcon {
  switch (catId) {
    case 'cat-housing':
      return Home;
    case 'cat-groceries':
      return ShoppingCart;
    case 'cat-dining':
      return Utensils;
    case 'cat-transport':
      return Car;
    case 'cat-utilities':
      return Zap;
    case 'cat-gaming':
      return Gamepad2;
    case 'cat-health':
      return HeartPulse;
    case 'cat-shopping':
      return ShoppingBag;
    case 'cat-ant':
      return Coffee;
    case 'cat-fees':
      return CreditCard;
    case 'cat-remittance':
      return Send;
    case 'cat-salary':
    case 'cat-freelance':
      return Wallet;
    case 'cat-investments':
      return TrendingUp;
    default:
      return type === 'income' ? TrendingUp : Tag;
  }
}

type DaySection = {
  title: string;
  date: string;
  dayTotal: number;
  data: Transaction[];
};

const ANT_PRESETS = [
  'Café / Starbucks',
  'Snack / Dulce',
  'Bebida / Refresco',
  'Antojo / Fast Food',
  'Compra Impulsiva',
  'Micro-compra / Juego',
  'Propina / Tip',
  'Delivery / Cargo extra',
];

const ANT_QUICK_AMOUNTS = ['2.50', '5.00', '7.50', '10.00', '15.00'];

const REMIT_COUNTRIES = [
  { country: 'Colombia', currency: 'COP' },
  { country: 'México', currency: 'MXN' },
  { country: 'República Dominicana', currency: 'DOP' },
  { country: 'Venezuela', currency: 'VES' },
  { country: 'Ecuador', currency: 'USD' },
  { country: 'Perú', currency: 'PEN' },
  { country: 'Guatemala', currency: 'GTQ' },
  { country: 'Honduras', currency: 'HNL' },
  { country: 'El Salvador', currency: 'USD' },
  { country: 'Nicaragua', currency: 'NIO' },
  { country: 'Argentina', currency: 'ARS' },
  { country: 'Chile', currency: 'CLP' },
  { country: 'España', currency: 'EUR' },
];

export default function DashboardScreen() {
  const router = useRouter();
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  const { hidden, mask } = usePrivacy();
  const { showUndo } = useUndo();
  const screenContentStyle = useScreenContainerStyle(0);
  const {
    loading,
    accounts,
    categories,
    accountMap,
    categoryMap,
    transactions,
    recurringItems,
    savingsGoals,
    goalContributions,
    includedTotalBalance,
    ownSavingsBalance,
    otherPeopleTotalBalance,
    netWorthBalance,
    hideOtherMoney,
    toggleHideOtherMoney,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    addTransaction,
    updateTransaction,
    transferBetweenAccounts,
    createInterAccountLoan,
    deleteTransaction,
    confirmRecurringItem,
    postponeRecurringItem,
    postponeRecurringToDate,
    skipRecurringCycle,
    updateSavingsGoalAmount,
    userProfile,
    updateUserProfile,
    hasCompletedOnboarding,
    setHasCompletedOnboarding,
    welcomeSeen,
    markWelcomeSeen,
    lastMonthSummary,
    markMonthSummaryShown,
  } = useFinance();

  const cur = userProfile.currency || 'USD';
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showMonthSummaryModal, setShowMonthSummaryModal] = useState(false);
  const [contributingGoalId, setContributingGoalId] = useState<string | null>(null);
  const [goalContributionInput, setGoalContributionInput] = useState('');
  const autoMonthCheckedRef = useRef(false);

  const prevMonthYM = useMemo(() => {
    const now = new Date();
    const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return getPreviousYearMonth(curYM);
  }, []);

  useEffect(() => {
    if (loading || !hasCompletedOnboarding || autoMonthCheckedRef.current) return;
    if (lastMonthSummary === prevMonthYM) {
      autoMonthCheckedRef.current = true;
      return;
    }
    const hasPrevActivity =
      transactions.some((t) => t.date && t.date.startsWith(prevMonthYM)) ||
      goalContributions.some((gc) => gc.date && gc.date.startsWith(prevMonthYM));
    autoMonthCheckedRef.current = true;
    if (hasPrevActivity) {
      setShowMonthSummaryModal(true);
    }
  }, [loading, hasCompletedOnboarding, lastMonthSummary, prevMonthYM, transactions, goalContributions]);

  const scrollRef = useRef<SectionList<Transaction, DaySection> | null>(null);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.getScrollResponder()?.scrollTo?.({ y: 0, animated: false });
    }, [])
  );

  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [description, setDescription] = useState('');

  const [showAntModal, setShowAntModal] = useState(false);
  const [antAmount, setAntAmount] = useState('');
  const [antPreset, setAntPreset] = useState('Café / Starbucks');
  const [antCustomDesc, setAntCustomDesc] = useState('');
  const [antAccId, setAntAccId] = useState('');
  const [onlyAntFilter, setOnlyAntFilter] = useState(false);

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
  const [editTxRemitCountry, setEditTxRemitCountry] = useState('Colombia');
  const [editTxRemitRate, setEditTxRemitRate] = useState('');

  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [toAccountId, setToAccountId] = useState<string>('');
  const [isTransferLoan, setIsTransferLoan] = useState(false);
  const [transferLoanDueDate, setTransferLoanDueDate] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [isAntExpense, setIsAntExpense] = useState(false);
  const [remitCountry, setRemitCountry] = useState('Colombia');
  const [remitRate, setRemitRate] = useState('');
  const [showRemitCountryPicker, setShowRemitCountryPicker] = useState(false);
  const [showAddDatePicker, setShowAddDatePicker] = useState(false);
  const [showMoreCats, setShowMoreCats] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery), 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  const [moreRecurringItem, setMoreRecurringItem] = useState<RecurringItem | null>(null);
  const [pickingDateForRec, setPickingDateForRec] = useState<RecurringItem | null>(null);

  const MAX_RECENT_TX = 6;
  const [showCalendarHistoryModal, setShowCalendarHistoryModal] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedCalDate, setSelectedCalDate] = useState(() => localDateKey());

  const sortedAccountsForSelection = useMemo(() => {
    const curAccounts = accounts.filter((a) => (a.currency || 'USD') === cur);
    const ownActive = curAccounts.filter((a) => !isOtherPersonAccount(a) && !isOwnSavingsAccount(a));
    const ownSavings = curAccounts.filter((a) => !isOtherPersonAccount(a) && isOwnSavingsAccount(a));
    const otherPeople = curAccounts.filter((a) => isOtherPersonAccount(a));
    return [...ownActive, ...ownSavings, ...otherPeople];
  }, [accounts, cur, isOtherPersonAccount, isOwnSavingsAccount]);

  const hasOtherMoney = useMemo(
    () => accounts.some((a) => (a.currency || 'USD') === cur && isOtherPersonAccount(a)),
    [accounts, cur, isOtherPersonAccount]
  );

  const today = localDateKey();
  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return localDateKey(d);
  }, []);
  const [txDate, setTxDate] = useState(today);

  const dueRecurring = useMemo(() => {
    return recurringItems.filter((item) => {
      if (item.nextDueDate > today) return false;
      const acc = accountMap.get(item.accountId);
      return (acc?.currency || 'USD') === cur;
    });
  }, [recurringItems, accountMap, today, cur]);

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

      const matchesMonth = selectedMonth === 'all' || tx.date.startsWith(selectedMonth);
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

  const currentMonthPrefix = today.slice(0, 7);
  const monthlyCashflow = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (!tx.date.startsWith(currentMonthPrefix)) continue;
      const acc = accountMap.get(tx.accountId);
      if ((acc?.currency || 'USD') !== cur) continue;
      if (tx.type === 'income') inc += tx.amount;
      else if (tx.type === 'expense') exp += tx.amount + (tx.fee || 0);
    }
    return { net: inc - exp };
  }, [transactions, currentMonthPrefix, accountMap, cur]);

  const runwayMetrics = useMemo(
    () =>
      getRunway({
        transactions,
        recurringItems,
        accountMap,
        currency: cur,
        includedTotalBalance,
      }),
    [transactions, recurringItems, accountMap, cur, includedTotalBalance]
  );

  const groupedTransactionSections = useMemo<DaySection[]>(() => {
    const slice = filteredTransactions.slice(0, MAX_RECENT_TX);
    const groups: DaySection[] = [];
    const map = new Map<string, DaySection>();
    for (const tx of slice) {
      let g = map.get(tx.date);
      if (!g) {
        const label =
          tx.date === today ? 'Hoy' : tx.date === yesterday ? 'Ayer' : formatDayShort(tx.date);
        g = { title: label, date: tx.date, dayTotal: 0, data: [] };
        map.set(tx.date, g);
        groups.push(g);
      }
      g.data.push(tx);
      if (tx.type === 'income') g.dayTotal += tx.amount;
      else if (tx.type === 'expense') g.dayTotal -= tx.amount + (tx.fee || 0);
    }
    return groups;
  }, [filteredTransactions, today, yesterday]);

  const openNewTransactionModal = (initialType: TransactionType = 'expense') => {
    setTxType(initialType);
    setSelectedAccountId(sortedAccountsForSelection[0]?.id || accounts[0]?.id || '');
    setToAccountId(
      sortedAccountsForSelection[1]?.id || sortedAccountsForSelection[0]?.id || accounts[0]?.id || ''
    );
    const defaultCat = categories.find(
      (c) => c.type === (initialType === 'income' ? 'income' : 'expense')
    );
    setSelectedCategoryId(defaultCat?.id || '');
    setAmount('');
    setFee('');
    setDescription('');
    setTxDate(today);
    setIsAntExpense(false);
    setIsTransferLoan(false);
    setTransferLoanDueDate('');
    setRemitCountry('Colombia');
    setRemitRate('');
    setShowRemitCountryPicker(false);
    setShowMoreCats(false);
    setShowAddModal(true);
  };

  const handleOpenTx = useCallback(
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
      setEditTxRemitCountry(tx.remitCountry || 'Colombia');
      setEditTxRemitRate(tx.remitRate ? String(tx.remitRate) : '');
    },
    [accounts]
  );

  const handleSaveTransaction = async () => {
    const accCur = accountMap.get(selectedAccountId)?.currency || cur;
    const parsedAmount = parseMoneyInput(amount, accCur);
    const parsedFee = parseMoneyInput(fee, accCur);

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
        if (isTransferLoan) {
          await createInterAccountLoan({
            sourceAccountId: selectedAccountId,
            destAccountId: toAccountId,
            amount: parsedAmount,
            date: txDate || today,
            dueDate: transferLoanDueDate.trim() || undefined,
            note: description.trim() || undefined,
          });
        } else {
          await transferBetweenAccounts({
            fromAccountId: selectedAccountId,
            toAccountId,
            amount: parsedAmount,
            fee: parsedFee,
            description: description.trim() || undefined,
            date: txDate || today,
          });
          hapticSuccess();
        }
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

      const isRemittance = txType === 'expense' && finalCatId === 'cat-remittance';
      const parsedRate = parseMoneyInput(remitRate, cur);

      await addTransaction({
        accountId: selectedAccountId,
        categoryId: finalCatId,
        type: txType,
        amount: parsedAmount,
        fee: parsedFee,
        description:
          description.trim() ||
          (isRemittance
            ? `Envío a ${remitCountry}`
            : txType === 'expense'
            ? 'Gasto manual'
            : 'Ingreso manual'),
        date: txDate || today,
        isAntExpense: txType === 'expense' ? isAntExpense || finalCatId === 'cat-ant' : false,
        remitCountry: isRemittance ? remitCountry : undefined,
        remitRate: isRemittance && parsedRate > 0 ? parsedRate : undefined,
      });
      setShowAddModal(false);
    } catch (err: any) {
      Alert.alert('Error al guardar', err?.message || 'No se pudo registrar el movimiento.');
    }
  };

  const monthLabelText = (ym: string) => {
    const [y, m] = ym.split('-');
    const names = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];
    const idx = parseInt(m, 10) - 1;
    return `${names[idx] || m} ${y}`;
  };

  const formCats = useMemo(
    () => categories.filter((cat) => cat.type === (txType === 'income' ? 'income' : 'expense')),
    [categories, txType]
  );
  const topThreeCats = useMemo(() => {
    if (txType !== 'expense') return formCats.slice(0, 3);
    const preferredIds = ['cat-dining', 'cat-groceries', 'cat-remittance'];
    const picked: typeof formCats = [];
    for (const pid of preferredIds) {
      const found = formCats.find((cItem) => cItem.id === pid);
      if (found) picked.push(found);
    }
    for (const cItem of formCats) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.id === cItem.id)) picked.push(cItem);
    }
    return picked.slice(0, 3);
  }, [formCats, txType]);
  const isRemittanceForm = txType === 'expense' && selectedCategoryId === 'cat-remittance';
  const remitDestCur =
    REMIT_COUNTRIES.find((rc) => rc.country === remitCountry)?.currency || 'COP';
  const selectedAccountObj = accountMap.get(selectedAccountId);
  const selectedToAccountObj = accountMap.get(toAccountId);
  const formCur = selectedAccountObj?.currency || cur;
  const remitParsedAmt = parseMoneyInput(amount, formCur);
  const remitParsedFee = parseMoneyInput(fee, formCur);
  const remitParsedRate = parseMoneyInput(remitRate, cur);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ height: insets.top, backgroundColor: c.background }} />
      <SectionList
        ref={scrollRef}
        sections={groupedTransactionSections}
        keyExtractor={(item) => item.id}
        initialNumToRender={12}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={screenContentStyle}
        renderSectionHeader={({ section }) => (
          <DayGroupHeaderCard
            label={section.title}
            total={mask(signed(section.dayTotal, formatMoney(Math.abs(section.dayTotal), cur)))}
            positive={section.dayTotal > 0}
          />
        )}
        renderItem={({ item: tx, index, section }) => {
          const cat = categoryMap.get(tx.categoryId);
          const acc = accountMap.get(tx.accountId);
          const destAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
          const isTransfer = tx.type === 'transfer';
          const isLast = index === section.data.length - 1;
          const isRecurringTx = Boolean(tx.recurringId || /\(Recurrente/i.test(tx.description));
          const accLabel = acc?.name || acc?.institution || '';
          const subText = isTransfer
            ? `${acc?.name || 'Origen'} → ${destAcc?.name || 'Destino'}`
            : `${
                tx.remitCountry
                  ? `Envío · ${tx.remitCountry}`
                  : isRecurringTx
                  ? 'Recurrente'
                  : tx.isAntExpense
                  ? 'Hormiga'
                  : shortName(cat?.name) || 'General'
              } · ${accLabel}${tx.isApplied === false ? ' · Programado' : ''}`;

          return (
            <DayGroupItemCard last={isLast}>
              <TransactionItem
                icon={isTransfer ? ArrowLeftRight : undefined}
                tone={isTransfer ? 'info' : 'neutral'}
                tile={
                  !isTransfer ? (
                    <SmartIcon
                      iconName={cat?.icon}
                      color={cat?.color || c.primary}
                      titleForAutoBrand={tx.description}
                    />
                  ) : undefined
                }
                title={shortName(tx.description)}
                subtitle={subText}
                amount={mask(formatMoney(tx.amount, cur))}
                kind={tx.type}
                onPress={() => handleOpenTx(tx)}
              />
            </DayGroupItemCard>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon={Sparkles}
            title={
              transactions.length === 0 && !searchQuery.trim()
                ? 'Sin movimientos todavía'
                : 'Sin movimientos que coincidan'
            }
            text={
              accounts.length === 0
                ? 'Crea tu primera cuenta bancaria o de efectivo para empezar.'
                : 'Anota un gasto, ingreso o transferencia.'
            }
            actionLabel={accounts.length === 0 ? 'Agregar cuenta' : 'Registrar movimiento'}
            onAction={() =>
              accounts.length === 0
                ? router.push('/(tabs)/accounts')
                : openNewTransactionModal('expense')
            }
          />
        }
        ListFooterComponent={
          filteredTransactions.length > MAX_RECENT_TX ? (
            <Button
              label={`Ver historial en calendario (${filteredTransactions.length})`}
              icon={Calendar}
              variant="secondary"
              onPress={() => {
                setSelectedCalDate(today);
                const now = new Date();
                setCalMonth({ year: now.getFullYear(), month: now.getMonth() });
                setShowCalendarHistoryModal(true);
              }}
            />
          ) : undefined
        }
        ListHeaderComponent={
          <View style={{ marginBottom: S.headerGap }}>
            <Stack gap={S.section}>
            <GameGreetingHeader
              name={userProfile.name.trim() || 'Hola'}
              avatarUri={userProfile.avatarUri}
              onPressAvatar={() => router.push('/perks')}
              right={
                <View style={{ position: 'relative' }}>
                  <IconButton
                    icon={Bell}
                    label="Notificaciones"
                    onPress={() => router.push('/(tabs)/categories')}
                  />
                  {dueRecurring.length > 0 ? (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 11,
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: c.warning,
                        borderWidth: 2,
                        borderColor: c.surface,
                      }}
                    />
                  ) : null}
                </View>
              }
            />
            <LevelBar onPress={() => router.push('/perks')} />

            <BalanceCard
              label="Saldo disponible"
              labelAccessory={<PrivacyEye />}
              currency={cur}
              onPressCurrency={() => setShowCurrencyModal(true)}
              amount={<HeroAmount amount={includedTotalBalance} currency={cur} hidden={hidden} />}
              trend={
                hidden
                  ? undefined
                  : {
                      text: `${signed(monthlyCashflow.net, formatMoney(Math.abs(monthlyCashflow.net), cur))} este mes`,
                      positive: monthlyCashflow.net >= 0,
                    }
              }
              actions={
                <QuickActionRow>
                  <QuickAction
                    icon={Plus}
                    label="Registrar"
                    primary
                    onPress={() => openNewTransactionModal('expense')}
                  />
                  <QuickAction
                    icon={ArrowLeftRight}
                    label="Pasar"
                    onPress={() => openNewTransactionModal('transfer')}
                  />
                  <QuickAction
                    icon={Coffee}
                    label="Hormiga"
                    onPress={() => {
                      setAntAccId(sortedAccountsForSelection[0]?.id || accounts[0]?.id || '');
                      setAntAmount('');
                      setAntPreset('Café / Starbucks');
                      setAntCustomDesc('');
                      setShowAntModal(true);
                    }}
                  />
                  <QuickAction
                    icon={Calendar}
                    label="Calendario"
                    onPress={() => {
                      setSelectedCalDate(today);
                      const now = new Date();
                      setCalMonth({ year: now.getFullYear(), month: now.getMonth() });
                      setShowCalendarHistoryModal(true);
                    }}
                  />
                </QuickActionRow>
              }
            />

            {(() => {
              const ownSavFull = formatMoneyWhole(ownSavingsBalance, cur);
              const ownSavShort = formatMoneyFit(ownSavingsBalance, cur);
              const otherFull = formatMoneyWhole(otherPeopleTotalBalance, cur);
              const otherShort = formatMoneyFit(otherPeopleTotalBalance, cur);
              const netFull = formatMoneyWhole(netWorthBalance, cur);
              const netShort = formatMoneyFit(netWorthBalance, cur);
              return (
                <StatRow>
                  <StatTile
                    label="Mis ahorros"
                    value={mask(ownSavShort)}
                    hint={ownSavShort !== ownSavFull && !hidden ? ownSavFull : undefined}
                  />
                  {hasOtherMoney ? (
                    <StatTile
                      label="Dinero ajeno"
                      labelIcon={hideOtherMoney ? EyeOff : Eye}
                      value={hideOtherMoney ? '••••' : mask(otherShort)}
                      hint={!hideOtherMoney && !hidden && otherShort !== otherFull ? otherFull : undefined}
                      valueColor={c.warning}
                      onPress={toggleHideOtherMoney}
                    />
                  ) : null}
                  <StatTile
                    label="Patrimonio"
                    value={mask(netShort)}
                    hint={netShort !== netFull && !hidden ? netFull : undefined}
                    valueColor={c.info}
                  />
                </StatRow>
              );
            })()}

            <MissionsCard />

            {dueRecurring.length > 0 ? (
              <Section
                header={
                  <SectionHeader
                    title="Por confirmar"
                    count={dueRecurring.length}
                    actionLabel="Ver todo"
                    onAction={() => router.push('/(tabs)/recurring')}
                  />
                }
              >
                {dueRecurring.slice(0, 2).map((rec) => {
                  const acc = accountMap.get(rec.accountId);
                  const cat = categoryMap.get(rec.categoryId);
                  return (
                    <PendingCard
                      key={rec.id}
                      tile={
                        <IconTile
                          letter={rec.title.charAt(0).toUpperCase()}
                          color={cat?.color}
                          tone={rec.type === 'income' ? 'primary' : 'danger'}
                        />
                      }
                      title={rec.title}
                      subtitle={`${acc?.name || 'Cuenta'} · vence ${rec.nextDueDate}`}
                      amount={mask(formatMoney(rec.amount, cur))}
                      income={rec.type === 'income'}
                      onConfirm={() => confirmRecurringItem(rec.id)}
                      onPostpone={() => postponeRecurringItem(rec.id, 3)}
                      onMore={() => setMoreRecurringItem(rec)}
                    />
                  );
                })}
                <XpStrip text="+15 XP si confirmas a tiempo" />
              </Section>
            ) : null}

            <RunwayCard
              days={runwayMetrics.days}
              progress={runwayMetrics.progress}
              dailySafe={mask(formatMoneyWhole(runwayMetrics.dailySafe, cur))}
              nextPaycheck={runwayMetrics.nextPaycheck}
              onDetail={() =>
                router.push({ pathname: '/(tabs)/analytics', params: { tab: 'runway' } })
              }
              onAddIncome={() =>
                router.push({ pathname: '/(tabs)/recurring', params: { tab: 'recurring' } })
              }
            />

            {savingsGoals.length > 0 ? (
              <Section
                header={
                  <SectionHeader
                    title="Mis metas"
                    count={savingsGoals.length}
                    countTone="warning"
                    actionLabel="Ver todo"
                    onAction={() =>
                      router.push({ pathname: '/(tabs)/recurring', params: { tab: 'goals' } })
                    }
                  />
                }
              >
                {savingsGoals.slice(0, 2).map((goal) => {
                  const metrics = computeGoalMetrics(goal, goalContributions, cur, mask);
                  return (
                    <GoalCard
                      key={goal.id}
                      title={goal.title}
                      saved={mask(formatMoneyWhole(goal.savedAmount, cur))}
                      target={mask(formatMoneyWhole(goal.targetAmount, cur))}
                      ratio={metrics.ratio}
                      perWeek={metrics.perWeek}
                      dueDate={metrics.dueDate}
                      status={metrics.status}
                      onAdd={() => {
                        setContributingGoalId(goal.id);
                        setGoalContributionInput('');
                      }}
                      onPress={() =>
                        router.push({ pathname: '/(tabs)/recurring', params: { tab: 'goals' } })
                      }
                    />
                  );
                })}
              </Section>
            ) : null}

            <NextUnlockCard onPress={() => router.push('/perks')} />

            <Section
              header={
                <SectionHeader
                  title="Movimientos"
                  actionLabel="Ver todo"
                  onAction={() => {
                    setSelectedCalDate(today);
                    const now = new Date();
                    setCalMonth({ year: now.getFullYear(), month: now.getMonth() });
                    setShowCalendarHistoryModal(true);
                  }}
                />
              }
            >
              <SearchField
                placeholder="Buscar comercio, categoría o cuenta"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <ChipRow>
                <Chip
                  label="Todos"
                  active={selectedMonth === 'all' && !onlyAntFilter}
                  onPress={() => {
                    setSelectedMonth('all');
                    setOnlyAntFilter(false);
                  }}
                />
                <Chip
                  label="Hormiga"
                  active={onlyAntFilter}
                  onPress={() => setOnlyAntFilter(!onlyAntFilter)}
                />
                {availableMonths.map((ym) => (
                  <Chip
                    key={ym}
                    label={monthLabelText(ym)}
                    active={selectedMonth === ym}
                    onPress={() => setSelectedMonth(ym)}
                  />
                ))}
              </ChipRow>
            </Section>
          </Stack>
          </View>
        }
      />

      {/* Hoja inferior: Nuevo movimiento (como NuevoMovimientoRef) */}
      {showAddModal ? (
        <BottomSheet
          visible={showAddModal}
          title="Nuevo movimiento"
          onClose={() => setShowAddModal(false)}
          footer={
            <Button
              label={
                txType === 'income'
                  ? 'Guardar ingreso'
                  : txType === 'transfer'
                  ? 'Guardar transferencia'
                  : isRemittanceForm
                  ? 'Guardar envío'
                  : 'Guardar gasto'
              }
              onPress={handleSaveTransaction}
            />
          }
        >
          <Segmented
            options={[
              { key: 'expense', label: 'Gasto' },
              { key: 'income', label: 'Ingreso' },
              { key: 'transfer', label: 'Transferencia' },
            ]}
            value={txType}
            onChange={(nextType) => {
              setTxType(nextType);
              if (nextType !== 'transfer') {
                const firstCat = categories.find((cat) => cat.type === nextType);
                if (firstCat) setSelectedCategoryId(firstCat.id);
              }
            }}
            activeTone={txType === 'expense' ? 'danger' : txType === 'income' ? 'primary' : 'info'}
          />

          <AmountDisplay
            value={amount || '0'}
            currency={cur}
            color={txType === 'expense' ? c.danger : txType === 'income' ? c.primary : c.info}
          />

          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
              />
            </FormRow>
            {!isRemittanceForm ? (
              <FormRow label="Comisión">
                <FormInput
                  placeholder="0.00 (Opcional)"
                  keyboardType="decimal-pad"
                  value={fee}
                  onChangeText={setFee}
                />
              </FormRow>
            ) : null}
          </ListGroup>

          {txType !== 'transfer' ? (
            <Stack gap={S.tileGap}>
              <FormLabel>Categoría</FormLabel>
              <Row gap={S.tileGap}>
                {topThreeCats.map((cat) => (
                  <CategoryOption
                    key={cat.id}
                    icon={getCategoryLucideIcon(cat.id, cat.type)}
                    label={cat.id === 'cat-remittance' ? 'Envíos' : shortName(cat.name).split('/')[0].trim()}
                    selected={selectedCategoryId === cat.id}
                    onPress={() => setSelectedCategoryId(cat.id)}
                  />
                ))}
                <CategoryOption
                  icon={Tag}
                  label="Más"
                  selected={showMoreCats}
                  onPress={() => setShowMoreCats((prev) => !prev)}
                />
              </Row>
              {showMoreCats ? (
                <CategorySelectorField
                  label="Todas las categorías"
                  categories={formCats}
                  selectedId={selectedCategoryId}
                  onSelect={(id) => {
                    setSelectedCategoryId(id);
                    setShowMoreCats(false);
                  }}
                />
              ) : null}
            </Stack>
          ) : null}

          {isRemittanceForm ? (
            <>
              <ListGroup>
                <FormRow label="País">
                  <Pressable
                    onPress={() => setShowRemitCountryPicker(true)}
                    accessibilityRole="button"
                    style={{ flexDirection: 'row', alignItems: 'center' }}
                  >
                    <Text style={[T.rowTitle, { flex: 1, color: c.text }]}>{remitCountry}</Text>
                    <ChevronDown size={18} color={c.textMuted} />
                  </Pressable>
                </FormRow>
                <FormRow label="Comisión">
                  <FormInput
                    placeholder="$0.00"
                    keyboardType="decimal-pad"
                    value={fee}
                    onChangeText={setFee}
                  />
                </FormRow>
                <FormRow label="Cambio">
                  <FormInput
                    placeholder={`1 ${cur} = ? ${remitDestCur}`}
                    keyboardType="decimal-pad"
                    value={remitRate}
                    onChangeText={setRemitRate}
                  />
                </FormRow>
              </ListGroup>
              <Text style={[T.caption, { color: c.textSecondary, textAlign: 'center' }]}>
                Llegan{' '}
                <Strong num>
                  {mask(
                    remitParsedRate > 0 && remitParsedAmt > 0
                      ? `${Math.round(remitParsedAmt * remitParsedRate).toLocaleString('en-US')} ${remitDestCur}`
                      : `— ${remitDestCur}`
                  )}
                </Strong>
                {' · '}costo total{' '}
                <Strong num>{mask(formatMoney(remitParsedAmt + remitParsedFee, cur))}</Strong>
              </Text>
            </>
          ) : null}

          <ListGroup>
            <FormRow label={txType === 'transfer' ? 'Origen' : 'Cuenta'}>
              <AccountSelectorField
                bare
                accounts={sortedAccountsForSelection}
                selectedId={selectedAccountId}
                onSelect={setSelectedAccountId}
                currency={cur}
                isOtherPersonAccount={isOtherPersonAccount}
                isOwnSavingsAccount={isOwnSavingsAccount}
              />
            </FormRow>
            {txType === 'transfer' ? (
              <FormRow label="Destino">
                <AccountSelectorField
                  bare
                  accounts={sortedAccountsForSelection}
                  selectedId={toAccountId}
                  onSelect={setToAccountId}
                  currency={cur}
                  isOtherPersonAccount={isOtherPersonAccount}
                  isOwnSavingsAccount={isOwnSavingsAccount}
                />
              </FormRow>
            ) : null}
            <FormRow label="Nota">
              <FormInput
                placeholder={txType === 'transfer' ? 'Ej. A ahorros' : 'Ej. Almuerzo con Ana'}
                value={description}
                onChangeText={setDescription}
              />
            </FormRow>
            <FormRow label="Fecha">
              <Row gap={6}>
                <Chip label="Hoy" active={txDate === today} onPress={() => setTxDate(today)} />
                <Chip label="Ayer" active={txDate === yesterday} onPress={() => setTxDate(yesterday)} />
                <IconButton
                  icon={Calendar}
                  label="Elegir fecha"
                  variant="alt"
                  onPress={() => setShowAddDatePicker(true)}
                />
              </Row>
            </FormRow>
          </ListGroup>

          {txType === 'transfer' ? (
            <>
              <ListGroup>
                <SettingRow
                  title="Es un préstamo, lo voy a devolver"
                  subtitle="Registra la deuda en Control y recuerda devolverlo"
                  right={
                    <Toggle
                      value={isTransferLoan}
                      onChange={setIsTransferLoan}
                      label="Es un préstamo, lo voy a devolver"
                    />
                  }
                />
                {isTransferLoan ? (
                  <FormRow label="Devolver">
                    <DateField
                      bare
                      value={transferLoanDueDate}
                      onChange={setTransferLoanDueDate}
                      placeholder="Opcional"
                      title="¿Cuándo lo devuelves?"
                    />
                  </FormRow>
                ) : null}
              </ListGroup>
              {isTransferLoan &&
              (() => {
                const srcAcc = accountMap.get(selectedAccountId);
                return srcAcc && isOtherPersonAccount(srcAcc) ? (
                  <BannerBox
                    tone="warning"
                    title={`Este dinero es de ${srcAcc.ownerName?.trim() || 'otra persona'}. Recuerda devolverlo.`}
                  />
                ) : null;
              })()}
            </>
          ) : null}

          {txType === 'expense' ? (
            <ListGroup>
              <SettingRow
                icon={Coffee}
                tone="warning"
                title="Es un gasto hormiga"
                subtitle="Café, snack, propina o compra pequeña"
                right={
                  <Toggle
                    value={isAntExpense || selectedCategoryId === 'cat-ant'}
                    onChange={(val) => {
                      setIsAntExpense(val);
                      if (val) setSelectedCategoryId('cat-ant');
                    }}
                    label="Es un gasto hormiga"
                  />
                }
              />
            </ListGroup>
          ) : null}

          {txDate > today ? (
            <BannerBox
              tone="warning"
              icon={Clock}
              title="Fecha futura programada"
              subtitle={`Este monto se aplicará automáticamente el ${txDate}.`}
            />
          ) : null}

          <DatePickerModal
            visible={showAddDatePicker}
            onClose={() => setShowAddDatePicker(false)}
            date={txDate}
            onSelectDate={setTxDate}
            title="Fecha del movimiento"
          />

          {showRemitCountryPicker ? (
            <BottomSheet
              visible={showRemitCountryPicker}
              title="País de destino"
              onClose={() => setShowRemitCountryPicker(false)}
            >
              {REMIT_COUNTRIES.map((rc) => {
                const isSel = rc.country === remitCountry;
                return (
                  <OptionRow
                    key={rc.country}
                    title={rc.country}
                    subtitle={`Moneda local: ${rc.currency}`}
                    selected={isSel}
                    right={isSel ? <Check size={18} color={c.primary} /> : undefined}
                    onPress={() => {
                      setRemitCountry(rc.country);
                      setShowRemitCountryPicker(false);
                    }}
                  />
                );
              })}
            </BottomSheet>
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Detalle y edición de movimiento */}
      {editingTx ? (
        <BottomSheet
          visible={editingTx !== null}
          title="Editar movimiento"
          onClose={() => setEditingTx(null)}
          footer={
            <Row gap={S.tileGap}>
              <Button
                label="Eliminar"
                icon={Trash2}
                variant="danger"
                onPress={async () => {
                  const idToDelete = editingTx.id;
                  setEditingTx(null);
                  const undoFn = await deleteTransaction(idToDelete);
                  if (undoFn) showUndo('Movimiento eliminado', undoFn);
                }}
              />
              <Button
                label="Guardar cambios"
                icon={Check}
                flex
                onPress={async () => {
                  if (!editingTx) return;
                  const editCur = accountMap.get(editTxAccId)?.currency || cur;
                  const parsedAmt = parseMoneyInput(editTxAmount, editCur);
                  const parsedFee = parseMoneyInput(editTxFee, editCur);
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
                    isAntExpense:
                      editTxType === 'expense' ? editTxIsAnt || editTxCatId === 'cat-ant' : false,
                    remitCountry:
                      editTxType === 'expense' && editTxCatId === 'cat-remittance'
                        ? editTxRemitCountry.trim() || undefined
                        : undefined,
                    remitRate:
                      editTxType === 'expense' && editTxCatId === 'cat-remittance'
                        ? parseMoneyInput(editTxRemitRate, cur) || undefined
                        : undefined,
                  });
                  hapticSuccess();
                  setEditingTx(null);
                }}
              />
            </Row>
          }
        >
          <Segmented
            options={[
              { key: 'expense', label: 'Gasto' },
              { key: 'income', label: 'Ingreso' },
              { key: 'transfer', label: 'Transferir' },
            ]}
            value={editTxType}
            onChange={(t) => {
              setEditTxType(t);
              if (t !== 'transfer') {
                const firstCat = categories.find((cat) => cat.type === t);
                if (firstCat) setEditTxCatId(firstCat.id);
              }
            }}
            activeTone={
              editTxType === 'expense' ? 'danger' : editTxType === 'income' ? 'primary' : 'info'
            }
          />

          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                keyboardType="decimal-pad"
                value={editTxAmount}
                onChangeText={setEditTxAmount}
              />
            </FormRow>
            <FormRow label="Comisión">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={editTxFee}
                onChangeText={setEditTxFee}
              />
            </FormRow>
            <FormRow label="Nota">
              <FormInput value={editTxDesc} onChangeText={setEditTxDesc} />
            </FormRow>
            <FormRow label="Fecha">
              <DateField bare value={editTxDate} onChange={setEditTxDate} title="Fecha del movimiento" />
            </FormRow>
            <FormRow label={editTxType === 'transfer' ? 'Origen' : 'Cuenta'}>
              <AccountSelectorField
                bare
                accounts={sortedAccountsForSelection}
                selectedId={editTxAccId}
                onSelect={setEditTxAccId}
                currency={cur}
                isOtherPersonAccount={isOtherPersonAccount}
                isOwnSavingsAccount={isOwnSavingsAccount}
              />
            </FormRow>
            {editTxType === 'transfer' ? (
              <FormRow label="Destino">
                <AccountSelectorField
                  bare
                  accounts={sortedAccountsForSelection}
                  selectedId={editTxToAccId}
                  onSelect={setEditTxToAccId}
                  currency={cur}
                  isOtherPersonAccount={isOtherPersonAccount}
                  isOwnSavingsAccount={isOwnSavingsAccount}
                />
              </FormRow>
            ) : null}
          </ListGroup>

          {editTxType === 'transfer' ? null : (
            <>
              <CategorySelectorField
                label="Categoría"
                categories={categories.filter((cat) => cat.type === editTxType)}
                selectedId={editTxCatId}
                onSelect={setEditTxCatId}
              />
              {editTxType === 'expense' && editTxCatId === 'cat-remittance' ? (
                <ListGroup>
                  <FormRow label="País">
                    <FormInput
                      placeholder="Colombia"
                      value={editTxRemitCountry}
                      onChangeText={setEditTxRemitCountry}
                    />
                  </FormRow>
                  <FormRow label="Cambio">
                    <FormInput
                      placeholder="Tasa de cambio"
                      keyboardType="decimal-pad"
                      value={editTxRemitRate}
                      onChangeText={setEditTxRemitRate}
                    />
                  </FormRow>
                </ListGroup>
              ) : null}
              {editTxType === 'expense' ? (
                <ListGroup>
                  <SettingRow
                    icon={Coffee}
                    tone="warning"
                    title="Marcar como gasto hormiga"
                    right={
                      <Toggle
                        value={editTxIsAnt || editTxCatId === 'cat-ant'}
                        onChange={(val) => {
                          setEditTxIsAnt(val);
                          if (val) setEditTxCatId('cat-ant');
                        }}
                        label="Marcar como gasto hormiga"
                      />
                    }
                  />
                </ListGroup>
              ) : null}
            </>
          )}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Gasto hormiga rápido */}
      {showAntModal ? (
        <BottomSheet
          visible={showAntModal}
          title="Registrar gasto hormiga"
          onClose={() => setShowAntModal(false)}
          footer={
            <Button
              label="Guardar hormiga"
              onPress={async () => {
                const accId = antAccId || accounts[0]?.id;
                const parsed = parseMoneyInput(antAmount, accountMap.get(accId || '')?.currency || cur);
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
            />
          }
        >
          <AmountDisplay value={antAmount || '0'} currency={cur} color={c.warning} />

          <FormLabel>¿En qué se te fue el antojo?</FormLabel>
          <ChipRow>
            {ANT_PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={preset}
                active={antPreset === preset}
                onPress={() => setAntPreset(preset)}
              />
            ))}
          </ChipRow>

          <FormLabel>Monto rápido</FormLabel>
          <ChipRow>
            {ANT_QUICK_AMOUNTS.map((qAmt) => (
              <Chip
                key={qAmt}
                label={`$${qAmt}`}
                active={antAmount === qAmt}
                onPress={() => setAntAmount(qAmt)}
              />
            ))}
          </ChipRow>

          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                placeholder="Ej. 5.50"
                keyboardType="decimal-pad"
                value={antAmount}
                onChangeText={setAntAmount}
              />
            </FormRow>
            <FormRow label="Nota">
              <FormInput
                placeholder="Ej. Iced Latte, Doritos..."
                value={antCustomDesc}
                onChangeText={setAntCustomDesc}
              />
            </FormRow>
          </ListGroup>

          <AccountSelectorField
            label="¿Con qué cuenta o tarjeta pagaste?"
            accounts={sortedAccountsForSelection}
            selectedId={antAccId}
            onSelect={setAntAccId}
            currency={cur}
            isOtherPersonAccount={isOtherPersonAccount}
            isOwnSavingsAccount={isOwnSavingsAccount}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Cambiar moneda */}
      {showCurrencyModal ? (
        <BottomSheet
          visible={showCurrencyModal}
          title={`Cambiar moneda (${cur})`}
          onClose={() => setShowCurrencyModal(false)}
          footer={
            <Button
              label="Gestionar monedas en Ajustes"
              variant="secondary"
              onPress={() => {
                setShowCurrencyModal(false);
                router.push('/(tabs)/categories');
              }}
            />
          }
        >
          {(() => {
            const secList = userProfile.secondaryCurrencies || [];
            const configuredCodes = new Set([cur, ...secList]);
            return POPULAR_CURRENCIES.filter((item) => configuredCodes.has(item.code)).map((item) => {
              const isSel = item.code === cur;
              return (
                <OptionRow
                  key={item.code}
                  title={`${item.code} (${item.symbol})`}
                  subtitle={item.name}
                  selected={isSel}
                  right={isSel ? <Check size={18} color={c.primary} /> : undefined}
                  onPress={async () => {
                    if (item.code !== cur) {
                      const nextSec = Array.from(
                        new Set([cur, ...secList.filter((x) => x !== item.code)])
                      );
                      await updateUserProfile({
                        currency: item.code,
                        secondaryCurrencies: nextSec,
                      });
                    }
                    setShowCurrencyModal(false);
                  }}
                />
              );
            });
          })()}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Opciones "Más" de Por confirmar (ActionList) */}
      {moreRecurringItem ? (
        <BottomSheet
          visible={moreRecurringItem !== null}
          title={`${moreRecurringItem.title} · ${mask(formatMoney(moreRecurringItem.amount, cur))}`}
          onClose={() => setMoreRecurringItem(null)}
        >
          <ActionList
            items={[
              {
                icon: Clock,
                label: 'Posponer 7 días',
                onPress: () => {
                  const id = moreRecurringItem.id;
                  setMoreRecurringItem(null);
                  postponeRecurringItem(id, 7);
                },
              },
              {
                icon: Calendar,
                label: 'Elegir otra fecha',
                onPress: () => {
                  const rec = moreRecurringItem;
                  setMoreRecurringItem(null);
                  setPickingDateForRec(rec);
                },
              },
              {
                icon: SkipForward,
                label: 'Omitir este ciclo',
                danger: true,
                onPress: () => {
                  const id = moreRecurringItem.id;
                  setMoreRecurringItem(null);
                  skipRecurringCycle(id);
                },
              },
            ]}
          />
        </BottomSheet>
      ) : null}

      <DatePickerModal
        visible={Boolean(pickingDateForRec)}
        onClose={() => setPickingDateForRec(null)}
        date={pickingDateForRec?.nextDueDate || today}
        title="Elegir próxima fecha"
        onSelectDate={(picked) => {
          if (pickingDateForRec) {
            postponeRecurringToDate(pickingDateForRec.id, picked);
          }
          setPickingDateForRec(null);
        }}
      />

      {/* Hoja inferior: Calendario de historial */}
      <CalendarHistorySheet
        visible={showCalendarHistoryModal}
        onClose={() => setShowCalendarHistoryModal(false)}
        calMonth={calMonth}
        setCalMonth={setCalMonth}
        selectedCalDate={selectedCalDate}
        setSelectedCalDate={setSelectedCalDate}
        today={today}
        transactions={transactions}
        accountMap={accountMap}
        categoryMap={categoryMap}
        currency={cur}
        onSelectTransaction={handleOpenTx}
      />

      {/* Hoja inferior: Abonar rápido a meta */}
      {contributingGoalId ? (
        <BottomSheet
          visible={Boolean(contributingGoalId)}
          title="Abonar a meta de ahorro"
          onClose={() => setContributingGoalId(null)}
          footer={
            <Button
              label="Sumar al ahorro"
              onPress={async () => {
                const amt = parseMoneyInput(goalContributionInput, cur);
                if (!isNaN(amt) && amt !== 0) {
                  await updateSavingsGoalAmount(contributingGoalId, amt);
                }
                setContributingGoalId(null);
              }}
            />
          }
        >
          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                placeholder="Ej. 100.00"
                keyboardType="decimal-pad"
                value={goalContributionInput}
                onChangeText={setGoalContributionInput}
              />
            </FormRow>
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Cierre de mes */}
      <MonthSummarySheet
        visible={showMonthSummaryModal}
        yearMonth={prevMonthYM}
        onClose={() => {
          setShowMonthSummaryModal(false);
          markMonthSummaryShown(prevMonthYM);
        }}
        onViewDetail={() => {
          setShowMonthSummaryModal(false);
          markMonthSummaryShown(prevMonthYM);
          router.push({
            pathname: '/(tabs)/analytics',
            params: { tab: 'chart', month: prevMonthYM },
          });
        }}
      />

      {!loading && !hasCompletedOnboarding && !welcomeSeen ? (
        <Modal visible animationType="fade" statusBarTranslucent>
          <WelcomeGoogle onDone={() => { void markWelcomeSeen(); }} />
        </Modal>
      ) : null}

      <OnboardingView
        visible={(!hasCompletedOnboarding && welcomeSeen) || showOnboardingModal}
        onFinish={() => {
          setShowOnboardingModal(false);
          setHasCompletedOnboarding(true);
        }}
      />
    </View>
  );
}
