import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, Text } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Bell,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  Ellipsis,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Laptop,
  Layers,
  PiggyBank,
  Plane,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useFinance } from '../../src/context/FinanceContext';
import {
  DebtPayoffStrategy,
  InstallmentDebt,
  LoanDirection,
  LoanRecord,
  RecurrenceFrequency,
  RecurringItem,
  SavingsGoal,
} from '../../src/types/finance';
import { BRAND_PRESETS, GENERAL_ICONS, SmartIcon } from '../../src/components/BrandIcon';
import { AccountSelectorField, CategorySelectorField } from '../../src/components/PickerModal';
import { DateField } from '../../src/components/DatePickerModal';
import { formatMoney } from '../../src/constants/currencies';
import { localDateKey } from '../../src/utils/dates';
import { formatDayShort, formatMoneyWhole, pluralCount } from '../../src/utils/formatters';
import { parseMoneyInput } from '../../src/utils/money';
import { roundMoney2, splitSharedNames } from '../../src/utils/sharedLoans';
import {
  BNPL_PLATFORMS,
  CATEGORY_COLOR_PALETTE,
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_DEBT_COLOR,
} from '../../src/constants/palette';
import { R, S, T, useUI } from '../../src/ui/theme';
import {
  Amount,
  Badge,
  BannerBox,
  Button,
  Card,
  Chip,
  ChipRow,
  ChoiceCard,
  ColorSwatchRow,
  EmptyStateCard,
  FormInput,
  FormRow,
  IconButton,
  IconTile,
  LinkText,
  ListGroup,
  ListRow,
  MetaRow,
  OptionRow,
  Overline,
  ProgressBar,
  Row,
  Screen,
  ScreenHeader,
  Section,
  SectionHeader,
  Segmented,
  SettingRow,
  Stack,
  StatRow,
  StatTile,
  Strong,
  Toggle,
} from '../../src/ui/components';
import { BottomSheet, FormLabel, InstallmentCard } from '../../src/ui/blocks';
import { ActionList, EmptyState, GoalCard, usePrivacy } from '../../src/ui/features';
import { useUndo } from '../../src/context/UndoContext';
import { hapticSuccess } from '../../src/utils/haptics';
import { computeGoalMetrics } from '../../src/utils/goalMetrics';
import {
  buildInstallmentsView,
  calculateProjectedDates,
  getNextDueDate,
  InstallmentSortMode,
} from '../../src/utils/installmentDates';

type ControlSubTab = 'recurring' | 'debts' | 'loans' | 'goals';

const GOAL_ICONS: { key: string; label: string; Icon: LucideIcon }[] = [
  { key: 'flag-outline', label: 'Meta', Icon: Target },
  { key: 'airplane-outline', label: 'Viaje', Icon: Plane },
  { key: 'car-outline', label: 'Auto', Icon: Car },
  { key: 'home-outline', label: 'Casa', Icon: Home },
  { key: 'school-outline', label: 'Estudios', Icon: GraduationCap },
  { key: 'gift-outline', label: 'Regalo', Icon: Gift },
  { key: 'shield-checkmark-outline', label: 'Emergencia', Icon: ShieldCheck },
  { key: 'mci:piggy-bank-outline', label: 'Ahorro', Icon: PiggyBank },
  { key: 'heart-outline', label: 'Salud', Icon: Heart },
  { key: 'laptop-outline', label: 'Equipo', Icon: Laptop },
];

