import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Edit3,
  Ellipsis,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react-native';
import { useFinance } from '../../src/context/FinanceContext';
import {
  US_MAJOR_BANKS,
  USBankTemplate,
  getBanksForCurrency,
} from '../../src/services/plaidService';
import { AccountType, BankAccount } from '../../src/types/finance';
import { AccountSelectorField } from '../../src/components/PickerModal';
import { DraggableAccountList } from '../../src/components/DraggableAccountList';
import { ImportMovementsSheet } from '../../src/components/ImportMovementsSheet';
import { useTheme } from '../../src/context/ThemeContext';
import { formatMoney } from '../../src/constants/currencies';
import { formatMoneyWhole, pluralCount } from '../../src/utils/formatters';
import { formatMoneyFit, parseMoneyInput } from '../../src/utils/money';
import { DEFAULT_ACCOUNT_COLOR, DEFAULT_CREDIT_COLOR } from '../../src/constants/palette';
import { localDateKey } from '../../src/utils/dates';
import { S, T, useUI } from '../../src/ui/theme';
import {
  Amount,
  Badge,
  BannerBox,
  Button,
  Card,
  Chip,
  ChipRow,
  FormInput,
  FormRow,
  IconButton,
  IconTile,
  ListGroup,
  ListRow,
  OptionRow,
  Overline,
  Row,
  Screen,
  ScreenHeader,
  SearchField,
  Section,
  Segmented,
  SettingRow,
  StatRow,
  StatTile,
  Toggle,
} from '../../src/ui/components';
import { BottomSheet, CreditCardItem, FormLabel, OtherMoneyRow } from '../../src/ui/blocks';
import { EmptyState, PayBeforeCutNote, usePrivacy } from '../../src/ui/features';
import { hapticSuccess } from '../../src/utils/haptics';
import { getNextMonthlyOccurrence } from '../../src/services/notificationService';

const OWNER_QUICK_CHIPS = [
  'Mío (Ahorro)',
  'Mío',
  'Mamá',
  'Papá',
  'Hermano/a',
  'Pareja',
  'Familiar',
  'Guardado de otro',
];

