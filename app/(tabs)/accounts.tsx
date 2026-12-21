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
  Eye,
  EyeOff,
  PiggyBank,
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
  const { colors, isDark } = useTheme();
  const { c } = useUI();
  const { hidden, mask } = usePrivacy();
  const {
    accounts,
    includedTotalBalance,
    ownSavingsBalance,
    otherPeopleTotalBalance,
    hideOtherMoney,
    toggleHideOtherMoney,
    hideSavings,
    toggleHideSavings,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    toggleAccountIncludeInTotal,
    connectCustomUSBank,
    updateAccountBalanceAndMask,
    addManualAccount,
    updateCreditCardDetails,
    transferBetweenAccounts,
    importBankMovementsText,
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
  const availableBanks = useMemo(() => getBanksForCurrency(newAccCurrency), [newAccCurrency]);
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
  const [smartImportText, setSmartImportText] = useState('');
  const [smartImportAccId, setSmartImportAccId] = useState('');

  const [selectedBankTemplate, setSelectedBankTemplate] = useState<USBankTemplate>(US_MAJOR_BANKS[0]);
  const [usBankAccountType, setUsBankAccountType] = useState<AccountType>('checking');
  const [usBankCustomName, setUsBankCustomName] = useState(US_MAJOR_BANKS[0].defaultCheckingName);
  const [usBankBalance, setUsBankBalance] = useState('');
  const [usBankMask, setUsBankMask] = useState('');
  const [usBankIncludeTotal, setUsBankIncludeTotal] = useState(true);
  const [usBankOwnerName, setUsBankOwnerName] = useState('');
  const [usBankIsOtherPerson, setUsBankIsOtherPerson] = useState(false);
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
  const [creditLimit, setCreditLimit] = useState('');
  const [closingDay, setClosingDay] = useState('');
  const [dueDay, setDueDay] = useState('');

  const [editingCard, setEditingCard] = useState<BankAccount | null>(null);
  const [editLimit, setEditLimit] = useState('');
  const [editClosing, setEditClosing] = useState('');
  const [editDue, setEditDue] = useState('');

  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccBalance, setEditAccBalance] = useState('');
  const [editAccMask, setEditAccMask] = useState('');
  const [editAccOwnerName, setEditAccOwnerName] = useState('');
  const [editAccIsOtherPerson, setEditAccIsOtherPerson] = useState(false);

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

  const handleConnectDirectUSBank = async () => {
    const targetCur = newAccCurrency || cur;
    const parsedBal = parseMoneyInput(usBankBalance, targetCur);
    const finalName = usBankCustomName.trim() || selectedBankTemplate.defaultCheckingName;

    await connectCustomUSBank({
      name: finalName,
      institution: selectedBankTemplate.institution,
      mask: usBankMask.trim() || selectedBankTemplate.defaultMask,
      type: usBankAccountType,
      balance: parsedBal,
      currency: targetCur,
      includeInTotal: usBankIsOtherPerson ? false : usBankAccountType === 'credit' ? false : usBankIncludeTotal,
      color: selectedBankTemplate.color,
      ownerName: usBankIsOtherPerson ? usBankOwnerName.trim() || undefined : usBankOwnerName.trim() || undefined,
      isOtherPerson: usBankIsOtherPerson,
      creditLimit: usBankAccountType === 'credit' ? parseMoneyInput(usBankCreditLimit, targetCur) : 0,
      closingDay: usBankAccountType === 'credit' ? parseInt(usBankClosingDay, 10) || 0 : 0,
      dueDay: usBankAccountType === 'credit' ? parseInt(usBankDueDay, 10) || 0 : 0,
    });

    setUsBankBalance('');
    setUsBankMask('');
    setUsBankOwnerName('');
    setUsBankIsOtherPerson(false);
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
      creditLimit: accountType === 'credit' ? parseMoneyInput(creditLimit, cur) : 0,
      closingDay: accountType === 'credit' ? parseInt(closingDay, 10) || 0 : 0,
      dueDay: accountType === 'credit' ? parseInt(dueDay, 10) || 0 : 0,
    });

    setName('');
    setInstitution('');
    setBalance('');
    setManualOwnerName('');
    setManualIsOtherPerson(false);
    setCreditLimit('');
    setClosingDay('');
    setDueDay('');
    setShowManualModal(false);
    hapticSuccess();
  };

  const handleSaveCreditCardSettings = async () => {
    if (!editingCard) return;
    await updateCreditCardDetails(
      editingCard.id,
      parseMoneyInput(editLimit, editingCard.currency || cur),
      parseInt(editClosing, 10) || 0,
      parseInt(editDue, 10) || 0
    );
    setEditingCard(null);
    hapticSuccess();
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

  const openEditAccount = (acc: BankAccount) => {
    setEditingAccount(acc);
    setEditAccName(acc.name);
    setEditAccBalance(String(acc.balance));
    setEditAccMask(acc.mask || '');
    setEditAccOwnerName(acc.ownerName || '');
    setEditAccIsOtherPerson(isOtherPersonAccount(acc));
    setEditAccCurrency(acc.currency || cur);
  };

  const ownDisplayAccounts = useMemo(
    () => [...myActiveAccounts, ...mySavingsAccounts],
    [myActiveAccounts, mySavingsAccounts]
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
                onPress={() => setShowReorderModal(true)}
              />
              <IconButton
                icon={Plus}
                label="Agregar cuenta"
                variant="primary"
                onPress={() => {
                  setNewAccCurrency(cur);
                  const list = getBanksForCurrency(cur);
                  handleSelectUSBankTemplate(list[0] || US_MAJOR_BANKS[0], 'checking');
                  setUsBankOwnerName('');
                  setUsBankBalance('');
                  setUsBankIncludeTotal(true);
                  setShowUSBankModal(true);
                }}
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

        <Section header={<Overline>Cuentas</Overline>}>
          {ownDisplayAccounts.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="Sin cuentas registradas"
              text="Agrega tu banco, tarjeta o efectivo para empezar."
              actionLabel="Agregar cuenta"
              onAction={() => setShowUSBankModal(true)}
            />
          ) : (
            <ListGroup>
              {ownDisplayAccounts.map((acc, idx) => {
                const isFirst = idx === 0 && !isOwnSavingsAccount(acc);
                const isSav = isOwnSavingsAccount(acc);
                const sub = isSav
                  ? `Ahorro · ${acc.institution}`
                  : acc.mask
                  ? `•• ${acc.mask} · ${acc.institution}`
                  : acc.institution;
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
                    subtitle={sub}
                    subtitleAccessory={isFirst ? <Badge label="PRINCIPAL" /> : undefined}
                    right={
                      <Amount
                        formatted={isSav && hideSavings ? '••••' : mask(formatMoney(acc.balance, cur, true))}
                      />
                    }
                    onPress={() => openEditAccount(acc)}
                  />
                );
              })}
            </ListGroup>
          )}
        </Section>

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
                  onPress={() => {
                    setEditingCard(card);
                    setEditLimit(card.creditLimit ? String(card.creditLimit) : '');
                    setEditClosing(card.closingDay ? String(card.closingDay) : '');
                    setEditDue(card.dueDay ? String(card.dueDay) : '');
                  }}
                />
              );
            })}
          </Section>
        ) : null}

        {mySavingsAccounts.length > 0 ? (
          <ListGroup>
            <SettingRow
              icon={PiggyBank}
              tone="primary"
              title="Mis cuentas de ahorro"
              subtitle={`${pluralCount(mySavingsAccounts.length, 'cuenta', 'cuentas')} · ${mask(formatMoneyWhole(ownSavingsBalance, cur))}`}
              right={
                <Toggle
                  value={!hideSavings}
                  onChange={() => toggleHideSavings()}
                  label="Mostrar ahorros"
                />
              }
            />
          </ListGroup>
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
          title="Importar de Google Billetera / Alertas / CSV"
          subtitle="Pega notificaciones de Wells Fargo, Chase, Truist, PayPal o Uber."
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
          onPress={() => {
            setManualOwnerName('');
            setShowManualModal(true);
          }}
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
            {otherPeopleAccounts.map((sep) => (
              <ListRow
                key={sep.id}
                left={<IconTile letter={(sep.ownerName || sep.name).charAt(0).toUpperCase()} color={sep.color} />}
                title={sep.ownerName?.trim() || 'Cuenta separada'}
                subtitle={`${sep.name} · ${sep.institution}`}
                right={<Amount formatted={hideOtherMoney ? '••••' : mask(formatMoney(sep.balance, cur, true))} />}
                onPress={() => {
                  setShowOtherMoneySheet(false);
                  openEditAccount(sep);
                }}
              />
            ))}
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Editar cuenta */}
      {editingAccount ? (
        <BottomSheet
          visible={Boolean(editingAccount)}
          title={`Editar: ${editingAccount.name}`}
          onClose={() => setEditingAccount(null)}
          footer={
            <Row gap={S.tileGap}>
              <Button
                label="Eliminar"
                icon={Trash2}
                variant="danger"
                onPress={() => {
                  const target = editingAccount;
                  Alert.alert(
                    'Eliminar cuenta',
                    `¿Seguro que deseas eliminar "${target.name}"?`,
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      {
                        text: 'Eliminar',
                        style: 'destructive',
                        onPress: async () => {
                          await deleteAccount(target.id);
                          setEditingAccount(null);
                        },
                      },
                    ]
                  );
                }}
              />
              <Button
                label="Guardar"
                icon={Check}
                flex
                onPress={async () => {
                  await updateAccountBalanceAndMask(
                    editingAccount.id,
                    editAccName || editingAccount.name,
                    parseMoneyInput(editAccBalance, editAccCurrency || cur),
                    editAccMask,
                    editAccOwnerName,
                    editAccCurrency,
                    editAccIsOtherPerson
                  );
                  setEditingAccount(null);
                }}
              />
            </Row>
          }
        >
          <Segmented
            options={[
              { key: 'mine', label: 'Es mía' },
              { key: 'other', label: 'Es de otra persona' },
            ]}
            value={editAccIsOtherPerson ? 'other' : 'mine'}
            onChange={(val) => {
              const isOther = val === 'other';
              setEditAccIsOtherPerson(isOther);
              if (!isOther && isOtherPersonAccount({ ...editingAccount, ownerName: editAccOwnerName, isOtherPerson: undefined })) {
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
                keyboardType="decimal-pad"
                value={editAccBalance}
                onChangeText={setEditAccBalance}
              />
            </FormRow>
            <FormRow label="Últimos 4">
              <FormInput
                placeholder="Ej. 4829"
                keyboardType="number-pad"
                maxLength={4}
                value={editAccMask}
                onChangeText={setEditAccMask}
              />
            </FormRow>
            {editAccIsOtherPerson ? (
              <FormRow label="Dueño">
                <FormInput
                  placeholder="Ej. Mamá, Leo..."
                  value={editAccOwnerName}
                  onChangeText={setEditAccOwnerName}
                />
              </FormRow>
            ) : (
              <SettingRow
                title="Incluir en saldo disponible"
                right={
                  <Toggle
                    value={editingAccount.includeInTotal}
                    onChange={() => toggleAccountIncludeInTotal(editingAccount.id)}
                    label="Incluir en saldo disponible"
                  />
                }
              />
            )}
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

          {allUserCurrencies.length > 1 ? (
            <>
              <FormLabel>Moneda de esta cuenta</FormLabel>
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

          {editingAccount.type === 'credit' ? (
            <Button
              label="Configurar corte y límite de crédito"
              variant="secondary"
              onPress={() => {
                const cObj = editingAccount;
                setEditingAccount(null);
                setEditingCard(cObj);
                setEditLimit(cObj.creditLimit ? String(cObj.creditLimit) : '');
                setEditClosing(cObj.closingDay ? String(cObj.closingDay) : '');
                setEditDue(cObj.dueDay ? String(cObj.dueDay) : '');
              }}
            />
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Configurar tarjeta de crédito */}
      {editingCard ? (
        <BottomSheet
          visible={Boolean(editingCard)}
          title={`Tarjeta: ${editingCard.name}`}
          onClose={() => setEditingCard(null)}
          footer={<Button label="Guardar tarjeta" onPress={handleSaveCreditCardSettings} />}
        >
          <Text style={[T.caption, { color: c.textSecondary }]}>
            Mantener el uso debajo del 10% o 30% antes del día de corte mejora tu historial crediticio.
          </Text>
          <ListGroup>
            <FormRow label="Límite">
              <FormInput
                placeholder="Ej. 3000"
                keyboardType="decimal-pad"
                value={editLimit}
                onChangeText={setEditLimit}
              />
            </FormRow>
            <FormRow label="Corte">
              <FormInput
                placeholder="Día 1-31"
                keyboardType="number-pad"
                value={editClosing}
                onChangeText={setEditClosing}
              />
            </FormRow>
            <FormRow label="Pago">
              <FormInput
                placeholder="Día 1-31"
                keyboardType="number-pad"
                value={editDue}
                onChangeText={setEditDue}
              />
            </FormRow>
          </ListGroup>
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
          visible={showUSBankModal}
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
            <FormRow label="Últimos 4">
              <FormInput
                placeholder={selectedBankTemplate.defaultMask}
                keyboardType="number-pad"
                maxLength={4}
                value={usBankMask}
                onChangeText={setUsBankMask}
              />
            </FormRow>
            {usBankIsOtherPerson ? (
              <FormRow label="Dueño">
                <FormInput
                  placeholder="Ej. Mamá, Leo..."
                  value={usBankOwnerName}
                  onChangeText={setUsBankOwnerName}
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

      {/* Hoja inferior: Importar alertas / CSV */}
      {showSmartImportModal ? (
        <BottomSheet
          visible={showSmartImportModal}
          title="Importar alertas o CSV"
          onClose={() => setShowSmartImportModal(false)}
          footer={
            <Button
              label="Importar movimientos"
              onPress={async () => {
                const imported = await importBankMovementsText(
                  smartImportText,
                  smartImportAccId || accounts[0]?.id
                );
                if (imported > 0) {
                  setSmartImportText('');
                  setShowSmartImportModal(false);
                  Alert.alert(
                    'Movimientos aplicados',
                    `Se importaron ${imported} movimiento(s) y se actualizaron tus cuentas.`
                  );
                } else {
                  Alert.alert(
                    'No se detectaron montos',
                    'Pega un texto con monto (ej. "Walmart $38.20").'
                  );
                }
              }}
            />
          }
        >
          <AccountSelectorField
            label="Cuenta por defecto"
            accounts={accounts}
            selectedId={smartImportAccId}
            onSelect={setSmartImportAccId}
            currency={cur}
            isOtherPersonAccount={isOtherPersonAccount}
            isOwnSavingsAccount={isOwnSavingsAccount}
          />
          <Button
            label="Poner ejemplo"
            variant="secondary"
            onPress={() =>
              setSmartImportText(
                'Wells Fargo: Purchase of $42.50 at Walmart with card ending 3319\nChase: You made a $19.99 transaction with STEAM GAMES on card 4829\nPayPal: You sent $35.00 to Uber Eats'
              )
            }
          />
          <Card>
            <FormInput
              multiline
              placeholder="Pega tus alertas SMS o líneas CSV aquí..."
              value={smartImportText}
              onChangeText={setSmartImportText}
            />
          </Card>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Reordenar cuentas */}
      {showReorderModal ? (
        <BottomSheet
          visible={showReorderModal}
          title="Ordenar mis cuentas"
          onClose={() => setShowReorderModal(false)}
        >
          <Text style={[T.caption, { color: c.textSecondary }]}>
            La cuenta #1 será la principal predeterminada al registrar movimientos.
          </Text>
          <DraggableAccountList
            accounts={myActiveAccounts}
            onCommit={reorderAccounts}
            colors={colors}
            isDark={isDark}
            onClose={() => setShowReorderModal(false)}
          />
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Selector de banco */}
      {showBankPickerModal ? (
        <BottomSheet
          visible={showBankPickerModal}
          title={`Bancos disponibles (${cur})`}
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
              const isSel = selectedBankTemplate.id === bank.id;
              return (
                <OptionRow
                  key={bank.id}
                  left={<IconTile letter={bank.shortName.charAt(0)} color={bank.color} />}
                  title={bank.institution}
                  selected={isSel}
                  right={isSel ? <Check size={18} color={c.primary} /> : undefined}
                  onPress={() => {
                    handleSelectUSBankTemplate(bank);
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