export default function ControlScreen() {
  const { c } = useUI();
  const { mask } = usePrivacy();
  const { showUndo } = useUndo();
  const {
    recurringItems,
    accounts,
    categories,
    transactions,
    accountMap,
    categoryMap,
    loans,
    loanPayments,
    savingsGoals,
    goalContributions,
    installmentDebts,
    installmentPaymentLog,
    installmentsView,
    updateInstallmentsView,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    addRecurringItem,
    updateRecurringItem,
    toggleRecurringReimbursed,
    updateRecurringSharing,
    confirmRecurringItem,
    postponeRecurringItem,
    skipRecurringCycle,
    deleteRecurringItem,
    addLoanRecord,
    updateLoanRecord,
    registerLoanPayment,
    splitLoanByPerson,
    createInterAccountLoan,
    deleteLoanRecord,
    clearSettledLoans,
    addInstallmentDebt,
    updateInstallmentDebt,
    registerInstallmentPayment,
    deleteInstallmentDebt,
    addSavingsGoal,
    updateSavingsGoal,
    updateSavingsGoalAmount,
    deleteSavingsGoal,
    userProfile,
  } = useFinance();

  const cur = userProfile.currency || 'USD';
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const params = useLocalSearchParams<{ tab?: string }>();
  const [subTab, setSubTab] = useState<ControlSubTab>('recurring');

  useEffect(() => {
    if (
      params.tab === 'recurring' ||
      params.tab === 'debts' ||
      params.tab === 'loans' ||
      params.tab === 'goals'
    ) {
      setSubTab(params.tab);
    }
  }, [params.tab]);

  const currencyAccounts = useMemo(
    () => accounts.filter((a) => (a.currency || 'USD') === cur),
    [accounts, cur]
  );

  const accCurrencyMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of accounts) map.set(a.id, a.currency || 'USD');
    return map;
  }, [accounts]);

  const currencyRecurringItems = useMemo(
    () => recurringItems.filter((r) => (accCurrencyMap.get(r.accountId) || 'USD') === cur),
    [recurringItems, accCurrencyMap, cur]
  );

  const currencyDebts = useMemo(
    () =>
      installmentDebts.filter((d) =>
        d.accountId ? (accCurrencyMap.get(d.accountId) || 'USD') === cur : cur === 'USD'
      ),
    [installmentDebts, accCurrencyMap, cur]
  );

  const currencyLoans = useMemo(
    () =>
      loans.filter((l) =>
        l.accountId ? (accCurrencyMap.get(l.accountId) || 'USD') === cur : cur === 'USD'
      ),
    [loans, accCurrencyMap, cur]
  );

  const sortedAccounts = useMemo(() => {
    const own = currencyAccounts.filter((a) => !isOtherPersonAccount(a) && a.includeInTotal);
    const separated = currencyAccounts.filter((a) => isOtherPersonAccount(a) || !a.includeInTotal);
    return [...own, ...separated];
  }, [currencyAccounts, isOtherPersonAccount]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (subTab !== 'recurring') {
        setSubTab('recurring');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [subTab]);

  // --- Estados Recurrentes ---
  const [showAddRecModal, setShowAddRecModal] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringItem | null>(null);
  const [moreRecurring, setMoreRecurring] = useState<RecurringItem | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [nextDueDate, setNextDueDate] = useState(() => localDateKey());
  const [reminderDaysBefore, setReminderDaysBefore] = useState<number>(1);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [isSharedSub, setIsSharedSub] = useState(false);
  const [sharedWithNames, setSharedWithNames] = useState('');
  const [sharedPeopleCount, setSharedPeopleCount] = useState(2);
  const [customMyShare, setCustomMyShare] = useState('');

  const [editingSharedRec, setEditingSharedRec] = useState<RecurringItem | null>(null);
  const [editIsShared, setEditIsShared] = useState(true);
  const [editSharedNames, setEditSharedNames] = useState('');
  const [editSharedCount, setEditSharedCount] = useState(2);
  const [editMyShare, setEditMyShare] = useState('');

  const [confirmingItemId, setConfirmingItemId] = useState<string | null>(null);
  const [customConfirmAmount, setCustomConfirmAmount] = useState('');

  // --- Estados Cuotas ---
  const [payoffStrategy, setPayoffStrategy] = useState<DebtPayoffStrategy>('snowball');
  const [extraMonthlySnowball, setExtraMonthlySnowball] = useState('');
  const [showAddDebtModal, setShowAddDebtModal] = useState(false);
  const [editingDebt, setEditingDebt] = useState<InstallmentDebt | null>(null);
  const [selectedDebtMenu, setSelectedDebtMenu] = useState<InstallmentDebt | null>(null);
  const [debtTitle, setDebtTitle] = useState('');
  const [debtPlatform, setDebtPlatform] = useState('Affirm');
  const [debtTotalAmount, setDebtTotalAmount] = useState('');
  const [debtRemaining, setDebtRemaining] = useState('');
  const [debtMinPayment, setDebtMinPayment] = useState('');
  const [debtInterestApr, setDebtInterestApr] = useState('0');
  const [debtDueDates, setDebtDueDates] = useState('');
  const [debtInstTotal, setDebtInstTotal] = useState('4');
  const [debtInstPaid, setDebtInstPaid] = useState('0');
  const [debtColor, setDebtColor] = useState(DEFAULT_DEBT_COLOR);
  const [debtIcon, setDebtIcon] = useState('card-outline');
  const [debtFrequency, setDebtFrequency] = useState<'monthly' | 'biweekly' | 'weekly'>('monthly');
  const [debtFirstDueDate, setDebtFirstDueDate] = useState(() => localDateKey());
  const [debtReminderDays, setDebtReminderDays] = useState<number>(1);
  const [debtAccountId, setDebtAccountId] = useState<string>('');

  const projectedDates = useMemo(() => {
    const tot = parseInt(debtInstTotal, 10) || 4;
    const paid = parseInt(debtInstPaid, 10) || 0;
    return calculateProjectedDates(debtFirstDueDate, debtFrequency, tot, paid);
  }, [debtFirstDueDate, debtFrequency, debtInstTotal, debtInstPaid]);

  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);
  const [debtPaymentInput, setDebtPaymentInput] = useState('');
  const [debtPayFromAccId, setDebtPayFromAccId] = useState<string>('');
  const [debtPayDate, setDebtPayDate] = useState(() => localDateKey());
  const [showDebtSortModal, setShowDebtSortModal] = useState(false);
  const [showLaterDebts, setShowLaterDebts] = useState(false);
  const [showCompletedDebtsSheet, setShowCompletedDebtsSheet] = useState(false);

  // --- Estados Préstamos ---
  const [showSettledLoansSheet, setShowSettledLoansSheet] = useState(false);
  const [settledLoansTab, setSettledLoansTab] = useState<'lent' | 'borrowed'>('lent');
  const [expandedSettledLoanMenuId, setExpandedSettledLoanMenuId] = useState<string | null>(null);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [loanFormMode, setLoanFormMode] = useState<'lent' | 'borrowed' | 'between'>('lent');
  const [personName, setPersonName] = useState('');
  const [loanDirection, setLoanDirection] = useState<LoanDirection>('lent');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanFee, setLoanFee] = useState('');
  const [loanCategory, setLoanCategory] = useState('');
  const [loanNotes, setLoanNotes] = useState('');
  const [loanDueDate, setLoanDueDate] = useState('');
  const [loanAccountId, setLoanAccountId] = useState('');
  const [loanSourceAccountId, setLoanSourceAccountId] = useState('');
  const [loanBetweenDate, setLoanBetweenDate] = useState(() => localDateKey());
  const [payingLoanId, setPayingLoanId] = useState<string | null>(null);
  const [loanPaymentInput, setLoanPaymentInput] = useState('');
  const [loanPayFee, setLoanPayFee] = useState('');
  const [loanPayAccountId, setLoanPayAccountId] = useState('');
  const [loanPayDate, setLoanPayDate] = useState(localDateKey());

  // --- Hoja "Cobrar" de recurrente compartido ---
  const [collectRecItem, setCollectRecItem] = useState<RecurringItem | null>(null);
  const [collectAccountId, setCollectAccountId] = useState('');
  const [collectDate, setCollectDate] = useState(localDateKey());
  const [collectPartialLoanId, setCollectPartialLoanId] = useState<string | null>(null);
  const [collectPartialInput, setCollectPartialInput] = useState('');

  const loanPaymentsMap = useMemo(() => {
    const map = new Map<string, typeof loanPayments>();
    for (const lp of loanPayments) {
      const list = map.get(lp.loanId) || [];
      list.push(lp);
      map.set(lp.loanId, list);
    }
    return map;
  }, [loanPayments]);

  const openCollectSheet = (item: RecurringItem) => {
    setCollectRecItem(item);
    setCollectAccountId(item.accountId || sortedAccounts[0]?.id || '');
    setCollectDate(localDateKey());
    setCollectPartialLoanId(null);
    setCollectPartialInput('');
  };

  const collectSheetData = useMemo(() => {
    if (!collectRecItem) return null;
    const titleNorm = collectRecItem.title.trim().toLowerCase();
    const allForRec = currencyLoans.filter(
      (l) => l.direction === 'lent' && (l.category || '').trim().toLowerCase() === titleNorm
    );
    const unsettledForRec = allForRec.filter((l) => !l.isSettled);
    let cycleLoans = allForRec;
    if (unsettledForRec.length > 0) {
      const activeFloor = unsettledForRec.reduce(
        (min, l) => (l.date < min ? l.date : min),
        unsettledForRec[0].date
      );
      cycleLoans = allForRec.filter((l) => !l.isSettled || l.date >= activeFloor);
    } else if (allForRec.length > 0) {
      const latestDate = allForRec.reduce(
        (max, l) => (l.date > max ? l.date : max),
        allForRec[0].date
      );
      cycleLoans = allForRec.filter((l) => l.date >= latestDate);
    }
    const totalExpected = roundMoney2(cycleLoans.reduce((sum, l) => sum + l.totalAmount, 0));
    const totalCollected = roundMoney2(cycleLoans.reduce((sum, l) => sum + l.paidAmount, 0));
    const totalPending = roundMoney2(Math.max(0, totalExpected - totalCollected));
    return {
      loans: cycleLoans,
      unsettledLoans: cycleLoans.filter((l) => !l.isSettled),
      totalExpected,
      totalCollected,
      totalPending,
    };
  }, [collectRecItem, currencyLoans]);

  // --- Estados Metas ---
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [selectedGoalMenu, setSelectedGoalMenu] = useState<SavingsGoal | null>(null);
  const [selectedLoanMenu, setSelectedLoanMenu] = useState<LoanRecord | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [goalIcon, setGoalIcon] = useState('mci:piggy-bank-outline');
  const [goalColor, setGoalColor] = useState(DEFAULT_CATEGORY_COLOR);
  const [contributingGoalId, setContributingGoalId] = useState<string | null>(null);
  const [goalContributionInput, setGoalContributionInput] = useState('');

  const openNewGoalModal = () => {
    setEditingGoal(null);
    setGoalTitle('');
    setGoalTarget('');
    setGoalSaved('');
    setGoalTargetDate('');
    setGoalIcon('mci:piggy-bank-outline');
    setGoalColor(DEFAULT_CATEGORY_COLOR);
    setShowGoalModal(true);
  };

  const openEditGoalModal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setGoalTitle(goal.title);
    setGoalTarget(String(goal.targetAmount));
    setGoalSaved(String(goal.savedAmount));
    setGoalTargetDate(goal.targetDate || goal.deadline || '');
    setGoalIcon(goal.icon);
    setGoalColor(goal.color);
    setShowGoalModal(true);
  };

  const openAddRecurringModal = () => {
    setEditingRecurring(null);
    setSelectedAccountId(sortedAccounts[0]?.id || accounts[0]?.id || '');
    const defaultCat = categories.find((cat) => cat.type === 'expense');
    setSelectedCategoryId(defaultCat?.id || '');
    setTitle('');
    setAmount('');
    setType('expense');
    setFrequency('monthly');
    setIsSharedSub(false);
    setSharedWithNames('');
    setSharedPeopleCount(2);
    setCustomMyShare('');
    setNextDueDate(localDateKey());
    setReminderDaysBefore(1);
    setShowAddRecModal(true);
  };

  const openEditRecurringModal = (rec: RecurringItem) => {
    setEditingRecurring(rec);
    setSelectedAccountId(rec.accountId);
    setSelectedCategoryId(rec.categoryId);
    setTitle(rec.title);
    setAmount(String(rec.amount));
    setType(rec.type);
    setFrequency(rec.frequency);
    setIsSharedSub(Boolean(rec.isShared));
    setSharedWithNames(rec.sharedWithNames || '');
    setSharedPeopleCount(rec.sharedPeopleCount && rec.sharedPeopleCount > 1 ? rec.sharedPeopleCount : 2);
    setCustomMyShare(
      rec.myShareAmount !== undefined && rec.myShareAmount > 0 ? String(rec.myShareAmount) : ''
    );
    setNextDueDate(rec.nextDueDate);
    setReminderDaysBefore(rec.reminderDaysBefore ?? 1);
    setShowAddRecModal(true);
  };

  const openNewDebtModal = () => {
    setEditingDebt(null);
    setDebtTitle('');
    setDebtPlatform('Affirm');
    setDebtTotalAmount('');
    setDebtRemaining('');
    setDebtMinPayment('');
    setDebtInterestApr('0');
    setDebtDueDates('');
    setDebtInstTotal('4');
    setDebtInstPaid('0');
    setDebtColor(DEFAULT_DEBT_COLOR);
    setDebtIcon('card-outline');
    setDebtFrequency('monthly');
    setDebtFirstDueDate(localDateKey());
    setDebtReminderDays(1);
    setDebtAccountId(accounts[0]?.id || '');
    setShowAddDebtModal(true);
  };

  const openEditDebtModal = (debt: InstallmentDebt) => {
    setEditingDebt(debt);
    setDebtTitle(debt.title);
    setDebtPlatform(debt.platform);
    setDebtTotalAmount(String(debt.totalAmount));
    setDebtRemaining(String(debt.remainingBalance));
    setDebtMinPayment(String(debt.minimumPayment));
    setDebtInterestApr(String(debt.interestRate));
    setDebtDueDates(debt.dueDates);
    setDebtInstTotal(String(debt.installmentsTotal));
    setDebtInstPaid(String(debt.installmentsPaid));
    setDebtColor(debt.color);
    setDebtIcon(debt.icon);
    setDebtFrequency(debt.frequency || 'monthly');
    setDebtFirstDueDate(debt.firstDueDate || localDateKey());
    setDebtReminderDays(debt.reminderDaysBefore ?? 1);
    setDebtAccountId(debt.accountId || '');
    setShowAddDebtModal(true);
  };

  const openNewLoanModal = () => {
    setEditingLoan(null);
    setLoanFormMode('lent');
    setPersonName('');
    setLoanDirection('lent');
    setLoanAmount('');
    setLoanFee('');
    setLoanCategory('');
    setLoanNotes('');
    setLoanDueDate('');
    const ownActive = sortedAccounts.filter((a) => !isOtherPersonAccount(a) && !isOwnSavingsAccount(a));
    const savOrOther = sortedAccounts.filter((a) => isOwnSavingsAccount(a) || isOtherPersonAccount(a));
    setLoanSourceAccountId(savOrOther[0]?.id || sortedAccounts[1]?.id || sortedAccounts[0]?.id || '');
    setLoanAccountId(ownActive[0]?.id || sortedAccounts[0]?.id || accounts[0]?.id || '');
    setLoanBetweenDate(localDateKey());
    setShowLoanModal(true);
  };

  const openEditLoanModal = (loan: LoanRecord) => {
    setEditingLoan(loan);
    setLoanFormMode(loan.direction);
    setPersonName(loan.personName);
    setLoanDirection(loan.direction);
    setLoanAmount(String(loan.totalAmount));
    setLoanFee(loan.fee && loan.fee > 0 ? String(loan.fee) : '');
    setLoanCategory(loan.category || '');
    setLoanNotes(loan.notes || '');
    setLoanDueDate(loan.dueDate || '');
    setLoanAccountId(loan.accountId || '');
    setShowLoanModal(true);
  };

  const handleSaveRecurring = async () => {
    const recCur = accountMap.get(selectedAccountId)?.currency || cur;
    const parsed = parseMoneyInput(amount, recCur);
    if (!title.trim() || !parsed || parsed <= 0 || !selectedAccountId || !selectedCategoryId) {
      return;
    }

    const parsedMyShare = customMyShare.trim() ? parseMoneyInput(customMyShare, recCur) : NaN;
    const finalMyShare =
      isSharedSub && !isNaN(parsedMyShare) && parsedMyShare >= 0
        ? parsedMyShare
        : isSharedSub
        ? parsed / Math.max(2, sharedPeopleCount)
        : parsed;

    if (editingRecurring) {
      await updateRecurringItem(editingRecurring.id, {
        title: title.trim(),
        amount: parsed,
        type,
        categoryId: selectedCategoryId,
        accountId: selectedAccountId,
        frequency,
        nextDueDate,
        reminderDaysBefore,
        notes: editingRecurring.notes,
      });
      if (
        isSharedSub !== editingRecurring.isShared ||
        sharedWithNames !== (editingRecurring.sharedWithNames || '')
      ) {
        await updateRecurringSharing(editingRecurring.id, {
          isShared: isSharedSub,
          sharedWithNames: isSharedSub ? sharedWithNames.trim() || undefined : undefined,
          sharedPeopleCount: isSharedSub ? Math.max(2, sharedPeopleCount) : 1,
          myShareAmount: isSharedSub ? finalMyShare : parsed,
        });
      }
      setEditingRecurring(null);
    } else {
      await addRecurringItem({
        title: title.trim(),
        amount: parsed,
        type,
        categoryId: selectedCategoryId,
        accountId: selectedAccountId,
        frequency,
        nextDueDate,
        reminderDaysBefore,
        isShared: isSharedSub,
        sharedWithNames: isSharedSub ? sharedWithNames.trim() || undefined : undefined,
        sharedPeopleCount: isSharedSub ? Math.max(2, sharedPeopleCount) : 1,
        myShareAmount: isSharedSub ? finalMyShare : parsed,
      });
    }
    setShowAddRecModal(false);
    hapticSuccess();
  };

  const handleSaveInstallmentDebt = async () => {
    const debtCur = accountMap.get(debtAccountId)?.currency || cur;
    const orig = parseMoneyInput(debtTotalAmount, debtCur);
    const minP = parseMoneyInput(debtMinPayment, debtCur);
    const apr = parseMoneyInput(debtInterestApr, debtCur);
    const totInst = Math.max(1, parseInt(debtInstTotal, 10) || 4);
    const paidInst = Math.max(0, parseInt(debtInstPaid, 10) || 0);
    const fallbackRem = parseMoneyInput(debtRemaining, debtCur);
    const finalTotal = !isNaN(orig) && orig > 0 ? orig : !isNaN(fallbackRem) && fallbackRem > 0 ? fallbackRem : 0;

    if (!debtTitle.trim() || finalTotal <= 0) {
      Alert.alert('Datos incompletos', 'Ingresa el nombre y el total de la compra.');
      return;
    }

    const finalMinPayment =
      minP > 0 ? minP : Number((finalTotal / totInst).toFixed(2));
    const rem = Math.max(0, Number((finalTotal - finalMinPayment * paidInst).toFixed(2)));

    const freqLabel =
      debtFrequency === 'monthly'
        ? 'Cada Mes'
        : debtFrequency === 'biweekly'
        ? 'Cada 2 Semanas'
        : 'Semanal';
    const autoDueDates = debtDueDates.trim() || `${freqLabel} (Próx: ${debtFirstDueDate})`;

    if (editingDebt) {
      await updateInstallmentDebt(editingDebt.id, {
        title: debtTitle.trim(),
        platform: debtPlatform,
        totalAmount: finalTotal,
        remainingBalance: rem,
        minimumPayment: finalMinPayment,
        interestRate: apr,
        dueDates: autoDueDates,
        installmentsTotal: totInst,
        installmentsPaid: paidInst,
        color: debtColor,
        icon: debtIcon,
        frequency: debtFrequency,
        firstDueDate: debtFirstDueDate,
        reminderDaysBefore: debtReminderDays,
        accountId: debtAccountId || undefined,
      });
    } else {
      await addInstallmentDebt({
        title: debtTitle.trim(),
        platform: debtPlatform,
        totalAmount: finalTotal,
        remainingBalance: rem,
        minimumPayment: finalMinPayment,
        interestRate: apr,
        dueDates: autoDueDates,
        installmentsTotal: totInst,
        installmentsPaid: paidInst,
        color: debtColor,
        icon: debtIcon,
        frequency: debtFrequency,
        firstDueDate: debtFirstDueDate,
        reminderDaysBefore: debtReminderDays,
        accountId: debtAccountId || undefined,
      });
    }

    setEditingDebt(null);
    setShowAddDebtModal(false);
    hapticSuccess();
  };

  const handleSaveLoan = async () => {
    if (!editingLoan && loanFormMode === 'between') {
      const srcCur = accountMap.get(loanSourceAccountId)?.currency || cur;
      const parsedBetween = parseMoneyInput(loanAmount, srcCur);
      if (!loanSourceAccountId || !loanAccountId) {
        Alert.alert('Faltan cuentas', 'Elige la cuenta de origen y la cuenta de destino.');
        return;
      }
      if (loanSourceAccountId === loanAccountId) {
        Alert.alert('Cuentas iguales', 'Elige cuentas diferentes para origen y destino.');
        return;
      }
      if (!parsedBetween || parsedBetween <= 0) {
        Alert.alert('Monto inválido', 'Ingresa un monto mayor a 0.');
        return;
      }
      await createInterAccountLoan({
        sourceAccountId: loanSourceAccountId,
        destAccountId: loanAccountId,
        amount: parsedBetween,
        date: loanBetweenDate || localDateKey(),
        dueDate: loanDueDate.trim() || undefined,
        note: loanNotes.trim() || undefined,
      });
      setEditingLoan(null);
      setShowLoanModal(false);
      return;
    }

    const loanCur = accountMap.get(loanAccountId)?.currency || cur;
    const parsed = parseMoneyInput(loanAmount, loanCur);
    const parsedFee = parseMoneyInput(loanFee, loanCur);
    if (!personName.trim() || !parsed || parsed <= 0) return;

    if (editingLoan) {
      await updateLoanRecord(editingLoan.id, {
        personName: personName.trim(),
        direction: loanDirection,
        totalAmount: parsed,
        paidAmount: editingLoan.paidAmount,
        fee: parsedFee,
        category: loanCategory.trim() || undefined,
        notes: loanNotes.trim() || undefined,
        date: editingLoan.date,
        dueDate: loanDueDate.trim() || undefined,
        accountId: loanAccountId || undefined,
        isSettled: editingLoan.paidAmount >= parsed,
      });
    } else {
      await addLoanRecord({
        personName: personName.trim(),
        direction: loanDirection,
        totalAmount: parsed,
        fee: parsedFee,
        category: loanCategory.trim() || undefined,
        notes: loanNotes.trim() || undefined,
        date: localDateKey(),
        dueDate: loanDueDate.trim() || undefined,
        accountId: loanAccountId || undefined,
      });
    }
    setEditingLoan(null);
    setShowLoanModal(false);
    hapticSuccess();
  };

  const handleSaveGoal = async () => {
    const target = parseMoneyInput(goalTarget, cur);
    const saved = parseMoneyInput(goalSaved, cur);
    if (!goalTitle.trim() || !target || target <= 0) return;

    const payload = {
      title: goalTitle.trim(),
      targetAmount: target,
      savedAmount: saved,
      color: goalColor,
      icon: goalIcon,
      targetDate: goalTargetDate.trim() || undefined,
    };

    if (editingGoal) {
      await updateSavingsGoal(editingGoal.id, payload);
    } else {
      await addSavingsGoal(payload);
    }
    setEditingGoal(null);
    setGoalTitle('');
    setGoalTarget('');
    setGoalSaved('');
    setGoalTargetDate('');
    setShowGoalModal(false);
    hapticSuccess();
  };

  const frequencyLabel: Record<RecurrenceFrequency, string> = {
    weekly: 'Semanal',
    biweekly: 'Quincenal',
    monthly: 'Mensual',
    yearly: 'Anual',
  };

  const sharedSubscriptions = useMemo(
    () => currencyRecurringItems.filter((r) => r.isShared && r.type === 'expense'),
    [currencyRecurringItems]
  );

  const sharedStats = useMemo(() => {
    let totalBilled = 0;
    let myTotalRealCost = 0;
    let pendingReimbursement = 0;

    for (const sub of sharedSubscriptions) {
      const count = Math.max(2, sub.sharedPeopleCount || 2);
      const myPart =
        sub.myShareAmount !== undefined && sub.myShareAmount > 0
          ? sub.myShareAmount
          : sub.amount / count;
      const othersPart = Math.max(0, sub.amount - myPart);

      totalBilled += sub.amount;
      myTotalRealCost += myPart;
      if (!sub.reimbursedThisCycle) pendingReimbursement += othersPart;
    }
    return { totalBilled, myTotalRealCost, pendingReimbursement };
  }, [sharedSubscriptions]);

  const sortedDebts = useMemo(() => {
    const active = currencyDebts.filter((d) => d.remainingBalance > 0);
    const settled = currencyDebts.filter((d) => d.remainingBalance <= 0);

    active.sort((a, b) => {
      if (payoffStrategy === 'snowball') {
        if (a.remainingBalance !== b.remainingBalance) return a.remainingBalance - b.remainingBalance;
        return b.interestRate - a.interestRate;
      }
      if (b.interestRate !== a.interestRate) return b.interestRate - a.interestRate;
      return b.remainingBalance - a.remainingBalance;
    });

    return [...active, ...settled];
  }, [currencyDebts, payoffStrategy]);

  const firstToPayDebtId = useMemo(
    () => sortedDebts.find((d) => d.remainingBalance > 0)?.id ?? null,
    [sortedDebts]
  );

  const installmentsViewData = useMemo(
    () =>
      buildInstallmentsView({
        debts: currencyDebts,
        paymentLog: installmentPaymentLog,
        transactions,
        platformFilter: installmentsView.platformFilter,
        sortBy: installmentsView.sortBy,
        todayStr: localDateKey(),
      }),
    [currencyDebts, installmentPaymentLog, transactions, installmentsView]
  );

  const totalDebtRemaining = installmentsViewData.filteredRemainingTotal;

  const totalMinimumMonthly = useMemo(
    () =>
      installmentsViewData.filteredDebts
        .filter((d) => d.remainingBalance > 0)
        .reduce((s, d) => s + d.minimumPayment, 0),
    [installmentsViewData.filteredDebts]
  );

  const estimatedMonthsToPayoffAll = useMemo(() => {
    const extra = parseMoneyInput(extraMonthlySnowball, cur);
    const monthlyPower = totalMinimumMonthly + extra;
    if (totalDebtRemaining <= 0 || monthlyPower <= 0) return 0;
    return Math.ceil(totalDebtRemaining / monthlyPower);
  }, [totalDebtRemaining, totalMinimumMonthly, extraMonthlySnowball]);

  const owedToMeList = useMemo(
    () => currencyLoans.filter((l) => l.direction === 'lent' && !l.isSettled),
    [currencyLoans]
  );
  const iOweList = useMemo(
    () => currencyLoans.filter((l) => l.direction === 'borrowed' && !l.isSettled),
    [currencyLoans]
  );

  const totalOwedToMe = owedToMeList.reduce((sum, l) => sum + (l.totalAmount - l.paidAmount), 0);
  const totalIOwe = iOweList.reduce((sum, l) => sum + (l.totalAmount - l.paidAmount), 0);

  const pendingLoans = useMemo(
    () => currencyLoans.filter((l) => !l.isSettled),
    [currencyLoans]
  );
  const settledLoans = useMemo(
    () => currencyLoans.filter((l) => l.isSettled),
    [currencyLoans]
  );
  const settledLentLoans = useMemo(
    () => settledLoans.filter((l) => l.direction === 'lent'),
    [settledLoans]
  );
  const settledBorrowedLoans = useMemo(
    () => settledLoans.filter((l) => l.direction === 'borrowed'),
    [settledLoans]
  );
  const settledLoansTotal = useMemo(
    () => settledLoans.reduce((sum, l) => sum + l.totalAmount, 0),
    [settledLoans]
  );
  const settledSummaryActionLabel = useMemo(() => {
    if (settledLoans.length === 0) return 'cobrado';
    if (settledLoans.every((l) => l.direction === 'lent')) return 'cobrado';
    if (settledLoans.every((l) => l.direction === 'borrowed')) return 'pagado';
    return 'completado';
  }, [settledLoans]);

  const completedDebtsTotal = useMemo(
    () => installmentsViewData.completed.reduce((sum, d) => sum + d.totalAmount, 0),
    [installmentsViewData.completed]
  );

  useEffect(() => {
    if (showSettledLoansSheet && settledLoans.length === 0) {
      setShowSettledLoansSheet(false);
    }
  }, [showSettledLoansSheet, settledLoans.length]);

  useEffect(() => {
    if (showCompletedDebtsSheet && installmentsViewData.completed.length === 0) {
      setShowCompletedDebtsSheet(false);
    }
  }, [showCompletedDebtsSheet, installmentsViewData.completed.length]);

  const handleHeaderAdd = () => {
    if (subTab === 'recurring') openAddRecurringModal();
    else if (subTab === 'debts') openNewDebtModal();
    else if (subTab === 'loans') openNewLoanModal();
    else openNewGoalModal();
  };

  return (
    <>
      <Screen scrollRef={scrollRef}>
        <ScreenHeader
          title="Control"
          right={
            <>
              {subTab === 'debts' ? (
                <IconButton
                  icon={ArrowUpDown}
                  label="Ordenar cuotas"
                  onPress={() => setShowDebtSortModal(true)}
                />
              ) : null}
              <IconButton icon={Plus} label="Agregar" variant="primary" onPress={handleHeaderAdd} />
            </>
          }
        />

        <Segmented
          options={[
            { key: 'recurring', label: 'Recurrentes' },
            { key: 'debts', label: 'Cuotas' },
            { key: 'loans', label: 'Préstamos' },
            { key: 'goals', label: 'Metas' },
          ]}
          value={subTab}
          onChange={setSubTab}
        />

        {/* PESTAÑA 1: RECURRENTES */}
        {subTab === 'recurring' ? (
          <>
            <Text style={[T.caption, { color: c.textSecondary }]}>
              Recordatorios con confirmación manual: nunca se aplican solos.
            </Text>

            {sharedSubscriptions.length > 0 ? (
              <StatRow>
                <StatTile
                  label="Facturado"
                  value={mask(formatMoneyWhole(sharedStats.totalBilled, cur))}
                />
                <StatTile
                  label="Tu parte"
                  value={mask(formatMoneyWhole(sharedStats.myTotalRealCost, cur))}
                />
                <StatTile
                  label="Por cobrar"
                  value={mask(formatMoneyWhole(sharedStats.pendingReimbursement, cur))}
                  valueColor={c.primary}
                />
              </StatRow>
            ) : null}

            <Section
              header={
                <SectionHeader
                  title="Programados"
                  count={currencyRecurringItems.length}
                  countTone="warning"
                />
              }
            >
              {currencyRecurringItems.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="Sin movimientos recurrentes"
                  text="Agrega pagos como renta, streaming o tu nómina."
                  actionLabel="Agregar recurrente"
                  onAction={openAddRecurringModal}
                />
              ) : (
                currencyRecurringItems.map((item) => {
                  const acc = accountMap.get(item.accountId);
                  const cat = categoryMap.get(item.categoryId);
                  const isShared = Boolean(item.isShared && item.type === 'expense');
                  const peopleCount = Math.max(2, item.sharedPeopleCount || 2);
                  const myShare =
                    item.myShareAmount && item.myShareAmount > 0
                      ? item.myShareAmount
                      : item.amount / peopleCount;
                  const othersOweMe = Math.max(0, item.amount - myShare);

                  return (
                    <Card key={item.id} style={{ gap: 12 }}>
                      <ListRow
                        minHeight={48}
                        left={
                          <SmartIcon
                            iconName={cat?.icon}
                            color={cat?.color || c.primary}
                            titleForAutoBrand={item.title}
                          />
                        }
                        title={item.title}
                        subtitle={`${frequencyLabel[item.frequency]} · ${acc?.name || 'Cuenta'} · ${item.nextDueDate}`}
                        right={
                          <Amount
                            formatted={mask(formatMoney(item.amount, cur))}
                            kind={item.type === 'income' ? 'income' : 'expense'}
                          />
                        }
                      />

                      {isShared ? (
                        <Stack gap={6}>
                          <MetaRow
                            left={`Compartida con ${peopleCount} · tu parte ${mask(formatMoney(myShare, cur))}`}
                            right={
                              item.reimbursedThisCycle ? (
                                <Strong color={c.primary}>Cobrado</Strong>
                              ) : (
                                <>
                                  Te deben{' '}
                                  <Strong num color={c.primary}>
                                    {mask(formatMoney(othersOweMe, cur))}
                                  </Strong>
                                </>
                              )
                            }
                          />
                          <LinkText
                            label={item.reimbursedThisCycle ? 'Cobrado ✓' : 'Cobrar'}
                            onPress={() => openCollectSheet(item)}
                          />
                        </Stack>
                      ) : null}

                      <Row gap={S.tileGap}>
                        <Button
                          label="Confirmar"
                          icon={Check}
                          flex
                          onPress={() => {
                            setConfirmingItemId(item.id);
                            setCustomConfirmAmount(item.amount.toString());
                          }}
                        />
                        <Button
                          label="Posponer"
                          icon={Clock}
                          variant="secondary"
                          flex
                          onPress={() => postponeRecurringItem(item.id, 3)}
                        />
                        <IconButton
                          icon={Ellipsis}
                          label="Más opciones"
                          variant="alt"
                          onPress={() => setMoreRecurring(item)}
                        />
                      </Row>
                    </Card>
                  );
                })
              )}
            </Section>
          </>
        ) : null}

        {/* PESTAÑA 2: CUOTAS */}
        {subTab === 'debts' ? (
          sortedDebts.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="Aún no tienes cuotas"
              text="Agrega tus compras de Affirm, Klarna o Afterpay para ver cuándo terminas de pagar."
              actionLabel="Agregar cuota"
              onAction={openNewDebtModal}
            />
          ) : (
            <>
              <Card padding={18} radius={R.panel} style={{ gap: 14 }}>
                <Text style={[T.label, { color: c.textSecondary }]}>Deuda total en cuotas</Text>
                <Row gap={8}>
                  <Text style={[T.amountXL, { color: c.text }]}>
                    {mask(formatMoneyWhole(totalDebtRemaining, cur))}
                  </Text>
                  <Text style={[T.label, { color: c.textSecondary }]}>
                    en {pluralCount(installmentsViewData.filteredActiveCount, 'plan', 'planes')}
                  </Text>
                </Row>
                <Text style={[T.captionStrong, { color: c.textSecondary }]}>Estrategia de pago</Text>
                <Row gap={8}>
                  <ChoiceCard
                    title="Bola de nieve"
                    subtitle="Menor saldo primero"
                    selected={payoffStrategy === 'snowball'}
                    onPress={() => setPayoffStrategy('snowball')}
                  />
                  <ChoiceCard
                    title="Avalancha"
                    subtitle="Mayor APR primero"
                    selected={payoffStrategy === 'avalanche'}
                    onPress={() => setPayoffStrategy('avalanche')}
                  />
                </Row>
                <ListGroup>
                  <FormRow label="Extra/mes">
                    <FormInput
                      placeholder="Opcional"
                      keyboardType="decimal-pad"
                      value={extraMonthlySnowball}
                      onChangeText={setExtraMonthlySnowball}
                    />
                  </FormRow>
                </ListGroup>
                {estimatedMonthsToPayoffAll > 0 ? (
                  <MetaRow
                    left={`Pago mínimo: ${mask(formatMoneyWhole(totalMinimumMonthly, cur))}/mes`}
                    right={`Libre de cuotas en ~${estimatedMonthsToPayoffAll} meses`}
                  />
                ) : null}
              </Card>

              <ChipRow>
                <Chip
                  label="Todas"
                  active={
                    installmentsView.platformFilter === 'ALL' ||
                    !installmentsViewData.platformChips.some(
                      (p) => p.platform === installmentsView.platformFilter
                    )
                  }
                  onPress={() =>
                    updateInstallmentsView({
                      ...installmentsView,
                      platformFilter: 'ALL',
                    })
                  }
                />
                {installmentsViewData.platformChips.map((chip) => (
                  <Chip
                    key={chip.platform}
                    label={`${chip.platform} · ${chip.count}`}
                    active={installmentsView.platformFilter === chip.platform}
                    onPress={() =>
                      updateInstallmentsView({
                        ...installmentsView,
                        platformFilter: chip.platform,
                      })
                    }
                  />
                ))}
              </ChipRow>

              {installmentsViewData.allThisMonthPaid ? (
                <Stack gap={S.headerGap}>
                  <BannerBox tone="primary" icon={Check} title="✓ Ya pagaste todo lo de este mes" />
                  {installmentsViewData.paidThisMonth.count > 0 ? (
                    <Text style={[T.caption, { color: c.textMuted }]}>
                      {`Pagadas este mes: ${installmentsViewData.paidThisMonth.count} · ${mask(
                        formatMoney(installmentsViewData.paidThisMonth.totalAmount, cur)
                      )}`}
                    </Text>
                  ) : null}
                </Stack>
              ) : null}

              {installmentsViewData.thisMonth.items.length > 0 ? (
                <Section
                  header={
                    <SectionHeader
                      title={`Este mes (${installmentsViewData.thisMonthLabel}) · ${mask(
                        formatMoney(installmentsViewData.thisMonth.totalDue, cur)
                      )} por pagar`}
                    />
                  }
                >
                  <Text style={[T.caption, { color: c.textMuted }]}>
                    {`Pagadas este mes: ${installmentsViewData.paidThisMonth.count} · ${mask(
                      formatMoney(installmentsViewData.paidThisMonth.totalAmount, cur)
                    )}`}
                  </Text>
                  {installmentsViewData.thisMonth.items.map((item) => {
                    const { debt, nextDueDate: nextDue, isOverdue, monthNote } = item;
                    const freqText =
                      debt.frequency === 'biweekly'
                        ? 'quincenal'
                        : debt.frequency === 'weekly'
                        ? 'semanal'
                        : 'mensual';
                    return (
                      <InstallmentCard
                        key={debt.id}
                        tile={
                          <IconTile
                            letter={debt.platform.charAt(0).toUpperCase()}
                            color={debt.color}
                          />
                        }
                        title={debt.title}
                        subtitle={`${debt.platform} · ${freqText} · ${debt.interestRate}% APR`}
                        total={debt.installmentsTotal}
                        paid={debt.installmentsPaid}
                        remaining={mask(formatMoneyWhole(debt.remainingBalance, cur))}
                        nextDate={nextDue ? formatDayShort(nextDue) : debt.dueDates}
                        nextAmount={mask(formatMoneyWhole(debt.minimumPayment, cur))}
                        first={debt.id === firstToPayDebtId}
                        overdue={isOverdue}
                        note={monthNote}
                        onPress={() => setSelectedDebtMenu(debt)}
                      />
                    );
                  })}
                </Section>
              ) : null}

              {installmentsViewData.nextMonth.items.length > 0 ? (
                <Section
                  header={
                    <SectionHeader
                      title={`Próximo mes (${installmentsViewData.nextMonthLabel}) · ${mask(
                        formatMoney(installmentsViewData.nextMonth.totalDue, cur)
                      )} por pagar`}
                    />
                  }
                >
                  {installmentsViewData.nextMonth.items.map((item) => {
                    const { debt, nextDueDate: nextDue } = item;
                    const freqText =
                      debt.frequency === 'biweekly'
                        ? 'quincenal'
                        : debt.frequency === 'weekly'
                        ? 'semanal'
                        : 'mensual';
                    return (
                      <InstallmentCard
                        key={debt.id}
                        tile={
                          <IconTile
                            letter={debt.platform.charAt(0).toUpperCase()}
                            color={debt.color}
                          />
                        }
                        title={debt.title}
                        subtitle={`${debt.platform} · ${freqText} · ${debt.interestRate}% APR`}
                        total={debt.installmentsTotal}
                        paid={debt.installmentsPaid}
                        remaining={mask(formatMoneyWhole(debt.remainingBalance, cur))}
                        nextDate={nextDue ? formatDayShort(nextDue) : debt.dueDates}
                        nextAmount={mask(formatMoneyWhole(debt.minimumPayment, cur))}
                        first={debt.id === firstToPayDebtId}
                        onPress={() => setSelectedDebtMenu(debt)}
                      />
                    );
                  })}
                </Section>
              ) : null}

              {installmentsViewData.later.items.length > 0 ? (
                <Stack gap={S.headerGap}>
                  <OptionRow
                    title={`Más adelante · ${pluralCount(
                      installmentsViewData.later.items.length,
                      'plan',
                      'planes'
                    )}`}
                    subtitle={`${mask(formatMoney(installmentsViewData.later.totalDue, cur))} por pagar`}
                    right={
                      showLaterDebts ? (
                        <ChevronDown size={18} color={c.textSecondary} />
                      ) : (
                        <ChevronRight size={18} color={c.textSecondary} />
                      )
                    }
                    onPress={() => setShowLaterDebts((v) => !v)}
                  />
                  {showLaterDebts
                    ? installmentsViewData.later.items.map((item) => {
                        const { debt, nextDueDate: nextDue } = item;
                        const freqText =
                          debt.frequency === 'biweekly'
                            ? 'quincenal'
                            : debt.frequency === 'weekly'
                            ? 'semanal'
                            : 'mensual';
                        return (
                          <InstallmentCard
                            key={debt.id}
                            tile={
                              <IconTile
                                letter={debt.platform.charAt(0).toUpperCase()}
                                color={debt.color}
                              />
                            }
                            title={debt.title}
                            subtitle={`${debt.platform} · ${freqText} · ${debt.interestRate}% APR`}
                            total={debt.installmentsTotal}
                            paid={debt.installmentsPaid}
                            remaining={mask(formatMoneyWhole(debt.remainingBalance, cur))}
                            nextDate={nextDue ? formatDayShort(nextDue) : debt.dueDates}
                            nextAmount={mask(formatMoneyWhole(debt.minimumPayment, cur))}
                            first={debt.id === firstToPayDebtId}
                            onPress={() => setSelectedDebtMenu(debt)}
                          />
                        );
                      })
                    : null}
                </Stack>
              ) : null}

              {installmentsViewData.completed.length > 0 ? (
                <ListGroup>
                  <SettingRow
                    icon={Check}
                    tone="primary"
                    title="Cuotas terminadas"
                    subtitle={`${pluralCount(
                      installmentsViewData.completed.length,
                      'plan',
                      'planes'
                    )} · ${mask(formatMoney(completedDebtsTotal, cur))} pagado`}
                    chevron
                    onPress={() => setShowCompletedDebtsSheet(true)}
                  />
                </ListGroup>
              ) : null}
            </>
          )
        ) : null}

        {/* PESTAÑA 3: PRÉSTAMOS */}
        {subTab === 'loans' ? (
          <>
            <StatRow>
              <StatTile
                large
                label="Me deben"
                value={mask(formatMoneyWhole(totalOwedToMe, cur))}
                valueColor={c.primary}
                hint={pluralCount(owedToMeList.length, 'persona', 'personas', 'Nadie')}
              />
              <StatTile
                large
                label="Yo debo"
                value={mask(formatMoneyWhole(totalIOwe, cur))}
                valueColor={c.danger}
                hint={pluralCount(iOweList.length, 'persona', 'personas', 'Nadie')}
              />
            </StatRow>

            <Section
              header={
                <SectionHeader
                  title="Registros"
                  count={pendingLoans.length}
                  countTone="warning"
                />
              }
            >
              {pendingLoans.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={settledLoans.length > 0 ? 'Sin préstamos pendientes' : 'Sin préstamos registrados'}
                  text="Registra dinero que prestaste o que te prestaron."
                  actionLabel="Agregar préstamo"
                  onAction={openNewLoanModal}
                />
              ) : (
                pendingLoans.map((loan) => {
                  const pct =
                    loan.totalAmount > 0 ? Math.min(1, loan.paidAmount / loan.totalAmount) : 0;
                  const remaining = Math.max(0, loan.totalAmount - loan.paidAmount);
                  const isLent = loan.direction === 'lent';
                  const isInterAccount = Boolean(loan.sourceAccountId) || loan.category === 'Entre cuentas';
                  const paymentsForLoan = loanPaymentsMap.get(loan.id) || [];
                  const canSplitNames = !loan.isSettled && !isInterAccount && splitSharedNames(loan.personName).length > 1;
                  return (
                    <Card key={loan.id} style={{ gap: 12 }}>
                      <ListRow
                        minHeight={48}
                        left={
                          isInterAccount ? (
                            <IconTile icon={ArrowLeftRight} tone="info" />
                          ) : (
                            <IconTile
                              letter={loan.personName.charAt(0).toUpperCase()}
                              tone={isLent ? 'primary' : 'danger'}
                            />
                          )
                        }
                        title={
                          isInterAccount
                            ? loan.personName
                            : loan.category
                            ? `${loan.personName} · ${loan.category}`
                            : loan.personName
                        }
                        titleAccessory={
                          isInterAccount ? <Badge label="Entre cuentas" tone="info" /> : undefined
                        }
                        subtitle={`${
                          isLent
                            ? `Debe ${mask(formatMoney(remaining, cur))}`
                            : `Le debo ${mask(formatMoney(remaining, cur))}`
                        }${loan.dueDate ? ` · vence ${formatDayShort(loan.dueDate)}` : ''}`}
                        right={
                          <Amount
                            formatted={mask(formatMoney(remaining, cur))}
                            kind={isLent ? 'income' : 'expense'}
                          />
                        }
                      />
                      <ProgressBar value={pct} color={isLent ? c.primary : c.danger} />
                      <MetaRow
                        left={`Abonado: ${mask(formatMoney(loan.paidAmount, cur))} de ${mask(formatMoney(loan.totalAmount, cur))}`}
                        right={`${Math.round(pct * 100)}%`}
                      />
                      {paymentsForLoan.length > 0 ? (
                        <Text style={[T.caption, { color: c.textMuted }]}>
                          {`Pagos: ${paymentsForLoan
                            .map((lp) => `${mask(formatMoney(lp.amount, cur))} · ${formatDayShort(lp.date)}`)
                            .join(', ')}`}
                        </Text>
                      ) : null}
                      <Row gap={S.tileGap}>
                        <Button
                          label={isLent ? 'Registrar cobro' : isInterAccount ? 'Devolver' : 'Registrar pago'}
                          flex
                          onPress={() => {
                            setPayingLoanId(loan.id);
                            setLoanPaymentInput(remaining.toFixed(2));
                            setLoanPayFee('');
                            setLoanPayAccountId(loan.accountId || sortedAccounts[0]?.id || '');
                            setLoanPayDate(localDateKey());
                          }}
                        />
                        <IconButton
                          icon={Ellipsis}
                          label="Más opciones"
                          variant="alt"
                          onPress={() => setSelectedLoanMenu(loan)}
                        />
                      </Row>
                      {canSplitNames ? (
                        <Button
                          label="Dividir por persona"
                          variant="secondary"
                          onPress={() => splitLoanByPerson(loan.id)}
                        />
                      ) : null}
                    </Card>
                  );
                })
              )}
            </Section>

            {settledLoans.length > 0 ? (
              <ListGroup>
                <SettingRow
                  icon={Check}
                  tone="primary"
                  title="Ya pagados"
                  subtitle={`${pluralCount(settledLoans.length, 'préstamo', 'préstamos')} · ${mask(
                    formatMoney(settledLoansTotal, cur)
                  )} ${settledSummaryActionLabel}`}
                  chevron
                  onPress={() => {
                    setSettledLoansTab(
                      settledLentLoans.length > 0 || settledBorrowedLoans.length === 0
                        ? 'lent'
                        : 'borrowed'
                    );
                    setExpandedSettledLoanMenuId(null);
                    setShowSettledLoansSheet(true);
                  }}
                />
              </ListGroup>
            ) : null}
          </>
        ) : null}

        {/* PESTAÑA 4: METAS */}
        {subTab === 'goals' ? (
          <Section
            header={
              <SectionHeader
                title="Mis metas"
                count={savingsGoals.length}
                countTone="warning"
              />
            }
          >
            {savingsGoals.length === 0 ? (
              <EmptyState
                icon={Target}
                title="Aún no tienes metas"
                text="Crea metas como Fondo de emergencia, Viaje o Auto nuevo."
                actionLabel="Crear meta"
                onAction={openNewGoalModal}
              />
            ) : (
              savingsGoals.map((goal) => {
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
                    onPress={() => setSelectedGoalMenu(goal)}
                  />
                );
              })
            )}
          </Section>
        ) : null}
      </Screen>

      {/* Hoja inferior: Opciones "Más" de recurrente */}
      {moreRecurring ? (
        <BottomSheet
          visible={moreRecurring !== null}
          title={moreRecurring.title}
          onClose={() => setMoreRecurring(null)}
        >
          <OptionRow
            left={<IconTile icon={Edit3} tone="info" />}
            title="Editar movimiento recurrente"
            onPress={() => {
              const target = moreRecurring;
              setMoreRecurring(null);
              openEditRecurringModal(target);
            }}
          />
          <OptionRow
            left={<IconTile icon={Clock} tone="warning" />}
            title="Posponer +7 días"
            onPress={() => {
              postponeRecurringItem(moreRecurring.id, 7);
              setMoreRecurring(null);
            }}
          />
          {moreRecurring.type === 'expense' ? (
            <OptionRow
              left={<IconTile icon={Users} tone="violet" />}
              title="Suscripción compartida"
              subtitle="Dividir costo entre varias personas"
              onPress={() => {
                const target = moreRecurring;
                setMoreRecurring(null);
                setEditingSharedRec(target);
                setEditIsShared(Boolean(target.isShared));
                setEditSharedNames(target.sharedWithNames || '');
                setEditSharedCount(
                  target.sharedPeopleCount && target.sharedPeopleCount > 1
                    ? target.sharedPeopleCount
                    : 2
                );
                setEditMyShare(
                  target.myShareAmount && target.myShareAmount > 0
                    ? String(target.myShareAmount)
                    : (target.amount / 2).toFixed(2)
                );
              }}
            />
          ) : null}
          <OptionRow
            left={<IconTile icon={Clock} tone="neutral" />}
            title="Omitir este ciclo"
            onPress={() => {
              skipRecurringCycle(moreRecurring.id);
              setMoreRecurring(null);
            }}
          />
          <OptionRow
            left={<IconTile icon={Trash2} tone="danger" />}
            title="Eliminar recurrente"
            danger
            onPress={async () => {
              const recId = moreRecurring.id;
              setMoreRecurring(null);
              const undoFn = await deleteRecurringItem(recId);
              if (undoFn) showUndo('Recurrente eliminado', undoFn);
            }}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Acciones rápidas de Cuota */}
      {selectedDebtMenu ? (
        <BottomSheet
          visible={selectedDebtMenu !== null}
          title={selectedDebtMenu.title}
          onClose={() => setSelectedDebtMenu(null)}
        >
          {selectedDebtMenu.remainingBalance > 0 ? (
            <OptionRow
              left={<IconTile icon={Check} tone="primary" />}
              title={`Abonar cuota (${mask(formatMoney(selectedDebtMenu.minimumPayment, cur))})`}
              onPress={() => {
                const d = selectedDebtMenu;
                setSelectedDebtMenu(null);
                setPayingDebtId(d.id);
                setDebtPaymentInput(d.minimumPayment.toFixed(2));
                setDebtPayFromAccId(d.accountId || sortedAccounts[0]?.id || accounts[0]?.id || '');
                setDebtPayDate(localDateKey());
              }}
            />
          ) : null}
          <OptionRow
            left={<IconTile icon={Edit3} tone="info" />}
            title="Editar plan de cuotas"
            onPress={() => {
              const d = selectedDebtMenu;
              setSelectedDebtMenu(null);
              openEditDebtModal(d);
            }}
          />
          <OptionRow
            left={<IconTile icon={Trash2} tone="danger" />}
            title="Eliminar plan"
            danger
            onPress={async () => {
              const debtId = selectedDebtMenu.id;
              setSelectedDebtMenu(null);
              const undoFn = await deleteInstallmentDebt(debtId);
              if (undoFn) showUndo('Cuota eliminada', undoFn);
            }}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Confirmar recurrente */}
      {confirmingItemId ? (
        <BottomSheet
          visible={Boolean(confirmingItemId)}
          title="Confirmar movimiento"
          onClose={() => setConfirmingItemId(null)}
          footer={
            <Button
              label="Confirmar ahora"
              onPress={async () => {
                const parsed = parseMoneyInput(customConfirmAmount, cur);
                await confirmRecurringItem(
                  confirmingItemId,
                  !isNaN(parsed) && parsed > 0 ? parsed : undefined
                );
                setConfirmingItemId(null);
              }}
            />
          }
        >
          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                keyboardType="decimal-pad"
                value={customConfirmAmount}
                onChangeText={setCustomConfirmAmount}
              />
            </FormRow>
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Suscripción compartida */}
      {editingSharedRec ? (
        <BottomSheet
          visible={Boolean(editingSharedRec)}
          title={`Compartida: ${editingSharedRec.title}`}
          onClose={() => setEditingSharedRec(null)}
          footer={
            <Button
              label="Guardar cambios"
              onPress={async () => {
                const parsedMy = editMyShare.trim() ? parseMoneyInput(editMyShare, cur) : NaN;
                await updateRecurringSharing(editingSharedRec.id, {
                  isShared: editIsShared,
                  sharedWithNames: editSharedNames,
                  sharedPeopleCount: editSharedCount,
                  myShareAmount:
                    !isNaN(parsedMy) && parsedMy >= 0
                      ? parsedMy
                      : editingSharedRec.amount / editSharedCount,
                });
                setEditingSharedRec(null);
              }}
            />
          }
        >
          <ListGroup>
            <SettingRow
              title="Activar división compartida"
              right={
                <Toggle
                  value={editIsShared}
                  onChange={setEditIsShared}
                  label="División compartida"
                />
              }
            />
            {editIsShared ? (
              <>
                <FormRow label="Personas">
                  <FormInput
                    placeholder="Ej. Mamá, Juan"
                    value={editSharedNames}
                    onChangeText={setEditSharedNames}
                  />
                </FormRow>
                <FormRow label="Tu parte">
                  <FormInput
                    keyboardType="decimal-pad"
                    value={editMyShare}
                    onChangeText={setEditMyShare}
                  />
                </FormRow>
              </>
            ) : null}
          </ListGroup>
          {editIsShared ? (
            <ChipRow>
              {[2, 3, 4, 5].map((cnt) => (
                <Chip
                  key={cnt}
                  label={`${cnt} personas`}
                  active={editSharedCount === cnt}
                  onPress={() => {
                    setEditSharedCount(cnt);
                    setEditMyShare((editingSharedRec.amount / cnt).toFixed(2));
                  }}
                />
              ))}
            </ChipRow>
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Agregar / Editar Recurrente */}
      {showAddRecModal ? (
        <BottomSheet
          visible={showAddRecModal}
          title={editingRecurring ? 'Editar recurrente' : 'Nuevo recurrente'}
          onClose={() => {
            setShowAddRecModal(false);
            setEditingRecurring(null);
          }}
          footer={<Button label="Guardar" onPress={handleSaveRecurring} />}
        >
          <Segmented
            options={[
              { key: 'expense', label: 'Gasto' },
              { key: 'income', label: 'Ingreso' },
            ]}
            value={type}
            onChange={(t) => {
              setType(t);
              const first = categories.find((cat) => cat.type === t);
              if (first) setSelectedCategoryId(first.id);
            }}
            activeTone={type === 'expense' ? 'danger' : 'primary'}
          />

          <ChipRow>
            {BRAND_PRESETS.slice(0, 8).map((brand) => (
              <Chip
                key={brand.id}
                label={brand.label}
                active={title === brand.label}
                onPress={() => {
                  setTitle(brand.label);
                  setType('expense');
                }}
              />
            ))}
          </ChipRow>

          <ListGroup>
            <FormRow label="Nombre">
              <FormInput placeholder="Ej. Netflix, Renta..." value={title} onChangeText={setTitle} />
            </FormRow>
            <FormRow label="Monto">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
              />
            </FormRow>
          </ListGroup>

          <FormLabel>Frecuencia</FormLabel>
          <ChipRow>
            {(['weekly', 'biweekly', 'monthly', 'yearly'] as RecurrenceFrequency[]).map((f) => (
              <Chip
                key={f}
                label={frequencyLabel[f]}
                active={frequency === f}
                onPress={() => setFrequency(f)}
              />
            ))}
          </ChipRow>

          <ListGroup>
            <FormRow label="Fecha">
              <DateField bare value={nextDueDate} onChange={setNextDueDate} title="Próximo vencimiento" />
            </FormRow>
            <FormRow label="Cuenta">
              <AccountSelectorField
                bare
                accounts={sortedAccounts}
                selectedId={selectedAccountId}
                onSelect={setSelectedAccountId}
                currency={cur}
                isOtherPersonAccount={isOtherPersonAccount}
              />
            </FormRow>
          </ListGroup>

          <FormLabel>Recordatorio antes del vencimiento</FormLabel>
          <ChipRow>
            {[0, 1, 2, 3, 7].map((d) => (
              <Chip
                key={d}
                label={d === 0 ? 'El mismo día' : `${d} d`}
                active={reminderDaysBefore === d}
                onPress={() => setReminderDaysBefore(d)}
              />
            ))}
          </ChipRow>

          <CategorySelectorField
            label="Categoría"
            categories={categories.filter((cat) => cat.type === type)}
            selectedId={selectedCategoryId}
            onSelect={setSelectedCategoryId}
          />

          {type === 'expense' ? (
            <ListGroup>
              <SettingRow
                title="Suscripción compartida"
                right={
                  <Toggle
                    value={isSharedSub}
                    onChange={setIsSharedSub}
                    label="Suscripción compartida"
                  />
                }
              />
              {isSharedSub ? (
                <>
                  <FormRow label="Personas">
                    <FormInput
                      placeholder="Ej. Mamá, Juan"
                      value={sharedWithNames}
                      onChangeText={setSharedWithNames}
                    />
                  </FormRow>
                  <FormRow label="Tu parte">
                    <FormInput
                      placeholder="Auto"
                      keyboardType="decimal-pad"
                      value={customMyShare}
                      onChangeText={setCustomMyShare}
                    />
                  </FormRow>
                </>
              ) : null}
            </ListGroup>
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Agregar / Editar Cuota */}
      {showAddDebtModal ? (
        <BottomSheet
          visible={showAddDebtModal}
          title={editingDebt ? 'Editar cuota' : 'Nueva cuota / plan'}
          onClose={() => {
            setShowAddDebtModal(false);
            setEditingDebt(null);
          }}
          footer={<Button label="Guardar plan" onPress={handleSaveInstallmentDebt} />}
        >
          <FormLabel>Plataforma</FormLabel>
          <ChipRow>
            {BNPL_PLATFORMS.map((p) => (
              <Chip
                key={p.name}
                label={p.name}
                active={debtPlatform === p.name}
                onPress={() => {
                  setDebtPlatform(p.name);
                  setDebtColor(p.color);
                  setDebtIcon(p.icon);
                }}
              />
            ))}
          </ChipRow>

          <ListGroup>
            <FormRow label="Compra">
              <FormInput
                placeholder="Ej. Laptop, Sofá..."
                value={debtTitle}
                onChangeText={setDebtTitle}
              />
            </FormRow>
            <FormRow label="Total">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={debtTotalAmount}
                onChangeText={setDebtTotalAmount}
              />
            </FormRow>
            <FormRow label="Cuota">
              <FormInput
                placeholder="Auto"
                keyboardType="decimal-pad"
                value={debtMinPayment}
                onChangeText={setDebtMinPayment}
              />
            </FormRow>
            <FormRow label="Nº cuotas">
              <FormInput
                placeholder="4"
                keyboardType="number-pad"
                value={debtInstTotal}
                onChangeText={setDebtInstTotal}
              />
            </FormRow>
            <FormRow label="Pagadas">
              <FormInput
                placeholder="0"
                keyboardType="number-pad"
                value={debtInstPaid}
                onChangeText={setDebtInstPaid}
              />
            </FormRow>
            <FormRow label="APR %">
              <FormInput
                placeholder="0"
                keyboardType="decimal-pad"
                value={debtInterestApr}
                onChangeText={setDebtInterestApr}
              />
            </FormRow>
          </ListGroup>

          {(() => {
            const debtCur = accountMap.get(debtAccountId)?.currency || cur;
            const pTotal = parseMoneyInput(debtTotalAmount, debtCur) || parseMoneyInput(debtRemaining, debtCur) || 0;
            const pTotInst = Math.max(1, parseInt(debtInstTotal, 10) || 4);
            const pPaid = Math.max(0, parseInt(debtInstPaid, 10) || 0);
            const pCuota =
              parseMoneyInput(debtMinPayment, debtCur) ||
              (pTotal > 0 ? Number((pTotal / pTotInst).toFixed(2)) : 0);
            const pRem = Math.max(0, pTotal - pCuota * pPaid);
            const pLeft = Math.max(0, pTotInst - pPaid);
            return (
              <Text style={[T.caption, { color: c.textSecondary }]}>
                Te faltan {mask(formatMoneyWhole(pRem, cur))} en{' '}
                {pluralCount(pLeft, 'cuota', 'cuotas')}
              </Text>
            );
          })()}

          <FormLabel>Frecuencia</FormLabel>
          <ChipRow>
            {(['monthly', 'biweekly', 'weekly'] as const).map((f) => (
              <Chip
                key={f}
                label={f === 'monthly' ? 'Mensual' : f === 'biweekly' ? 'Cada 14 días' : 'Semanal'}
                active={debtFrequency === f}
                onPress={() => setDebtFrequency(f)}
              />
            ))}
          </ChipRow>

          <FormLabel>Programación</FormLabel>
          <ListGroup>
            <FormRow label="Primer pago">
              <DateField
                bare
                value={debtFirstDueDate}
                onChange={setDebtFirstDueDate}
                title="Primera fecha de pago"
              />
            </FormRow>
            <FormRow label="Cuenta">
              <AccountSelectorField
                bare
                accounts={sortedAccounts}
                selectedId={debtAccountId}
                onSelect={setDebtAccountId}
                currency={cur}
                allowEmpty
                emptyLabel="Opcional"
                isOtherPersonAccount={isOtherPersonAccount}
              />
            </FormRow>
          </ListGroup>

          {projectedDates.length > 0 ? (
            <Text style={[T.caption, { color: c.textSecondary }]}>
              Próximas fechas: {projectedDates.slice(0, 3).map((p) => p.label).join(' · ')}
            </Text>
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Ordenar Cuotas */}
      {showDebtSortModal ? (
        <BottomSheet
          visible={showDebtSortModal}
          title="Ordenar cuotas"
          onClose={() => setShowDebtSortModal(false)}
        >
          {(
            [
              { key: 'date', title: 'Por fecha', subtitle: 'La más cercana primero' },
              { key: 'platform', title: 'Por plataforma', subtitle: 'A–Z y dentro por fecha' },
              { key: 'installment', title: 'Por monto de la cuota', subtitle: 'Mayor primero' },
              { key: 'remaining', title: 'Por saldo pendiente', subtitle: 'Mayor primero' },
            ] as { key: InstallmentSortMode; title: string; subtitle: string }[]
          ).map((opt) => (
            <OptionRow
              key={opt.key}
              title={opt.title}
              subtitle={opt.subtitle}
              selected={installmentsView.sortBy === opt.key}
              right={
                installmentsView.sortBy === opt.key ? (
                  <Check size={18} color={c.primary} />
                ) : null
              }
              onPress={async () => {
                await updateInstallmentsView({
                  ...installmentsView,
                  sortBy: opt.key,
                });
                setShowDebtSortModal(false);
              }}
            />
          ))}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Abonar Cuota */}
      {payingDebtId ? (
        <BottomSheet
          visible={Boolean(payingDebtId)}
          title="Abonar a cuota"
          onClose={() => setPayingDebtId(null)}
          footer={
            <Button
              label="Confirmar abono"
              onPress={async () => {
                const amt = parseMoneyInput(debtPaymentInput, accountMap.get(debtPayFromAccId)?.currency || cur);
                if (amt > 0) {
                  await registerInstallmentPayment(
                    payingDebtId,
                    amt,
                    debtPayFromAccId || undefined,
                    debtPayDate
                  );
                }
                setPayingDebtId(null);
              }}
            />
          }
        >
          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                keyboardType="decimal-pad"
                value={debtPaymentInput}
                onChangeText={setDebtPaymentInput}
              />
            </FormRow>
            <FormRow label="Fecha">
              <DateField
                bare
                value={debtPayDate}
                onChange={setDebtPayDate}
                title="Fecha del abono"
              />
            </FormRow>
            <FormRow label="Cuenta">
              <AccountSelectorField
                bare
                accounts={sortedAccounts}
                selectedId={debtPayFromAccId}
                onSelect={setDebtPayFromAccId}
                currency={cur}
                allowEmpty
                emptyLabel="Opcional"
                isOtherPersonAccount={isOtherPersonAccount}
              />
            </FormRow>
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Nuevo / Editar Préstamo */}
      {showLoanModal ? (
        <BottomSheet
          visible={showLoanModal}
          title={editingLoan ? 'Editar préstamo' : 'Nuevo préstamo'}
          onClose={() => {
            setShowLoanModal(false);
            setEditingLoan(null);
          }}
          footer={<Button label="Guardar préstamo" onPress={handleSaveLoan} />}
        >
          {editingLoan ? (
            <Segmented
              options={[
                { key: 'lent', label: 'Me deben' },
                { key: 'borrowed', label: 'Yo debo' },
              ]}
              value={loanDirection}
              onChange={setLoanDirection}
              activeTone={loanDirection === 'lent' ? 'primary' : 'danger'}
            />
          ) : (
            <Segmented
              options={[
                { key: 'lent', label: 'Le presté a alguien' },
                { key: 'borrowed', label: 'Me prestaron' },
                { key: 'between', label: 'Entre mis cuentas' },
              ]}
              value={loanFormMode}
              onChange={(mode) => {
                setLoanFormMode(mode);
                if (mode !== 'between') setLoanDirection(mode);
              }}
              activeTone={
                loanFormMode === 'lent' ? 'primary' : loanFormMode === 'borrowed' ? 'danger' : 'info'
              }
            />
          )}

          {!editingLoan && loanFormMode === 'between' ? (
            <>
              <ListGroup>
                <FormRow label="Saqué de">
                  <AccountSelectorField
                    bare
                    accounts={sortedAccounts}
                    selectedId={loanSourceAccountId}
                    onSelect={setLoanSourceAccountId}
                    currency={cur}
                    isOtherPersonAccount={isOtherPersonAccount}
                  />
                </FormRow>
                <FormRow label="Lo puse en">
                  <AccountSelectorField
                    bare
                    accounts={sortedAccounts.filter((a) => !isOtherPersonAccount(a))}
                    selectedId={loanAccountId}
                    onSelect={setLoanAccountId}
                    currency={cur}
                    isOtherPersonAccount={isOtherPersonAccount}
                  />
                </FormRow>
                <FormRow label="Monto">
                  <FormInput
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                    value={loanAmount}
                    onChangeText={setLoanAmount}
                  />
                </FormRow>
                <FormRow label="Fecha">
                  <DateField
                    bare
                    value={loanBetweenDate}
                    onChange={setLoanBetweenDate}
                    title="Fecha del préstamo"
                  />
                </FormRow>
                <FormRow label="Nota">
                  <FormInput
                    placeholder="Ej. Para la renta"
                    value={loanNotes}
                    onChangeText={setLoanNotes}
                  />
                </FormRow>
                <FormRow label="Devolver">
                  <DateField
                    bare
                    value={loanDueDate}
                    onChange={setLoanDueDate}
                    placeholder="Opcional"
                    title="¿Cuándo lo devuelves?"
                  />
                </FormRow>
              </ListGroup>
              {(() => {
                const srcAcc = accountMap.get(loanSourceAccountId);
                return srcAcc && isOtherPersonAccount(srcAcc) ? (
                  <BannerBox
                    tone="warning"
                    title={`Este dinero es de ${srcAcc.ownerName?.trim() || 'otra persona'}. Recuerda devolverlo.`}
                  />
                ) : null;
              })()}
            </>
          ) : (
            <ListGroup>
              <FormRow label="Persona">
                <FormInput
                  placeholder="Ej. Carlos, Mamá..."
                  value={personName}
                  onChangeText={setPersonName}
                />
              </FormRow>
              <FormRow label="Monto">
                <FormInput
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  value={loanAmount}
                  onChangeText={setLoanAmount}
                />
              </FormRow>
              <FormRow label="Comisión">
                <FormInput
                  placeholder="0.00 (Opcional)"
                  keyboardType="decimal-pad"
                  value={loanFee}
                  onChangeText={setLoanFee}
                />
              </FormRow>
              <FormRow label="Categoría">
                <FormInput
                  placeholder="Ej. Netflix, Personal..."
                  value={loanCategory}
                  onChangeText={setLoanCategory}
                />
              </FormRow>
              <FormRow label="Notas">
                <FormInput placeholder="Opcional" value={loanNotes} onChangeText={setLoanNotes} />
              </FormRow>
              <FormRow label="Promesa">
                <DateField bare value={loanDueDate} onChange={setLoanDueDate} placeholder="Opcional" title="Fecha de promesa" />
              </FormRow>
              <FormRow label="Cuenta">
                <AccountSelectorField
                  bare
                  accounts={sortedAccounts}
                  selectedId={loanAccountId}
                  onSelect={setLoanAccountId}
                  currency={cur}
                  allowEmpty
                  emptyLabel="Opcional"
                  isOtherPersonAccount={isOtherPersonAccount}
                />
              </FormRow>
            </ListGroup>
          )}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Cobrar recurrente compartido */}
      {collectRecItem && collectSheetData ? (
        <BottomSheet
          visible={Boolean(collectRecItem)}
          title="Cobrar"
          onClose={() => {
            setCollectRecItem(null);
            setCollectPartialLoanId(null);
            setCollectPartialInput('');
          }}
          footer={
            collectSheetData.unsettledLoans.length > 0 ? (
              <Button
                label="Pagaron todos"
                onPress={async () => {
                  for (const loan of collectSheetData.unsettledLoans) {
                    const rem = roundMoney2(Math.max(0, loan.totalAmount - loan.paidAmount));
                    if (rem > 0) {
                      await registerLoanPayment(
                        loan.id,
                        rem,
                        collectAccountId || undefined,
                        0,
                        collectDate
                      );
                    }
                  }
                  setCollectRecItem(null);
                }}
              />
            ) : collectSheetData.loans.length === 0 ? (
              <Button
                label={collectRecItem.reimbursedThisCycle ? 'Marcar pendiente' : 'Marcar ciclo cobrado'}
                onPress={async () => {
                  await toggleRecurringReimbursed(collectRecItem.id);
                  setCollectRecItem(null);
                }}
              />
            ) : undefined
          }
        >
          <Stack gap={S.rowGap}>
            <Card style={{ gap: 10 }}>
              <Strong>
                {collectSheetData.loans.length > 0
                  ? collectSheetData.totalPending > 0.005
                    ? `${collectRecItem.title} · Te deben ${mask(formatMoney(collectSheetData.totalPending, cur))}`
                    : `${collectRecItem.title} · Todo cobrado ✓`
                  : `${collectRecItem.title} · ${
                      collectRecItem.reimbursedThisCycle ? 'Reembolso recibido' : 'Pendiente por confirmar'
                    }`}
              </Strong>
              <ProgressBar
                value={
                  collectSheetData.loans.length > 0
                    ? collectSheetData.totalExpected > 0
                      ? collectSheetData.totalCollected / collectSheetData.totalExpected
                      : 1
                    : collectRecItem.reimbursedThisCycle
                    ? 1
                    : 0
                }
                color={c.primary}
              />
              {collectSheetData.loans.length > 0 ? (
                <MetaRow
                  left={`Cobrado: ${mask(formatMoney(collectSheetData.totalCollected, cur))}`}
                  right={`Total ajeno: ${mask(formatMoney(collectSheetData.totalExpected, cur))}`}
                />
              ) : null}
            </Card>

            <ListGroup>
              <FormRow label="Cuenta">
                <AccountSelectorField
                  bare
                  accounts={sortedAccounts}
                  selectedId={collectAccountId}
                  onSelect={setCollectAccountId}
                  currency={cur}
                  allowEmpty
                  emptyLabel="Opcional"
                  isOtherPersonAccount={isOtherPersonAccount}
                />
              </FormRow>
              <FormRow label="Fecha">
                <DateField
                  bare
                  value={collectDate}
                  onChange={setCollectDate}
                  title="Fecha de cobro"
                />
              </FormRow>
            </ListGroup>

            {collectSheetData.loans.length === 0 ? (
              <BannerBox
                tone="info"
                title="Aún sin préstamos de este ciclo"
                subtitle="Confirma este recurrente para generar un préstamo individual por cada persona."
              />
            ) : (
              collectSheetData.loans.map((loan) => {
                const remaining = roundMoney2(Math.max(0, loan.totalAmount - loan.paidAmount));
                const isSettled = loan.isSettled || remaining <= 0.005;
                const payments = loanPaymentsMap.get(loan.id) || [];
                const isEditingPartial = collectPartialLoanId === loan.id && !isSettled;
                return (
                  <Card key={loan.id} style={{ gap: 10 }}>
                    <ListRow
                      minHeight={44}
                      left={
                        <IconTile
                          letter={loan.personName.charAt(0).toUpperCase()}
                          tone="primary"
                        />
                      }
                      title={loan.personName}
                      subtitle={
                        isSettled ? 'Pagó ✓' : `Debe ${mask(formatMoney(remaining, cur))}`
                      }
                      right={
                        isSettled ? (
                          <Strong color={c.primary}>Pagó ✓</Strong>
                        ) : (
                          <Amount
                            formatted={mask(formatMoney(remaining, cur))}
                            kind="income"
                          />
                        )
                      }
                    />

                    {!isSettled ? (
                      <Row gap={S.tileGap}>
                        <Button
                          label="Pagó todo"
                          variant="primary"
                          flex
                          onPress={async () => {
                            await registerLoanPayment(
                              loan.id,
                              remaining,
                              collectAccountId || undefined,
                              0,
                              collectDate
                            );
                            if (collectPartialLoanId === loan.id) {
                              setCollectPartialLoanId(null);
                              setCollectPartialInput('');
                            }
                          }}
                        />
                        <Button
                          label="Pagó parte"
                          variant="secondary"
                          flex
                          onPress={() => {
                            if (collectPartialLoanId === loan.id) {
                              setCollectPartialLoanId(null);
                              setCollectPartialInput('');
                            } else {
                              setCollectPartialLoanId(loan.id);
                              setCollectPartialInput(remaining.toFixed(2));
                            }
                          }}
                        />
                      </Row>
                    ) : null}

                    {isEditingPartial ? (
                      <Stack gap={S.tileGap}>
                        <ListGroup>
                          <FormRow label="Monto">
                            <FormInput
                              keyboardType="decimal-pad"
                              placeholder={remaining.toFixed(2)}
                              value={collectPartialInput}
                              onChangeText={setCollectPartialInput}
                            />
                          </FormRow>
                        </ListGroup>
                        <Button
                          label="Guardar abono"
                          onPress={async () => {
                            const payCur = accountMap.get(collectAccountId)?.currency || cur;
                            const rawAmt = parseMoneyInput(collectPartialInput, payCur);
                            const capped = Math.min(remaining, Math.max(0, roundMoney2(rawAmt)));
                            if (capped > 0) {
                              await registerLoanPayment(
                                loan.id,
                                capped,
                                collectAccountId || undefined,
                                0,
                                collectDate
                              );
                            }
                            setCollectPartialLoanId(null);
                            setCollectPartialInput('');
                          }}
                        />
                      </Stack>
                    ) : null}

                    {payments.length > 0 ? (
                      <Text style={[T.caption, { color: c.textMuted }]}>
                        {payments
                          .map(
                            (lp) =>
                              `${mask(formatMoney(lp.amount, cur))} · ${formatDayShort(lp.date)}`
                          )
                          .join(', ')}
                      </Text>
                    ) : null}
                  </Card>
                );
              })
            )}
          </Stack>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Abonar / Devolver Préstamo */}
      {payingLoanId ? (() => {
        const payingLoanTarget = loans.find((l) => l.id === payingLoanId);
        const isPayingInterAccount = Boolean(
          payingLoanTarget &&
            (payingLoanTarget.sourceAccountId || payingLoanTarget.category === 'Entre cuentas')
        );
        const fromAccountsList = isPayingInterAccount
          ? sortedAccounts.filter((a) => a.id !== payingLoanTarget?.sourceAccountId)
          : sortedAccounts;
        return (
        <BottomSheet
          visible={Boolean(payingLoanId)}
          title={isPayingInterAccount ? 'Devolver préstamo' : 'Registrar abono o cobro'}
          onClose={() => {
            setPayingLoanId(null);
            setLoanPayAccountId('');
            setLoanPayFee('');
            setLoanPayDate(localDateKey());
          }}
          footer={
            <Button
              label={isPayingInterAccount ? 'Confirmar devolución' : 'Guardar abono'}
              onPress={async () => {
                const payCur = accountMap.get(loanPayAccountId)?.currency || cur;
                const amt = parseMoneyInput(loanPaymentInput, payCur);
                const feeAmt = isPayingInterAccount ? 0 : parseMoneyInput(loanPayFee, payCur);
                if (amt > 0) {
                  await registerLoanPayment(
                    payingLoanId,
                    amt,
                    loanPayAccountId || undefined,
                    feeAmt,
                    loanPayDate
                  );
                }
                setPayingLoanId(null);
                setLoanPayAccountId('');
                setLoanPayFee('');
                setLoanPayDate(localDateKey());
              }}
            />
          }
        >
          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                keyboardType="decimal-pad"
                value={loanPaymentInput}
                onChangeText={setLoanPaymentInput}
              />
            </FormRow>
            <FormRow label="Fecha">
              <DateField
                bare
                value={loanPayDate}
                onChange={setLoanPayDate}
                title="Fecha del pago"
              />
            </FormRow>
            {!isPayingInterAccount ? (
              <FormRow label="Comisión">
                <FormInput
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  value={loanPayFee}
                  onChangeText={setLoanPayFee}
                />
              </FormRow>
            ) : null}
            <FormRow label={isPayingInterAccount ? 'Desde' : 'Cuenta'}>
              <AccountSelectorField
                bare
                accounts={fromAccountsList}
                selectedId={loanPayAccountId}
                onSelect={setLoanPayAccountId}
                currency={cur}
                allowEmpty={!isPayingInterAccount}
                emptyLabel="Opcional"
                isOtherPersonAccount={isOtherPersonAccount}
              />
            </FormRow>
          </ListGroup>
        </BottomSheet>
        );
      })() : null}

      {/* Hoja inferior: Nueva / Editar Meta */}
      {showGoalModal ? (
        <BottomSheet
          visible={showGoalModal}
          title={editingGoal ? 'Editar meta de ahorro' : 'Nueva meta de ahorro'}
          onClose={() => {
            setEditingGoal(null);
            setShowGoalModal(false);
          }}
          footer={<Button label={editingGoal ? 'Guardar cambios' : 'Crear meta'} onPress={handleSaveGoal} />}
        >
          <ListGroup>
            <FormRow label="Nombre">
              <FormInput
                placeholder="Ej. Fondo de emergencia"
                value={goalTitle}
                onChangeText={setGoalTitle}
              />
            </FormRow>
            <FormRow label="Objetivo">
              <FormInput
                placeholder="Ej. 5000"
                keyboardType="decimal-pad"
                value={goalTarget}
                onChangeText={setGoalTarget}
              />
            </FormRow>
            <FormRow label="Ya tengo">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={goalSaved}
                onChangeText={setGoalSaved}
              />
            </FormRow>
            <FormRow label="Fecha">
              <DateField
                bare
                value={goalTargetDate}
                onChange={setGoalTargetDate}
                placeholder="Opcional"
                title="Fecha objetivo de la meta"
              />
            </FormRow>
          </ListGroup>
          <FormLabel>Color</FormLabel>
          <ColorSwatchRow
            colors={CATEGORY_COLOR_PALETTE}
            selected={goalColor}
            onSelect={setGoalColor}
          />
          <FormLabel>Ícono</FormLabel>
          <ChipRow>
            {GOAL_ICONS.map(({ key, label, Icon: GIcon }) => (
              <Pressable key={key} onPress={() => setGoalIcon(key)} accessibilityRole="button" accessibilityLabel={label}>
                <IconTile
                  icon={GIcon}
                  tone={goalIcon === key ? 'primary' : 'neutral'}
                />
              </Pressable>
            ))}
          </ChipRow>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Cuotas terminadas */}
      {showCompletedDebtsSheet ? (
        <BottomSheet
          visible={showCompletedDebtsSheet}
          title="Cuotas terminadas"
          onClose={() => setShowCompletedDebtsSheet(false)}
        >
          <Stack gap={S.rowGap}>
            {installmentsViewData.completed.map((debt) => (
              <InstallmentCard
                key={debt.id}
                tile={
                  <IconTile
                    letter={debt.platform.charAt(0).toUpperCase()}
                    color={debt.color}
                  />
                }
                title={debt.title}
                subtitle={`${debt.platform} · Completado`}
                total={debt.installmentsTotal}
                paid={debt.installmentsPaid}
                remaining={mask(formatMoneyWhole(debt.remainingBalance, cur))}
                nextDate="Pagado"
                nextAmount={mask(formatMoneyWhole(debt.minimumPayment, cur))}
                onPress={() => {
                  setShowCompletedDebtsSheet(false);
                  setSelectedDebtMenu(debt);
                }}
              />
            ))}
          </Stack>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Préstamos Ya pagados */}
      {showSettledLoansSheet ? (
        <BottomSheet
          visible={showSettledLoansSheet}
          title="Ya pagados"
          onClose={() => {
            setShowSettledLoansSheet(false);
            setExpandedSettledLoanMenuId(null);
          }}
          footer={
            settledLoans.length > 0 ? (
              <Button
                label="Limpiar todos los pagados"
                variant="danger"
                onPress={() => {
                  Alert.alert(
                    'Limpiar todos los pagados',
                    'Se quitarán del historial. Los ingresos que registraste se quedan en tus movimientos.',
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      {
                        text: 'Limpiar',
                        style: 'destructive',
                        onPress: async () => {
                          await clearSettledLoans(settledLoans.map((l) => l.id));
                          setShowSettledLoansSheet(false);
                        },
                      },
                    ]
                  );
                }}
              />
            ) : undefined
          }
        >
          <Stack gap={S.rowGap}>
            <ChipRow>
              <Chip
                label="Me pagaron"
                active={settledLoansTab === 'lent'}
                onPress={() => {
                  setSettledLoansTab('lent');
                  setExpandedSettledLoanMenuId(null);
                }}
              />
              <Chip
                label="Yo pagué"
                active={settledLoansTab === 'borrowed'}
                onPress={() => {
                  setSettledLoansTab('borrowed');
                  setExpandedSettledLoanMenuId(null);
                }}
              />
            </ChipRow>

            {(() => {
              const list = settledLoansTab === 'lent' ? settledLentLoans : settledBorrowedLoans;
              if (list.length === 0) {
                return (
                  <Text style={[T.caption, { color: c.textSecondary }]}>
                    {settledLoansTab === 'lent'
                      ? 'Sin préstamos cobrados todavía.'
                      : 'Sin préstamos pagados todavía.'}
                  </Text>
                );
              }
              return list.map((loan) => {
                const paymentsForLoan = loanPaymentsMap.get(loan.id) || [];
                const lastPayDate = paymentsForLoan[0]?.date || loan.date;
                const isLent = loan.direction === 'lent';
                const menuOpen = expandedSettledLoanMenuId === loan.id;
                return (
                  <Card key={loan.id} style={{ gap: 10 }}>
                    <ListRow
                      minHeight={44}
                      left={
                        <IconTile
                          letter={loan.personName.charAt(0).toUpperCase()}
                          tone={isLent ? 'primary' : 'danger'}
                        />
                      }
                      title={loan.category ? `${loan.personName} · ${loan.category}` : loan.personName}
                      subtitle={`Pagado el ${formatDayShort(lastPayDate)}`}
                      right={
                        <Row gap={6}>
                          <Amount
                            formatted={mask(formatMoney(loan.totalAmount, cur))}
                            kind={isLent ? 'income' : 'expense'}
                          />
                          <IconButton
                            icon={Ellipsis}
                            label="Más opciones"
                            variant="alt"
                            size={36}
                            onPress={() =>
                              setExpandedSettledLoanMenuId((prev) =>
                                prev === loan.id ? null : loan.id
                              )
                            }
                          />
                        </Row>
                      }
                    />
                    {paymentsForLoan.length > 0 ? (
                      <Text style={[T.caption, { color: c.textMuted }]}>
                        {`Pagos: ${paymentsForLoan
                          .map((lp) => `${mask(formatMoney(lp.amount, cur))} · ${formatDayShort(lp.date)}`)
                          .join(', ')}`}
                      </Text>
                    ) : null}
                    {menuOpen ? (
                      <OptionRow
                        left={<IconTile icon={Trash2} tone="danger" />}
                        title="Quitar del historial"
                        danger
                        onPress={async () => {
                          setExpandedSettledLoanMenuId(null);
                          await deleteLoanRecord(loan.id, false);
                        }}
                      />
                    ) : null}
                  </Card>
                );
              });
            })()}
          </Stack>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Acciones de Préstamo */}
      {selectedLoanMenu ? (
        <BottomSheet
          visible={selectedLoanMenu !== null}
          title={selectedLoanMenu.personName}
          onClose={() => setSelectedLoanMenu(null)}
        >
          <ActionList
            items={[
              {
                icon: Edit3,
                label: 'Editar',
                onPress: () => {
                  const l = selectedLoanMenu;
                  setSelectedLoanMenu(null);
                  openEditLoanModal(l);
                },
              },
              {
                icon: Trash2,
                label: 'Eliminar',
                danger: true,
                onPress: async () => {
                  const lid = selectedLoanMenu.id;
                  const isInterAccount = Boolean(
                    selectedLoanMenu.sourceAccountId || selectedLoanMenu.category === 'Entre cuentas'
                  );
                  const hasLinkedTx = transactions.some((t) => t.loanId === lid);
                  setSelectedLoanMenu(null);
                  if (hasLinkedTx) {
                    Alert.alert(
                      'Eliminar préstamo',
                      isInterAccount
                        ? '¿También quieres deshacer la transferencia?'
                        : '¿También quieres borrar los movimientos de este préstamo?',
                      [
                        { text: 'Cancelar', style: 'cancel' },
                        {
                          text: 'Solo el préstamo',
                          onPress: async () => {
                            const undoFn = await deleteLoanRecord(lid, false);
                            if (undoFn) showUndo('Préstamo eliminado', undoFn);
                          },
                        },
                        {
                          text: isInterAccount ? 'Deshacer transferencia' : 'Borrar movimientos',
                          style: 'destructive',
                          onPress: async () => {
                            const undoFn = await deleteLoanRecord(lid, true);
                            if (undoFn) showUndo('Préstamo eliminado', undoFn);
                          },
                        },
                      ]
                    );
                  } else {
                    const undoFn = await deleteLoanRecord(lid, false);
                    if (undoFn) showUndo('Préstamo eliminado', undoFn);
                  }
                },
              },
            ]}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Acciones de Meta */}
      {selectedGoalMenu ? (
        <BottomSheet
          visible={selectedGoalMenu !== null}
          title={selectedGoalMenu.title}
          onClose={() => setSelectedGoalMenu(null)}
        >
          <OptionRow
            left={<IconTile icon={Plus} tone="primary" />}
            title="Abonar a esta meta"
            onPress={() => {
              const g = selectedGoalMenu;
              setSelectedGoalMenu(null);
              setContributingGoalId(g.id);
              setGoalContributionInput('');
            }}
          />
          <OptionRow
            left={<IconTile icon={Edit3} tone="info" />}
            title="Editar meta"
            onPress={() => {
              const g = selectedGoalMenu;
              setSelectedGoalMenu(null);
              openEditGoalModal(g);
            }}
          />
          <OptionRow
            left={<IconTile icon={Trash2} tone="danger" />}
            title="Eliminar meta"
            danger
            onPress={async () => {
              const gid = selectedGoalMenu.id;
              setSelectedGoalMenu(null);
              const undoFn = await deleteSavingsGoal(gid);
              if (undoFn) showUndo('Meta eliminada', undoFn);
            }}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Abonar Meta */}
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
    </>
  );
}