export default function AccountsScreen() {
  const { isDark } = useTheme();
  const { c } = useUI();
  const { hidden, mask } = usePrivacy();
  const {
    accounts,
    loans,
    transactions,
    includedTotalBalance,
    ownSavingsBalance,
    otherPeopleTotalBalance,
    hideOtherMoney,
    toggleHideOtherMoney,
    hideSavings,
    toggleHideSavings,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    connectCustomUSBank,
    updateAccount,
    addManualAccount,
    transferBetweenAccounts,
    deleteAccount,
    reorderAccounts,
    userProfile,
  } = useFinance();

  const cur = userProfile.currency || 'USD';
  const allUserCurrencies = useMemo(
    () => Array.from(new Set([cur, ...(userProfile.secondaryCurrencies || [])])),
    [cur, userProfile.secondaryCurrencies]
  );
  const [newAccCurrency, setNewAccCurrency] = useState(cur);
  const [editAccCurrency, setEditAccCurrency] = useState(cur);
  useEffect(() => {
    setNewAccCurrency(cur);
  }, [cur]);
  const [bankPickerMode, setBankPickerMode] = useState<'create' | 'edit'>('create');
  const [showBankPickerModal, setShowBankPickerModal] = useState(false);
  const [bankSearch, setBankSearch] = useState('');

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [showReorderModal, setShowReorderModal] = useState(false);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const [showUSBankModal, setShowUSBankModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showSmartImportModal, setShowSmartImportModal] = useState(false);
  const [showOtherMoneySheet, setShowOtherMoneySheet] = useState(false);
  const [smartImportAccId, setSmartImportAccId] = useState('');

  const [selectedBankTemplate, setSelectedBankTemplate] = useState<USBankTemplate>(US_MAJOR_BANKS[0]);
  const [usBankAccountType, setUsBankAccountType] = useState<AccountType>('checking');
  const [usBankCustomName, setUsBankCustomName] = useState(US_MAJOR_BANKS[0].defaultCheckingName);
  const [usBankBalance, setUsBankBalance] = useState('');
  const [usBankMask, setUsBankMask] = useState('');
  const [usBankIncludeTotal, setUsBankIncludeTotal] = useState(true);
  const [usBankOwnerName, setUsBankOwnerName] = useState('');
  const [usBankIsOtherPerson, setUsBankIsOtherPerson] = useState(false);
  const [usBankHolderName, setUsBankHolderName] = useState('');
  const [usBankCreditLimit, setUsBankCreditLimit] = useState('');
  const [usBankClosingDay, setUsBankClosingDay] = useState('');
  const [usBankDueDay, setUsBankDueDay] = useState('');

  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [balance, setBalance] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('checking');
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [manualOwnerName, setManualOwnerName] = useState('');
  const [manualIsOtherPerson, setManualIsOtherPerson] = useState(false);
  const [manualHolderName, setManualHolderName] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [closingDay, setClosingDay] = useState('');
  const [dueDay, setDueDay] = useState('');

  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [accountMenuTarget, setAccountMenuTarget] = useState<BankAccount | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccInstitution, setEditAccInstitution] = useState('');
  const [editAccColor, setEditAccColor] = useState(DEFAULT_ACCOUNT_COLOR);
  const [editAccType, setEditAccType] = useState<AccountType>('checking');
  const [editAccBalance, setEditAccBalance] = useState('');
  const [editAccMask, setEditAccMask] = useState('');
  const [editAccOwnerName, setEditAccOwnerName] = useState('');
  const [editAccIsOtherPerson, setEditAccIsOtherPerson] = useState(false);
  const [editAccHolderName, setEditAccHolderName] = useState('');
  const [editAccIncludeInTotal, setEditAccIncludeInTotal] = useState(true);
  const [editAccIsPrimary, setEditAccIsPrimary] = useState(false);
  const [editAccCreditLimit, setEditAccCreditLimit] = useState('');
  const [editAccClosingDay, setEditAccClosingDay] = useState('');
  const [editAccDueDay, setEditAccDueDay] = useState('');
  const [reorderGroup, setReorderGroup] = useState<'checking' | 'savings'>('checking');

  const [fromAccId, setFromAccId] = useState('');
  const [toAccId, setToAccId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferFee, setTransferFee] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const currencyAccounts = useMemo(
    () => accounts.filter((a) => (a.currency || 'USD') === cur),
    [accounts, cur]
  );

  const myActiveAccounts = useMemo(
    () =>
      currencyAccounts.filter(
        (a) => a.type !== 'credit' && !isOtherPersonAccount(a) && !isOwnSavingsAccount(a)
      ),
    [currencyAccounts, isOtherPersonAccount, isOwnSavingsAccount]
  );

  const creditCards = useMemo(
    () => currencyAccounts.filter((a) => a.type === 'credit' && !isOtherPersonAccount(a)),
    [currencyAccounts, isOtherPersonAccount]
  );

  const earliestDueCreditId = useMemo(() => {
    const withDue = creditCards.filter((card) => (card.dueDay || 0) > 0);
    if (withDue.length === 0) return creditCards[0]?.id;
    return withDue
      .slice()
      .sort(
        (a, b) =>
          getNextMonthlyOccurrence(a.dueDay || 1).daysUntil -
          getNextMonthlyOccurrence(b.dueDay || 1).daysUntil
      )[0]?.id;
  }, [creditCards]);

  const mySavingsAccounts = useMemo(
    () => currencyAccounts.filter((a) => !isOtherPersonAccount(a) && isOwnSavingsAccount(a)),
    [currencyAccounts, isOtherPersonAccount, isOwnSavingsAccount]
  );

  const lentPendingBySourceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of loans) {
      if (l.isSettled || !l.sourceAccountId) continue;
      const rem = Math.max(0, l.totalAmount - l.paidAmount);
      if (rem > 0) {
        map.set(l.sourceAccountId, (map.get(l.sourceAccountId) || 0) + rem);
      }
    }
    return map;
  }, [loans]);

  const otherPeopleAccounts = useMemo(
    () => currencyAccounts.filter((a) => isOtherPersonAccount(a)),
    [currencyAccounts, isOtherPersonAccount]
  );

  const creditTotals = useMemo(() => {
    const used = creditCards.reduce((sum, a) => sum + Math.abs(a.balance), 0);
    const limit = creditCards.reduce((sum, a) => sum + (a.creditLimit || 0), 0);
    const pct = limit > 0 ? Math.round((used / limit) * 100) : 0;
    return { used, limit, pct };
  }, [creditCards]);

  const handleSelectUSBankTemplate = (bank: USBankTemplate, typeOverride?: AccountType) => {
    const targetType = typeOverride || usBankAccountType;
    setSelectedBankTemplate(bank);
    setUsBankAccountType(targetType);
    if (targetType === 'checking') {
      setUsBankCustomName(bank.defaultCheckingName);
      setUsBankIncludeTotal(true);
    } else if (targetType === 'savings') {
      setUsBankCustomName(bank.defaultSavingsName);
      setUsBankIncludeTotal(true);
    } else {
      setUsBankCustomName(bank.defaultCreditName);
      setUsBankIncludeTotal(false);
    }
  };

  const isCashTemplate =
    selectedBankTemplate.id === 'efectivo' || selectedBankTemplate.defaultMask === 'CASH';

  const isCashAccount = (acc: BankAccount): boolean =>
    acc.type === 'cash' ||
    (acc.mask || '').toUpperCase() === 'CASH' ||
    /efectivo/i.test(acc.institution);

  const formatHolderSubtitle = (holderName?: string): string => {
    const clean = holderName?.trim() || '';
    if (!clean || clean.toLowerCase() === 'yo') return 'Lo guardo yo';
    return `Lo guarda ${clean}`;
  };

  const openUSBankModal = () => {
    setNewAccCurrency(cur);
    const list = getBanksForCurrency(cur);
    handleSelectUSBankTemplate(list[0] || US_MAJOR_BANKS[0], 'checking');
    setUsBankBalance('');
    setUsBankMask('');
    setUsBankOwnerName('');
    setUsBankIsOtherPerson(false);
    setUsBankHolderName('');
    setUsBankIncludeTotal(true);
    setUsBankCreditLimit('');
    setUsBankClosingDay('');
    setUsBankDueDay('');
    setShowUSBankModal(true);
  };

  const openManualModal = () => {
    setName('');
    setInstitution('');
    setBalance('');
    setAccountType('checking');
    setIncludeInTotal(true);
    setManualOwnerName('');
    setManualIsOtherPerson(false);
    setManualHolderName('');
    setCreditLimit('');
    setClosingDay('');
    setDueDay('');
    setShowManualModal(true);
  };

  const handleConnectDirectUSBank = async () => {
    const targetCur = newAccCurrency || cur;
    const parsedBal = parseMoneyInput(usBankBalance, targetCur);
    const finalName = usBankCustomName.trim() || selectedBankTemplate.defaultCheckingName;

    await connectCustomUSBank({
      name: finalName,
      institution: selectedBankTemplate.institution,
      mask: isCashTemplate ? undefined : usBankMask.trim() || selectedBankTemplate.defaultMask,
      type: usBankAccountType,
      balance: parsedBal,
      currency: targetCur,
      includeInTotal: usBankIsOtherPerson ? false : usBankAccountType === 'credit' ? false : usBankIncludeTotal,
      color: selectedBankTemplate.color,
      ownerName: usBankIsOtherPerson ? usBankOwnerName.trim() || undefined : usBankOwnerName.trim() || undefined,
      isOtherPerson: usBankIsOtherPerson,
      holderName:
        !usBankIsOtherPerson && usBankAccountType !== 'credit'
          ? usBankHolderName.trim() || undefined
          : undefined,
      creditLimit: usBankAccountType === 'credit' ? parseMoneyInput(usBankCreditLimit, targetCur) : 0,
      closingDay: usBankAccountType === 'credit' ? parseInt(usBankClosingDay, 10) || 0 : 0,
      dueDay: usBankAccountType === 'credit' ? parseInt(usBankDueDay, 10) || 0 : 0,
    });

    setUsBankBalance('');
    setUsBankMask('');
    setUsBankOwnerName('');
    setUsBankIsOtherPerson(false);
    setUsBankHolderName('');
    setUsBankCreditLimit('');
    setUsBankClosingDay('');
    setUsBankDueDay('');
    setShowUSBankModal(false);
    hapticSuccess();
  };

  const handleCreateManualAccount = async () => {
    const parsedBalance = parseMoneyInput(balance, cur);
    if (!name.trim()) return;

    await addManualAccount({
      name: name.trim(),
      institution: institution.trim() || 'Cuenta Personal',
      type: accountType,
      balance: parsedBalance,
      currency: cur,
      includeInTotal: manualIsOtherPerson ? false : accountType === 'credit' ? false : includeInTotal,
      color: accountType === 'credit' ? DEFAULT_CREDIT_COLOR : DEFAULT_ACCOUNT_COLOR,
      ownerName: manualOwnerName.trim() || undefined,
      isOtherPerson: manualIsOtherPerson,
      holderName:
        !manualIsOtherPerson && accountType !== 'credit'
          ? manualHolderName.trim() || undefined
          : undefined,
      creditLimit: accountType === 'credit' ? parseMoneyInput(creditLimit, cur) : 0,
      closingDay: accountType === 'credit' ? parseInt(closingDay, 10) || 0 : 0,
      dueDay: accountType === 'credit' ? parseInt(dueDay, 10) || 0 : 0,
    });

    setName('');
    setInstitution('');
    setBalance('');
    setManualOwnerName('');
    setManualIsOtherPerson(false);
    setManualHolderName('');
    setCreditLimit('');
    setClosingDay('');
    setDueDay('');
    setShowManualModal(false);
    hapticSuccess();
  };

  const isEditCash = useMemo(
    () =>
      editAccType === 'cash' ||
      /efectivo/i.test(editAccInstitution) ||
      (editingAccount ? isCashAccount(editingAccount) && !editAccInstitution : false),
    [editAccType, editAccInstitution, editingAccount]
  );

  const pickerCurrency = bankPickerMode === 'edit' ? editAccCurrency : newAccCurrency;
  const availableBanks = useMemo(() => getBanksForCurrency(pickerCurrency), [pickerCurrency]);

  const confirmDeleteAccount = (target: BankAccount) => {
    Alert.alert(
      'Eliminar cuenta',
      `¿Seguro que deseas eliminar "${target.name}"? También se eliminarán sus movimientos.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await deleteAccount(target.id);
            setAccountMenuTarget(null);
            if (editingAccount?.id === target.id) {
              setEditingAccount(null);
            }
          },
        },
      ]
    );
  };

  const openEditAccount = (acc: BankAccount) => {
    setEditingAccount(acc);
    setEditAccName(acc.name);
    setEditAccInstitution(acc.institution);
    setEditAccColor(acc.color || DEFAULT_ACCOUNT_COLOR);
    setEditAccType(acc.type === 'cash' ? 'checking' : acc.type);
    setEditAccBalance(String(acc.balance));
    setEditAccMask(acc.mask && acc.mask.toUpperCase() !== 'CASH' && !isCashAccount(acc) ? acc.mask : '');
    setEditAccOwnerName(acc.ownerName || '');
    setEditAccIsOtherPerson(isOtherPersonAccount(acc));
    setEditAccHolderName(acc.holderName || '');
    setEditAccIncludeInTotal(Boolean(acc.includeInTotal));
    setEditAccIsPrimary(myActiveAccounts[0]?.id === acc.id);
    setEditAccCreditLimit(acc.creditLimit ? String(acc.creditLimit) : '');
    setEditAccClosingDay(acc.closingDay ? String(acc.closingDay) : '');
    setEditAccDueDay(acc.dueDay ? String(acc.dueDay) : '');
    setEditAccCurrency(acc.currency || cur);
  };

  const handleSaveEditAccount = async () => {
    if (!editingAccount) return;
    const targetAcc = editingAccount;
    const finalCurrency = editAccCurrency || targetAcc.currency || cur;
    const finalType: AccountType =
      editAccType === 'checking' && /efectivo/i.test(editAccInstitution)
        ? 'cash'
        : editAccType;

    const commitSave = async () => {
      await updateAccount(targetAcc.id, {
        name: editAccName.trim() || targetAcc.name,
        institution: editAccInstitution.trim() || targetAcc.institution,
        type: finalType,
        mask: isEditCash ? undefined : editAccMask,
        balance: parseMoneyInput(editAccBalance, finalCurrency),
        currency: finalCurrency,
        includeInTotal: editAccIsOtherPerson
          ? false
          : finalType === 'credit'
          ? false
          : editAccIncludeInTotal,
        isOtherPerson: editAccIsOtherPerson,
        ownerName: editAccOwnerName,
        holderName: editAccHolderName,
        color: editAccColor,
        creditLimit:
          finalType === 'credit' ? parseMoneyInput(editAccCreditLimit, finalCurrency) : 0,
        closingDay: finalType === 'credit' ? parseInt(editAccClosingDay, 10) || 0 : 0,
        dueDay: finalType === 'credit' ? parseInt(editAccDueDay, 10) || 0 : 0,
        isPrimary:
          !editAccIsOtherPerson && (finalType === 'checking' || finalType === 'cash')
            ? editAccIsPrimary
            : undefined,
      });
      setEditingAccount(null);
      hapticSuccess();
    };

    const hasMovements = transactions.some(
      (t) => t.accountId === targetAcc.id || t.toAccountId === targetAcc.id
    );
    if (hasMovements && finalCurrency !== (targetAcc.currency || 'USD')) {
      Alert.alert(
        'Cambio de moneda',
        'Tus movimientos se quedan con el monto que tienen, no se convierten a la nueva moneda.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Guardar',
            onPress: () => {
              void commitSave();
            },
          },
        ]
      );
      return;
    }

    await commitSave();
  };

  const openTransferModal = () => {
    if (accounts.length < 2) {
      Alert.alert(
        'Necesitas al menos 2 cuentas',
        'Crea o agrega al menos dos cuentas para transferir dinero entre ellas.'
      );
      return;
    }
    setFromAccId(accounts[0].id);
    setToAccId(accounts[1].id);
    setTransferAmount('');
    setTransferFee('');
    setTransferNote('');
    setShowTransferModal(true);
  };

  const handleExecuteTransfer = async () => {
    const fromCur = accounts.find((a) => a.id === fromAccId)?.currency || cur;
    const amt = parseMoneyInput(transferAmount, fromCur);
    const feeVal = parseMoneyInput(transferFee, fromCur);
    if (!amt || amt <= 0) return;
    if (fromAccId === toAccId) {
      Alert.alert('Error', 'Selecciona cuentas diferentes para origen y destino.');
      return;
    }

    await transferBetweenAccounts({
      fromAccountId: fromAccId,
      toAccountId: toAccId,
      amount: amt,
      fee: feeVal,
      description: transferNote.trim() || undefined,
      date: localDateKey(),
    });
    setShowTransferModal(false);
  };

  const myActiveTotal = useMemo(
    () => myActiveAccounts.reduce((sum, a) => sum + a.balance, 0),
    [myActiveAccounts]
  );

  return (
    <>
      <Screen scrollRef={scrollRef}>
        <ScreenHeader
          title="Bancos"
          right={
            <>
              <IconButton
                icon={ArrowLeftRight}
                label="Pasar dinero"
                onPress={openTransferModal}
              />
              <IconButton
                icon={ArrowUpDown}
                label="Reordenar cuentas"
                onPress={() => {
                  setReorderGroup(
                    myActiveAccounts.length === 0 && mySavingsAccounts.length > 0
                      ? 'savings'
                      : 'checking'
                  );
                  setShowReorderModal(true);
                }}
              />
              <IconButton
                icon={Plus}
                label="Agregar cuenta"
                variant="primary"
                onPress={openUSBankModal}
              />
            </>
          }
        />

        {(() => {
          const dispFull = formatMoneyWhole(includedTotalBalance, cur);
          const dispShort = formatMoneyFit(includedTotalBalance, cur);
          const debtFull = formatMoneyWhole(creditTotals.used, cur);
          const debtShort = formatMoneyFit(creditTotals.used, cur);
          return (
            <StatRow>
              <StatTile
                label="Disponible"
                value={mask(dispShort)}
                hint={dispShort !== dispFull && !hidden ? dispFull : undefined}
              />
              <StatTile
                label="Deuda tarjetas"
                value={mask(debtShort)}
                hint={debtShort !== debtFull && !hidden ? debtFull : undefined}
                valueColor={c.danger}
              />
              <StatTile
                label="Uso de crédito"
                value={`${creditTotals.pct}%`}
                valueColor={
                  creditTotals.pct > 30
                    ? c.danger
                    : creditTotals.pct > 10
                    ? c.warning
                    : c.primary
                }
              />
            </StatRow>
          );
        })()}

        {myActiveAccounts.length === 0 && mySavingsAccounts.length === 0 && creditCards.length === 0 ? (
          <Section header={<Overline>Cuentas</Overline>}>
            <EmptyState
              icon={CreditCard}
              title="Sin cuentas registradas"
              text="Agrega tu banco, tarjeta o efectivo para empezar."
              actionLabel="Agregar cuenta"
              onAction={openUSBankModal}
            />
          </Section>
        ) : null}

        {myActiveAccounts.length > 0 ? (
          <Section header={<Overline>{`Cuentas · ${mask(formatMoneyWhole(myActiveTotal, cur))}`}</Overline>}>
            <ListGroup>
              {myActiveAccounts.map((acc, idx) => {
                const isFirst = idx === 0;
                const lentPending = lentPendingBySourceMap.get(acc.id) || 0;
                const visibleMask =
                  acc.mask && acc.mask.toUpperCase() !== 'CASH' && !isCashAccount(acc)
                    ? acc.mask
                    : undefined;
                const holderLabel = acc.holderName?.trim()
                  ? `${formatHolderSubtitle(acc.holderName)} · `
                  : '';
                const sub = visibleMask
                  ? `${holderLabel}•• ${visibleMask} · ${acc.institution}`
                  : `${holderLabel}${acc.institution}`;
                const lentText =
                  lentPending > 0
                    ? `Prestado: ${mask(formatMoney(lentPending, cur))} · por devolver`
                    : '';
                return (
                  <ListRow
                    key={acc.id}
                    left={
                      <IconTile
                        letter={acc.name.charAt(0).toUpperCase()}
                        color={acc.color}
                      />
                    }
                    title={acc.name}
                    titleLines={2}
                    subtitle={lentText ? `${sub} · ${lentText}` : sub}
                    subtitleAccessory={
                      isFirst ? (
                        <Badge label="PRINCIPAL" />
                      ) : lentText ? (
                        <Badge label={lentText} tone="warning" />
                      ) : undefined
                    }
                    right={
                      <Row gap={6}>
                        <Amount formatted={mask(formatMoney(acc.balance, cur, true))} />
                        <IconButton
                          icon={Ellipsis}
                          label="Opciones de cuenta"
                          variant="alt"
                          size={32}
                          onPress={() => setAccountMenuTarget(acc)}
                        />
                      </Row>
                    }
                    onPress={() => openEditAccount(acc)}
                    onLongPress={() => setAccountMenuTarget(acc)}
                  />
                );
              })}
            </ListGroup>
          </Section>
        ) : null}

        {mySavingsAccounts.length > 0 ? (
          <Section
            header={
              <Row between>
                <Overline>
                  {`Ahorros · ${hideSavings ? '••••' : mask(formatMoneyWhole(ownSavingsBalance, cur))}`}
                </Overline>
                <Row gap={8}>
                  <Text style={[T.caption, { color: c.textSecondary }]}>Sumar al disponible</Text>
                  <Toggle
                    value={!hideSavings}
                    onChange={() => toggleHideSavings()}
                    label="Sumar al disponible"
                  />
                </Row>
              </Row>
            }
          >
            <ListGroup>
              {mySavingsAccounts.map((acc) => {
                const lentPending = lentPendingBySourceMap.get(acc.id) || 0;
                const lentText =
                  lentPending > 0
                    ? `Prestado: ${mask(formatMoney(lentPending, cur))} · por devolver`
                    : '';
                const sub = `Ahorro · ${formatHolderSubtitle(acc.holderName)}`;
                return (
                  <ListRow
                    key={acc.id}
                    left={
                      <IconTile
                        letter={acc.name.charAt(0).toUpperCase()}
                        color={acc.color}
                      />
                    }
                    title={acc.name}
                    titleLines={2}
                    subtitle={sub}
                    subtitleAccessory={
                      lentText ? <Badge label={lentText} tone="warning" /> : undefined
                    }
                    right={
                      <Row gap={6}>
                        <Amount
                          formatted={hideSavings ? '••••' : mask(formatMoney(acc.balance, cur, true))}
                        />
                        <IconButton
                          icon={Ellipsis}
                          label="Opciones de cuenta"
                          variant="alt"
                          size={32}
                          onPress={() => setAccountMenuTarget(acc)}
                        />
                      </Row>
                    }
                    onPress={() => openEditAccount(acc)}
                    onLongPress={() => setAccountMenuTarget(acc)}
                  />
                );
              })}
            </ListGroup>
          </Section>
        ) : null}

        {creditCards.length > 0 ? (
          <Section header={<Overline>Tarjetas de crédito</Overline>}>
            {creditCards.map((card) => {
              const limit = card.creditLimit || 0;
              const used = Math.abs(card.balance);
              const ratio = limit > 0 ? used / limit : 0;
              const amountToTenPct = limit > 0 ? used - limit * 0.1 : 0;
              const cutInfo =
                card.closingDay && card.closingDay > 0
                  ? getNextMonthlyOccurrence(card.closingDay)
                  : null;
              const dueInfo =
                card.dueDay && card.dueDay > 0
                  ? getNextMonthlyOccurrence(card.dueDay)
                  : null;
              return (
                <CreditCardItem
                  key={card.id}
                  name={card.name}
                  last4={card.mask || '0000'}
                  used={mask(formatMoneyWhole(used, cur))}
                  limit={mask(formatMoneyWhole(limit, cur))}
                  ratio={ratio}
                  cutDay={card.closingDay || '—'}
                  dueDate={dueInfo ? dueInfo.label : 'sin definir'}
                  highlighted={card.id === earliestDueCreditId}
                  note={
                    amountToTenPct > 0 && cutInfo ? (
                      <PayBeforeCutNote
                        amount={mask(formatMoneyWhole(amountToTenPct, cur))}
                        cutDate={cutInfo.label}
                        urgent={cutInfo.daysUntil <= 3}
                      />
                    ) : undefined
                  }
                  onPress={() => openEditAccount(card)}
                  onLongPress={() => setAccountMenuTarget(card)}
                  onMenuPress={() => setAccountMenuTarget(card)}
                />
              );
            })}
          </Section>
        ) : null}

        {otherPeopleAccounts.length > 0 ? (
          <OtherMoneyRow
            count={otherPeopleAccounts.length}
            hidden={hideOtherMoney}
            onPress={() => setShowOtherMoneySheet(true)}
          />
        ) : null}

        <BannerBox
          icon={Zap}
          tone="primary"
          title="Importar de Google Billetera / Alertas / CSV / Captura"
          subtitle="Pega notificaciones, CSV o sube una captura de tu banco."
          right={<ChevronRight size={18} color={c.primary} />}
          onPress={() => {
            setSmartImportAccId(accounts[0]?.id || '');
            setShowSmartImportModal(true);
          }}
        />

        <Button
          label="Agregar cuenta manual o efectivo"
          icon={Plus}
          variant="secondary"
          onPress={openManualModal}
        />
      </Screen>

      {/* Hoja inferior: Dinero ajeno */}
      {showOtherMoneySheet ? (
        <BottomSheet
          visible={showOtherMoneySheet}
          title="Dinero ajeno"
          onClose={() => setShowOtherMoneySheet(false)}
          footer={
            <Button
              label={hideOtherMoney ? 'Mostrar montos' : 'Ocultar montos'}
              icon={hideOtherMoney ? Eye : EyeOff}
              variant="secondary"
              onPress={toggleHideOtherMoney}
            />
          }
        >
          {(() => {
            const sepFull = formatMoneyWhole(otherPeopleTotalBalance, cur);
            const sepShort = formatMoneyFit(otherPeopleTotalBalance, cur);
            return (
              <StatRow>
                <StatTile
                  label="Total separado"
                  value={hideOtherMoney ? '••••' : mask(sepShort)}
                  hint={!hideOtherMoney && !hidden && sepShort !== sepFull ? sepFull : undefined}
                  valueColor={c.warning}
                />
              </StatRow>
            );
          })()}
          <ListGroup>
            {otherPeopleAccounts.map((sep) => {
              const lentPending = lentPendingBySourceMap.get(sep.id) || 0;
              const lentText =
                lentPending > 0
                  ? `Prestado: ${mask(formatMoney(lentPending, cur))} · por devolver`
                  : '';
              return (
              <ListRow
                key={sep.id}
                left={<IconTile letter={(sep.ownerName || sep.name).charAt(0).toUpperCase()} color={sep.color} />}
                title={sep.ownerName?.trim() || 'Cuenta separada'}
                titleLines={2}
                subtitle={`${sep.name} · ${sep.institution}`}
                subtitleAccessory={
                  lentText ? <Badge label={lentText} tone="warning" /> : undefined
                }
                right={
                  <Row gap={6}>
                    <Amount formatted={hideOtherMoney ? '••••' : mask(formatMoney(sep.balance, cur, true))} />
                    <IconButton
                      icon={Ellipsis}
                      label="Opciones de cuenta"
                      variant="alt"
                      size={32}
                      onPress={() => {
                        setShowOtherMoneySheet(false);
                        setAccountMenuTarget(sep);
                      }}
                    />
                  </Row>
                }
                onPress={() => {
                  setShowOtherMoneySheet(false);
                  openEditAccount(sep);
                }}
                onLongPress={() => {
                  setShowOtherMoneySheet(false);
                  setAccountMenuTarget(sep);
                }}
              />
              );
            })}
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Menú rápido de cuenta */}
      {accountMenuTarget ? (
        <BottomSheet
          visible={Boolean(accountMenuTarget)}
          title={accountMenuTarget.name}
          onClose={() => setAccountMenuTarget(null)}
        >
          <OptionRow
            left={<IconTile icon={Edit3} tone="info" />}
            title="Editar"
            onPress={() => {
              const target = accountMenuTarget;
              setAccountMenuTarget(null);
              openEditAccount(target);
            }}
          />
          <OptionRow
            left={<IconTile icon={Trash2} tone="danger" />}
            title="Eliminar"
            danger
            onPress={() => confirmDeleteAccount(accountMenuTarget)}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Editar cuenta */}
      {editingAccount ? (
        <BottomSheet
          visible={Boolean(editingAccount) && !showBankPickerModal}
          title="Editar cuenta"
          subtitle={editingAccount.name}
          onClose={() => setEditingAccount(null)}
          footer={
            <Button
              label="Guardar cambios"
              icon={Check}
              onPress={handleSaveEditAccount}
            />
          }
        >
          {allUserCurrencies.length > 1 ? (
            <>
              <FormLabel>Moneda</FormLabel>
              <ChipRow>
                {allUserCurrencies.map((code) => (
                  <Chip
                    key={code}
                    label={code}
                    active={editAccCurrency === code}
                    onPress={() => setEditAccCurrency(code)}
                  />
                ))}
              </ChipRow>
            </>
          ) : null}

          <ListGroup>
            <ListRow
              minHeight={56}
              left={
                <IconTile
                  letter={(editAccInstitution || 'B').charAt(0).toUpperCase()}
                  color={editAccColor}
                />
              }
              title="Banco seleccionado"
              subtitle={editAccInstitution || 'Personalizado'}
              right={<ChevronDown size={18} color={c.textMuted} />}
              onPress={() => {
                setBankPickerMode('edit');
                setBankSearch('');
                setShowBankPickerModal(true);
              }}
            />
          </ListGroup>

          <Segmented
            options={[
              { key: 'checking', label: 'Débito / Cash' },
              { key: 'savings', label: 'Ahorro' },
              { key: 'credit', label: 'Crédito' },
            ]}
            value={editAccType === 'cash' ? 'checking' : editAccType}
            onChange={(nextType) => {
              const typed = nextType as AccountType;
              const wasCredit = editAccType === 'credit';
              const nowCredit = typed === 'credit';
              setEditAccType(typed);
              if (wasCredit !== nowCredit) {
                Alert.alert(
                  'Cambio de tipo',
                  'El saldo se interpretará distinto: en crédito es lo que debes. Revisa el saldo antes de guardar.'
                );
              }
            }}
          />

          <Segmented
            options={[
              { key: 'mine', label: 'Es mía' },
              { key: 'other', label: 'Es de otra persona' },
            ]}
            value={editAccIsOtherPerson ? 'other' : 'mine'}
            onChange={(val) => {
              const isOther = val === 'other';
              setEditAccIsOtherPerson(isOther);
              if (isOther) {
                setEditAccIncludeInTotal(false);
              } else if (
                isOtherPersonAccount({
                  ...editingAccount,
                  ownerName: editAccOwnerName,
                  isOtherPerson: undefined,
                })
              ) {
                setEditAccOwnerName('');
              }
            }}
          />

          <ListGroup>
            <FormRow label="Nombre">
              <FormInput value={editAccName} onChangeText={setEditAccName} />
            </FormRow>
            <FormRow label="Saldo">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={editAccBalance}
                onChangeText={setEditAccBalance}
              />
            </FormRow>
            {!isEditCash ? (
              <FormRow label="Últimos 4">
                <FormInput
                  placeholder="Ej. 4829"
                  keyboardType="number-pad"
                  maxLength={4}
                  value={editAccMask}
                  onChangeText={setEditAccMask}
                />
              </FormRow>
            ) : null}
            {editAccIsOtherPerson ? (
              <FormRow label="Dueño">
                <FormInput
                  placeholder="Ej. Mamá, Leo..."
                  value={editAccOwnerName}
                  onChangeText={setEditAccOwnerName}
                />
              </FormRow>
            ) : editAccType !== 'credit' ? (
              <FormRow label="¿Quién lo guarda?" labelWidth={112}>
                <FormInput
                  placeholder="Yo, Papá, Primo…"
                  value={editAccHolderName}
                  onChangeText={setEditAccHolderName}
                />
              </FormRow>
            ) : null}
            {editAccType === 'credit' ? (
              <>
                <FormRow label="Límite">
                  <FormInput
                    placeholder="Ej. 3000"
                    keyboardType="decimal-pad"
                    value={editAccCreditLimit}
                    onChangeText={setEditAccCreditLimit}
                  />
                </FormRow>
                <FormRow label="Corte">
                  <FormInput
                    placeholder="Día 1-31"
                    keyboardType="number-pad"
                    value={editAccClosingDay}
                    onChangeText={setEditAccClosingDay}
                  />
                </FormRow>
                <FormRow label="Pago">
                  <FormInput
                    placeholder="Día 1-31"
                    keyboardType="number-pad"
                    value={editAccDueDay}
                    onChangeText={setEditAccDueDay}
                  />
                </FormRow>
              </>
            ) : !editAccIsOtherPerson ? (
              <>
                <SettingRow
                  title="Incluir en saldo disponible"
                  right={
                    <Toggle
                      value={editAccIncludeInTotal}
                      onChange={setEditAccIncludeInTotal}
                      label="Incluir en saldo disponible"
                    />
                  }
                />
                {editAccType === 'checking' || editAccType === 'cash' ? (
                  <SettingRow
                    title="Cuenta principal"
                    subtitle="Se usa por defecto al registrar movimientos"
                    right={
                      <Toggle
                        value={editAccIsPrimary}
                        onChange={setEditAccIsPrimary}
                        label="Cuenta principal"
                      />
                    }
                  />
                ) : null}
              </>
            ) : null}
          </ListGroup>

          {editAccIsOtherPerson ? (
            <>
              <FormLabel>Etiqueta rápida de dueño</FormLabel>
              <ChipRow>
                {OWNER_QUICK_CHIPS.filter((l) => !l.startsWith('Mío')).map((label) => (
                  <Chip
                    key={label}
                    label={label}
                    active={editAccOwnerName === label}
                    onPress={() => setEditAccOwnerName(label)}
                  />
                ))}
              </ChipRow>
            </>
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Pasar dinero */}
      {showTransferModal ? (
        <BottomSheet
          visible={showTransferModal}
          title="Pasar dinero o pagar tarjeta"
          onClose={() => setShowTransferModal(false)}
          footer={<Button label="Realizar transferencia" onPress={handleExecuteTransfer} />}
        >
          <AccountSelectorField
            label="De qué cuenta sale (Origen)"
            accounts={accounts}
            selectedId={fromAccId}
            onSelect={setFromAccId}
            currency={cur}
            isOtherPersonAccount={isOtherPersonAccount}
            isOwnSavingsAccount={isOwnSavingsAccount}
          />
          <AccountSelectorField
            label="A qué cuenta entra (Destino)"
            accounts={accounts}
            selectedId={toAccId}
            onSelect={setToAccId}
            currency={cur}
            isOtherPersonAccount={isOtherPersonAccount}
            isOwnSavingsAccount={isOwnSavingsAccount}
          />
          <ListGroup>
            <FormRow label="Monto">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={transferAmount}
                onChangeText={setTransferAmount}
              />
            </FormRow>
            <FormRow label="Comisión">
              <FormInput
                placeholder="0.00 (Opcional)"
                keyboardType="decimal-pad"
                value={transferFee}
                onChangeText={setTransferFee}
              />
            </FormRow>
            <FormRow label="Nota">
              <FormInput
                placeholder="Ej. Pago tarjeta o transferencia"
                value={transferNote}
                onChangeText={setTransferNote}
              />
            </FormRow>
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Conectar banco */}
      {showUSBankModal ? (
        <BottomSheet
          visible={showUSBankModal && !showBankPickerModal}
          title="Agregar banco o cuenta"
          onClose={() => setShowUSBankModal(false)}
          footer={<Button label="Agregar cuenta" onPress={handleConnectDirectUSBank} />}
        >
          {allUserCurrencies.length > 1 ? (
            <>
              <FormLabel>Moneda</FormLabel>
              <ChipRow>
                {allUserCurrencies.map((code) => (
                  <Chip
                    key={code}
                    label={code}
                    active={newAccCurrency === code}
                    onPress={() => {
                      setNewAccCurrency(code);
                      const list = getBanksForCurrency(code);
                      if (list[0]) handleSelectUSBankTemplate(list[0], usBankAccountType);
                    }}
                  />
                ))}
              </ChipRow>
            </>
          ) : null}

          <ListGroup>
            <SettingRow
              title="Banco seleccionado"
              subtitle={selectedBankTemplate.institution}
              right={<ChevronDown size={18} color={c.textMuted} />}
              onPress={() => {
                setBankPickerMode('create');
                setBankSearch('');
                setShowBankPickerModal(true);
              }}
            />
          </ListGroup>

          <Segmented
            options={[
              { key: 'checking', label: 'Débito' },
              { key: 'savings', label: 'Ahorro' },
              { key: 'credit', label: 'Crédito' },
            ]}
            value={usBankAccountType}
            onChange={(t) => handleSelectUSBankTemplate(selectedBankTemplate, t)}
          />

          <Segmented
            options={[
              { key: 'mine', label: 'Es mía' },
              { key: 'other', label: 'Es de otra persona' },
            ]}
            value={usBankIsOtherPerson ? 'other' : 'mine'}
            onChange={(val) => {
              const isOther = val === 'other';
              setUsBankIsOtherPerson(isOther);
              if (isOther) setUsBankIncludeTotal(false);
            }}
          />

          <ListGroup>
            <FormRow label="Nombre">
              <FormInput value={usBankCustomName} onChangeText={setUsBankCustomName} />
            </FormRow>
            <FormRow label="Saldo">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={usBankBalance}
                onChangeText={setUsBankBalance}
              />
            </FormRow>
            {!isCashTemplate ? (
              <FormRow label="Últimos 4">
                <FormInput
                  placeholder={selectedBankTemplate.defaultMask}
                  keyboardType="number-pad"
                  maxLength={4}
                  value={usBankMask}
                  onChangeText={setUsBankMask}
                />
              </FormRow>
            ) : null}
            {usBankIsOtherPerson ? (
              <FormRow label="Dueño">
                <FormInput
                  placeholder="Ej. Mamá, Leo..."
                  value={usBankOwnerName}
                  onChangeText={setUsBankOwnerName}
                />
              </FormRow>
            ) : usBankAccountType !== 'credit' ? (
              <FormRow label="¿Quién lo guarda?" labelWidth={112}>
                <FormInput
                  placeholder="Yo, Papá, Primo…"
                  value={usBankHolderName}
                  onChangeText={setUsBankHolderName}
                />
              </FormRow>
            ) : null}
            {usBankAccountType === 'credit' ? (
              <>
                <FormRow label="Límite">
                  <FormInput
                    placeholder="Ej. 3000"
                    keyboardType="decimal-pad"
                    value={usBankCreditLimit}
                    onChangeText={setUsBankCreditLimit}
                  />
                </FormRow>
                <FormRow label="Corte">
                  <FormInput
                    placeholder="Día 1-31"
                    keyboardType="number-pad"
                    value={usBankClosingDay}
                    onChangeText={setUsBankClosingDay}
                  />
                </FormRow>
                <FormRow label="Pago">
                  <FormInput
                    placeholder="Día 1-31"
                    keyboardType="number-pad"
                    value={usBankDueDay}
                    onChangeText={setUsBankDueDay}
                  />
                </FormRow>
              </>
            ) : !usBankIsOtherPerson ? (
              <SettingRow
                title="Incluir en saldo disponible"
                right={
                  <Toggle
                    value={usBankIncludeTotal}
                    onChange={setUsBankIncludeTotal}
                    label="Incluir en saldo disponible"
                  />
                }
              />
            ) : null}
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Cuenta manual */}
      {showManualModal ? (
        <BottomSheet
          visible={showManualModal}
          title="Nueva cuenta manual"
          onClose={() => setShowManualModal(false)}
          footer={<Button label="Crear cuenta" onPress={handleCreateManualAccount} />}
        >
          <Segmented
            options={[
              { key: 'checking', label: 'Débito / Cash' },
              { key: 'savings', label: 'Ahorro' },
              { key: 'credit', label: 'Crédito' },
            ]}
            value={accountType}
            onChange={setAccountType}
          />
          <Segmented
            options={[
              { key: 'mine', label: 'Es mía' },
              { key: 'other', label: 'Es de otra persona' },
            ]}
            value={manualIsOtherPerson ? 'other' : 'mine'}
            onChange={(val) => {
              const isOther = val === 'other';
              setManualIsOtherPerson(isOther);
              if (isOther) setIncludeInTotal(false);
            }}
          />

          <ListGroup>
            <FormRow label="Nombre">
              <FormInput
                placeholder="Ej. Efectivo, Caja fuerte..."
                value={name}
                onChangeText={setName}
              />
            </FormRow>
            <FormRow label="Banco">
              <FormInput
                placeholder="Cuenta personal"
                value={institution}
                onChangeText={setInstitution}
              />
            </FormRow>
            <FormRow label="Saldo">
              <FormInput
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={balance}
                onChangeText={setBalance}
              />
            </FormRow>
            {manualIsOtherPerson ? (
              <FormRow label="Dueño">
                <FormInput
                  placeholder="Ej. Mamá, Leo..."
                  value={manualOwnerName}
                  onChangeText={setManualOwnerName}
                />
              </FormRow>
            ) : accountType !== 'credit' ? (
              <FormRow label="¿Quién lo guarda?" labelWidth={112}>
                <FormInput
                  placeholder="Yo, Papá, Primo…"
                  value={manualHolderName}
                  onChangeText={setManualHolderName}
                />
              </FormRow>
            ) : null}
            {accountType === 'credit' ? (
              <>
                <FormRow label="Límite">
                  <FormInput
                    placeholder="Ej. 3000"
                    keyboardType="decimal-pad"
                    value={creditLimit}
                    onChangeText={setCreditLimit}
                  />
                </FormRow>
                <FormRow label="Corte">
                  <FormInput
                    placeholder="Día 1-31"
                    keyboardType="number-pad"
                    value={closingDay}
                    onChangeText={setClosingDay}
                  />
                </FormRow>
                <FormRow label="Pago">
                  <FormInput
                    placeholder="Día 1-31"
                    keyboardType="number-pad"
                    value={dueDay}
                    onChangeText={setDueDay}
                  />
                </FormRow>
              </>
            ) : !manualIsOtherPerson ? (
              <SettingRow
                title="Incluir en saldo disponible"
                right={
                  <Toggle
                    value={includeInTotal}
                    onChange={setIncludeInTotal}
                    label="Incluir en saldo disponible"
                  />
                }
              />
            ) : null}
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Importar alertas / CSV / Captura */}
      <ImportMovementsSheet
        visible={showSmartImportModal}
        onClose={() => setShowSmartImportModal(false)}
        defaultAccountId={smartImportAccId}
      />

      {/* Hoja inferior: Reordenar cuentas */}
      {showReorderModal ? (
        <BottomSheet
          visible={showReorderModal}
          title="Ordenar mis cuentas"
          onClose={() => setShowReorderModal(false)}
        >
          {myActiveAccounts.length > 0 && mySavingsAccounts.length > 0 ? (
            <Segmented
              options={[
                { key: 'checking', label: 'Cuentas' },
                { key: 'savings', label: 'Ahorros' },
              ]}
              value={reorderGroup}
              onChange={setReorderGroup}
            />
          ) : null}
          <Text style={[T.caption, { color: c.textSecondary }]}>
            {reorderGroup === 'savings'
              ? 'Ordena tus cuentas de ahorro dentro del grupo Ahorros.'
              : 'La cuenta #1 será la principal predeterminada al registrar movimientos.'}
          </Text>
          <DraggableAccountList
            accounts={reorderGroup === 'savings' ? mySavingsAccounts : myActiveAccounts}
            onCommit={async (orderedIds) => {
              if (reorderGroup === 'savings') {
                await reorderAccounts([...myActiveAccounts.map((a) => a.id), ...orderedIds]);
              } else {
                await reorderAccounts([...orderedIds, ...mySavingsAccounts.map((a) => a.id)]);
              }
            }}
            isDark={isDark}
            onClose={() => setShowReorderModal(false)}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Selector de banco */}
      {showBankPickerModal ? (
        <BottomSheet
          visible={showBankPickerModal}
          title={`Bancos disponibles (${pickerCurrency})`}
          onClose={() => setShowBankPickerModal(false)}
        >
          <SearchField
            placeholder="Buscar banco o billetera"
            value={bankSearch}
            onChangeText={setBankSearch}
          />
          {availableBanks
            .filter(
              (b) =>
                !bankSearch.trim() ||
                b.institution.toLowerCase().includes(bankSearch.toLowerCase()) ||
                b.shortName.toLowerCase().includes(bankSearch.toLowerCase())
            )
            .map((bank) => {
              const isSel =
                bankPickerMode === 'edit'
                  ? bank.institution.toLowerCase() === editAccInstitution.toLowerCase()
                  : selectedBankTemplate.id === bank.id;
              return (
                <OptionRow
                  key={bank.id}
                  left={<IconTile letter={bank.shortName.charAt(0)} color={bank.color} />}
                  title={bank.institution}
                  selected={isSel}
                  right={isSel ? <Check size={18} color={c.primary} /> : undefined}
                  onPress={() => {
                    if (bankPickerMode === 'edit') {
                      setEditAccInstitution(bank.institution);
                      setEditAccColor(bank.color);
                      if (bank.id === 'efectivo') {
                        setEditAccMask('');
                      }
                    } else {
                      handleSelectUSBankTemplate(bank);
                    }
                    setShowBankPickerModal(false);
                  }}
                />
              );
            })}
        </BottomSheet>
      ) : null}
    </>
  );
}
