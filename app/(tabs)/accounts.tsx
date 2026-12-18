import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFinance } from '../../src/context/FinanceContext';
import {
  US_MAJOR_BANKS,
  USBankTemplate,
  getBanksForCurrency,
} from '../../src/services/plaidService';
import { AccountType, BankAccount } from '../../src/types/finance';
import { KeyboardSafeModal } from '../../src/components/KeyboardSafeModal';
import { AccountSelectorField } from '../../src/components/PickerModal';
import { DraggableAccountList } from '../../src/components/DraggableAccountList';
import { useTheme, ThemeColors, FONTS, MONEY_TEXT_STYLE } from '../../src/context/ThemeContext';
import { formatMoney } from '../../src/constants/currencies';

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
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const {
    accounts,
    includedTotalBalance,
    ownSavingsBalance,
    excludedTotalBalance,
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
    moveAccount,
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

  const scrollRef = useRef<any>(null);
  const [showReorderModal, setShowReorderModal] = useState(false);

  // Al cambiar y volver a esta pestaña, siempre volver al inicio (arriba del todo)
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const [showUSBankModal, setShowUSBankModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showSmartImportModal, setShowSmartImportModal] = useState(false);
  const [smartImportText, setSmartImportText] = useState('');
  const [smartImportAccId, setSmartImportAccId] = useState('');

  // Estado para agregar banco de EE. UU. (Wells Fargo, Chase, Truist, PayPal, Uber, etc.)
  const [selectedBankTemplate, setSelectedBankTemplate] = useState<USBankTemplate>(US_MAJOR_BANKS[0]);
  const [usBankAccountType, setUsBankAccountType] = useState<AccountType>('checking');
  const [usBankCustomName, setUsBankCustomName] = useState(US_MAJOR_BANKS[0].defaultCheckingName);
  const [usBankBalance, setUsBankBalance] = useState('');
  const [usBankMask, setUsBankMask] = useState('');
  const [usBankIncludeTotal, setUsBankIncludeTotal] = useState(true);
  const [usBankOwnerName, setUsBankOwnerName] = useState('');
  const [usBankCreditLimit, setUsBankCreditLimit] = useState('');
  const [usBankClosingDay, setUsBankClosingDay] = useState('');
  const [usBankDueDay, setUsBankDueDay] = useState('');

  // Estado para nueva cuenta manual o efectivo
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [balance, setBalance] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('checking');
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [manualOwnerName, setManualOwnerName] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [closingDay, setClosingDay] = useState('');
  const [dueDay, setDueDay] = useState('');

  // Modal para editar fechas de corte/pago y límite de una tarjeta existente
  const [editingCard, setEditingCard] = useState<BankAccount | null>(null);
  const [editLimit, setEditLimit] = useState('');
  const [editClosing, setEditClosing] = useState('');
  const [editDue, setEditDue] = useState('');

  // Modal para editar el saldo real, nombre, dueño y últimos 4 dígitos de cualquier cuenta
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccBalance, setEditAccBalance] = useState('');
  const [editAccMask, setEditAccMask] = useState('');
  const [editAccOwnerName, setEditAccOwnerName] = useState('');

  // Estado para transferir entre cuentas
  const [fromAccId, setFromAccId] = useState('');
  const [toAccId, setToAccId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferFee, setTransferFee] = useState('');
  const [transferNote, setTransferNote] = useState('');

  // Filtrar cuentas por la moneda/país activo para no mezclar bancos de otro país
  const currencyAccounts = useMemo(() => {
    return accounts.filter((a) => (a.currency || 'USD') === cur);
  }, [accounts, cur]);

  // 1. Cuentas mías de uso diario (checking, tarjetas de crédito, billeteras activas)
  const myActiveAccounts = useMemo(() => {
    return currencyAccounts.filter((a) => !isOtherPersonAccount(a) && !isOwnSavingsAccount(a));
  }, [currencyAccounts, isOtherPersonAccount, isOwnSavingsAccount]);

  // 2. Cuentas mías de ahorro (fondos guardados para metas o emergencias)
  const mySavingsAccounts = useMemo(() => {
    return currencyAccounts.filter((a) => !isOtherPersonAccount(a) && isOwnSavingsAccount(a));
  }, [currencyAccounts, isOtherPersonAccount, isOwnSavingsAccount]);

  // Todas mis cuentas para compatibilidad
  const myAccounts = useMemo(() => {
    return currencyAccounts.filter((a) => !isOtherPersonAccount(a));
  }, [currencyAccounts, isOtherPersonAccount]);

  // 3. Cuentas separadas de terceros o dinero ajeno exclusivamente
  const otherAccounts = useMemo(() => {
    return currencyAccounts.filter((a) => isOtherPersonAccount(a));
  }, [currencyAccounts, isOtherPersonAccount]);

  const separatedAccounts = useMemo(() => {
    return currencyAccounts.filter((a) => isOtherPersonAccount(a));
  }, [currencyAccounts, isOtherPersonAccount]);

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
    const parsedBal = parseFloat(usBankBalance) || 0;
    const finalName = usBankCustomName.trim() || selectedBankTemplate.defaultCheckingName;

    await connectCustomUSBank({
      name: finalName,
      institution: selectedBankTemplate.institution,
      mask: usBankMask.trim() || selectedBankTemplate.defaultMask,
      type: usBankAccountType,
      balance: parsedBal,
      currency: newAccCurrency || cur,
      includeInTotal: usBankAccountType === 'credit' ? false : usBankIncludeTotal,
      color: selectedBankTemplate.color,
      ownerName: usBankOwnerName.trim() || undefined,
      creditLimit: usBankAccountType === 'credit' ? parseFloat(usBankCreditLimit) || 0 : 0,
      closingDay: usBankAccountType === 'credit' ? parseInt(usBankClosingDay, 10) || 0 : 0,
      dueDay: usBankAccountType === 'credit' ? parseInt(usBankDueDay, 10) || 0 : 0,
    });

    setUsBankBalance('');
    setUsBankMask('');
    setUsBankOwnerName('');
    setUsBankCreditLimit('');
    setUsBankClosingDay('');
    setUsBankDueDay('');
    setShowUSBankModal(false);
  };

  const handleCreateManualAccount = async () => {
    const parsedBalance = parseFloat(balance) || 0;
    if (!name.trim()) return;

    await addManualAccount({
      name: name.trim(),
      institution: institution.trim() || 'Cuenta Personal',
      type: accountType,
      balance: parsedBalance,
      currency: cur,
      includeInTotal: accountType === 'credit' ? false : includeInTotal,
      color: accountType === 'credit' ? '#E11D48' : '#0284C7',
      ownerName: manualOwnerName.trim() || undefined,
      creditLimit: accountType === 'credit' ? parseFloat(creditLimit) || 0 : 0,
      closingDay: accountType === 'credit' ? parseInt(closingDay, 10) || 0 : 0,
      dueDay: accountType === 'credit' ? parseInt(dueDay, 10) || 0 : 0,
    });

    setName('');
    setInstitution('');
    setBalance('');
    setManualOwnerName('');
    setCreditLimit('');
    setClosingDay('');
    setDueDay('');
    setShowManualModal(false);
  };

  const handleSaveCreditCardSettings = async () => {
    if (!editingCard) return;
    await updateCreditCardDetails(
      editingCard.id,
      parseFloat(editLimit) || 0,
      parseInt(editClosing, 10) || 0,
      parseInt(editDue, 10) || 0
    );
    setEditingCard(null);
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
    const amt = parseFloat(transferAmount);
    const fee = parseFloat(transferFee) || 0;
    if (!amt || amt <= 0) return;
    if (fromAccId === toAccId) {
      Alert.alert('Error', 'Selecciona cuentas diferentes para origen y destino.');
      return;
    }

    await transferBetweenAccounts({
      fromAccountId: fromAccId,
      toAccountId: toAccId,
      amount: amt,
      fee,
      description: transferNote.trim() || undefined,
      date: new Date().toISOString().split('T')[0],
    });
    setShowTransferModal(false);
  };

  const renderAccountCard = (
    acc: BankAccount,
    index: number = 0,
    isMyAccountList: boolean = false,
    listLength: number = 1
  ) => {
    const isCredit = acc.type === 'credit';
    const limit = acc.creditLimit || 0;
    const used = Math.abs(acc.balance);
    const utilizationPct = limit > 0 ? (used / limit) * 100 : 0;
    const isFirst = isMyAccountList && index === 0;

    return (
      <View
        key={acc.id}
        style={[
          styles.accountCard,
          !acc.includeInTotal && styles.accountCardExcluded,
        ]}
      >
        <View style={styles.accountTopRow}>
          <View style={[styles.bankBadge, { backgroundColor: acc.color }]}>
            <Ionicons
              name={
                isCredit
                  ? 'card-outline'
                  : acc.institution.toLowerCase().includes('paypal')
                  ? 'logo-paypal'
                  : acc.institution.toLowerCase().includes('uber')
                  ? 'car-sport-outline'
                  : acc.isPlaidConnected
                  ? 'shield-checkmark-outline'
                  : 'wallet-outline'
              }
              size={20}
              color="#FFF"
            />
          </View>

          <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={styles.accountName} numberOfLines={1} ellipsizeMode="tail">{acc.name}</Text>
              {acc.mask && <Text style={styles.accountMask}>•••• {acc.mask}</Text>}
              {isFirst && (
                <View style={styles.primaryBadge}>
                  <Ionicons name="star" size={10} color="#065F46" />
                  <Text style={styles.primaryBadgeText}>Principal</Text>
                </View>
              )}
            </View>
            <Text style={styles.accountInstitution} numberOfLines={1} ellipsizeMode="tail">
              {acc.institution} •{' '}
              {isCredit
                ? 'Tarjeta de Crédito'
                : acc.type === 'savings'
                ? 'Savings / Ahorros'
                : 'Checking / Balance'}
            </Text>

            {/* Etiqueta de dueño del dinero cuando tiene ownerName o está separada */}
            {(acc.ownerName || (!acc.includeInTotal && !isCredit)) && (
              <TouchableOpacity
                style={styles.ownerBadgePill}
                onPress={() => {
                  setEditingAccount(acc);
                  setEditAccName(acc.name);
                  setEditAccBalance(String(acc.balance));
                  setEditAccMask(acc.mask || '');
                  setEditAccOwnerName(acc.ownerName || '');
                }}
              >
                <Ionicons name="person-outline" size={12} color={isDark ? '#E9D5FF' : '#7C3AED'} />
                <Text style={styles.ownerBadgeText} numberOfLines={1} ellipsizeMode="tail">
                  {acc.ownerName
                    ? (isOwnSavingsAccount(acc) ? `Mi Ahorro: ${acc.ownerName}` : `Dinero de: ${acc.ownerName}`)
                    : 'Asignar de quién es este dinero'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={{ alignItems: 'flex-end', minWidth: 70 }}>
            <Text style={styles.accountBalance} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(acc.balance, acc.currency || cur, true)}
            </Text>
            {isCredit && (
              <Text style={styles.creditSubTag} numberOfLines={1}>Saldo usado</Text>
            )}
          </View>
        </View>

        {/* Panel de Control de Tarjeta de Crédito (Corte, Pago y % Utilización FICO) */}
        {isCredit && (
          <View style={styles.creditBox}>
            <View style={styles.creditHeaderRow}>
              <Text style={styles.creditDatesText}>
                Corte (Closing):{' '}
                <Text style={styles.creditHighlight}>
                  {acc.closingDay ? `Día ${acc.closingDay}` : 'Sin definir'}
                </Text>{' '}
                • Pago (Due):{' '}
                <Text style={styles.creditHighlight}>
                  {acc.dueDay ? `Día ${acc.dueDay}` : 'Sin definir'}
                </Text>
              </Text>

              <TouchableOpacity
                style={styles.editCreditBtn}
                onPress={() => {
                  setEditingCard(acc);
                  setEditLimit(limit > 0 ? String(limit) : '');
                  setEditClosing(acc.closingDay ? String(acc.closingDay) : '');
                  setEditDue(acc.dueDay ? String(acc.dueDay) : '');
                }}
              >
                <Text style={styles.editCreditBtnText}>Editar Fechas/Límite</Text>
              </TouchableOpacity>
            </View>

            {limit > 0 && (
              <>
                <View style={styles.creditUtilRow}>
                  <Text style={styles.creditUtilLabel}>
                    Límite: ${limit.toLocaleString()} • Disponible: $
                    {Math.max(0, limit - used).toLocaleString()}
                  </Text>
                  <Text
                    style={[
                      styles.creditUtilPct,
                      {
                        color:
                          utilizationPct > 30
                            ? colors.danger
                            : utilizationPct > 10
                            ? colors.warning
                            : colors.primary,
                      },
                    ]}
                  >
                    Utilización: {utilizationPct.toFixed(1)}%{' '}
                    {utilizationPct <= 30 ? '(Óptimo FICO)' : '(Alto >30%)'}
                  </Text>
                </View>
                <View style={[styles.progressTrack, { position: 'relative' }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(utilizationPct, 100)}%`,
                        backgroundColor:
                          utilizationPct > 30
                            ? colors.danger
                            : utilizationPct > 10
                            ? colors.warning
                            : colors.primary,
                      },
                    ]}
                  />
                  {/* Marcas de referencia FICO: 10% y 30% */}
                  <View
                    style={{
                      position: 'absolute',
                      left: '10%',
                      top: 0,
                      bottom: 0,
                      width: 1.5,
                      backgroundColor: colors.textMuted,
                    }}
                  />
                  <View
                    style={{
                      position: 'absolute',
                      left: '30%',
                      top: 0,
                      bottom: 0,
                      width: 1.5,
                      backgroundColor: colors.text,
                    }}
                  />
                </View>
              </>
            )}
          </View>
        )}

        <View style={styles.accountFooter}>
          <View style={styles.switchRow}>
            <Switch
              value={acc.includeInTotal}
              onValueChange={() => toggleAccountIncludeInTotal(acc.id)}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={acc.includeInTotal ? colors.onPrimary : colors.textMuted}
            />
            <Text
              style={[
                styles.switchLabel,
                { color: acc.includeInTotal ? (isDark ? '#38BDF8' : '#0284C7') : (isDark ? '#C084FC' : '#7C3AED') },
              ]}
            >
              {acc.includeInTotal
                ? 'Incluida en mi Saldo Total'
                : `Separada${acc.ownerName ? ` (${acc.ownerName})` : ''}`}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {isMyAccountList && listLength > 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <TouchableOpacity
                  disabled={index === 0}
                  onPress={() => moveAccount(acc.id, 'up')}
                  style={[
                    styles.miniArrowBtn,
                    index === 0 && { opacity: 0.25 },
                  ]}
                  activeOpacity={0.6}
                >
                  <Ionicons name="arrow-up" size={13} color={isDark ? '#38BDF8' : '#0284C7'} />
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={index === listLength - 1}
                  onPress={() => moveAccount(acc.id, 'down')}
                  style={[
                    styles.miniArrowBtn,
                    index === listLength - 1 && { opacity: 0.25 },
                  ]}
                  activeOpacity={0.6}
                >
                  <Ionicons name="arrow-down" size={13} color={isDark ? '#38BDF8' : '#0284C7'} />
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: isDark ? '#1E293B' : '#E0F2FE',
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: isDark ? '#334155' : '#BAE6FD',
              }}
              onPress={() => {
                setEditingAccount(acc);
                setEditAccName(acc.name);
                setEditAccBalance(String(acc.balance));
                setEditAccMask(acc.mask || '');
                setEditAccOwnerName(acc.ownerName || '');
                setEditAccCurrency(acc.currency || cur);
              }}
            >
              <Ionicons name="create-outline" size={14} color={isDark ? '#38BDF8' : '#0284C7'} />
              <Text style={{ color: isDark ? '#38BDF8' : '#0284C7', fontSize: 11, fontWeight: '700' }}>
                Editar / Dueño
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => deleteAccount(acc.id)}>
              <Ionicons name="trash-outline" size={18} color="#64748B" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Resumen de separación de cuentas */}
        <View style={styles.summaryBanner}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel} numberOfLines={1}>DISPONIBLE</Text>
            <Text style={[styles.summaryIncludedValue, MONEY_TEXT_STYLE]} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(includedTotalBalance, cur, true)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel} numberOfLines={1}>MIS AHORROS</Text>
            <Text style={[styles.summaryIncludedValue, MONEY_TEXT_STYLE, { color: colors.primary }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(ownSavingsBalance, cur, true)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <TouchableOpacity
            style={styles.summaryCol}
            onPress={toggleHideOtherMoney}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Text style={styles.summaryLabel} numberOfLines={1}>DINERO AJENO</Text>
              <Ionicons
                name={hideOtherMoney ? 'eye-off-outline' : 'eye-outline'}
                size={12}
                color={colors.textMuted}
              />
            </View>
            <Text style={[styles.summaryExcludedValue, MONEY_TEXT_STYLE]} numberOfLines={1} adjustsFontSizeToFit>
              {hideOtherMoney
                ? '••••••'
                : formatMoney(otherPeopleTotalBalance, cur, true)}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Desglose individual de Cuentas Separadas / Dinero de otras personas */}
        {separatedAccounts.length > 0 && (
          <View style={styles.ownersBreakdownCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Ionicons name="people-circle-outline" size={18} color={colors.info} />
              <Text style={styles.ownersBreakdownTitle} numberOfLines={1} ellipsizeMode="tail">
                Control de dinero separado / Guardado por persona
              </Text>
            </View>
            {separatedAccounts.map((sepAcc) => (
              <View key={sepAcc.id} style={styles.ownerItemRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, marginRight: 8 }}>
                  <View style={[styles.ownerDot, { backgroundColor: sepAcc.color }]} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Ionicons name="person-outline" size={12} color={colors.textSecondary} />
                      <Text style={styles.ownerItemPerson} numberOfLines={1} ellipsizeMode="tail">
                        {sepAcc.ownerName?.trim() || 'Cuenta separada (Sin nombre)'}
                      </Text>
                    </View>
                    <Text style={styles.ownerItemSub} numberOfLines={1} ellipsizeMode="tail">
                      {sepAcc.name} • {sepAcc.institution}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setEditingAccount(sepAcc);
                    setEditAccName(sepAcc.name);
                    setEditAccBalance(String(sepAcc.balance));
                    setEditAccMask(sepAcc.mask || '');
                    setEditAccOwnerName(sepAcc.ownerName || '');
                  }}
                  style={{ alignItems: 'flex-end', minWidth: 70 }}
                >
                  <Text style={[styles.ownerItemAmount, MONEY_TEXT_STYLE]} numberOfLines={1} adjustsFontSizeToFit>
                    {hideOtherMoney
                      ? '••••••'
                      : formatMoney(sepAcc.balance, cur, true)}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Botones Principales: Agregar Cuenta, Pasar Dinero, Ordenar y Cuenta Manual */}
        <View style={{ gap: 8, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.plaidConnectBtn, { flex: 1 }]}
              onPress={() => {
                setNewAccCurrency(cur);
                const list = getBanksForCurrency(cur);
                handleSelectUSBankTemplate(list[0] || US_MAJOR_BANKS[0], 'checking');
                setUsBankOwnerName('');
                setUsBankBalance('');
                setUsBankIncludeTotal(true);
                setShowUSBankModal(true);
              }}
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.onPrimary} />
              <Text style={styles.plaidConnectBtnText} numberOfLines={1}>Agregar banco o cuenta</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.manualBtn}
              onPress={() => {
                setManualOwnerName('');
                setShowManualModal(true);
              }}
            >
              <Ionicons name="add-outline" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.transferBtn, { flex: 1 }]}
              onPress={openTransferModal}
            >
              <Ionicons name="swap-horizontal-outline" size={17} color={colors.primary} />
              <Text style={styles.transferBtnText} numberOfLines={1}>Pasar dinero</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.reorderBtn}
              onPress={() => setShowReorderModal(true)}
            >
              <Ionicons name="swap-vertical-outline" size={17} color={colors.info} />
              <Text style={styles.reorderBtnText} numberOfLines={1}>Ordenar ({myActiveAccounts.length})</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Botón: Escáner de Alertas Bancarias y CSV (Wells Fargo, Chase, Truist, PayPal, Uber) */}
        <TouchableOpacity
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 20,
            padding: 16,
            marginBottom: 24,
          }}
          onPress={() => {
            setSmartImportAccId(accounts[0]?.id || '');
            setShowSmartImportModal(true);
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="flash-outline" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 14, fontFamily: FONTS.bodyBold }}>
              Importar de Google Billetera / Alertas / CSV
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontFamily: FONTS.body, marginTop: 2 }}>
              Pega notificaciones de Google Billetera, Wells Fargo, Chase, Truist, PayPal o Uber.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        <Text style={styles.helperNote}>
          Administra tus cuentas bancarias y tarjetas. En cuentas separadas o de ahorro puedes destinar fondos sin que se mezclen con tu saldo disponible.
        </Text>

        {/* 1. Cuentas de Uso Diario / Balance Activo */}
        <View style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#94A3B8' : '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Mis Cuentas de Balance ({myActiveAccounts.length})
            </Text>
            {myActiveAccounts.length > 1 && (
              <TouchableOpacity
                onPress={() => setShowReorderModal(true)}
                style={styles.reorderPillHeader}
              >
                <Ionicons name="swap-vertical" size={13} color={isDark ? '#38BDF8' : '#0284C7'} />
                <Text style={styles.reorderPillHeaderText}>Reordenar</Text>
              </TouchableOpacity>
            )}
          </View>
          {myActiveAccounts.map((acc, idx) => renderAccountCard(acc, idx, true, myActiveAccounts.length))}
          {myActiveAccounts.length === 0 && (
            <Text style={{ color: isDark ? '#64748B' : '#94A3B8', fontSize: 12, fontStyle: 'italic', marginVertical: 8 }}>
              No tienes cuentas de uso diario configuradas.
            </Text>
          )}
        </View>

        {/* 2. Cuentas de Ahorro Propias (Apartadas por separado) */}
        {mySavingsAccounts.length > 0 && (
          <View style={{ marginTop: 4, marginBottom: 16 }}>
            <TouchableOpacity
              onPress={toggleHideSavings}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: isDark ? '#064E3B33' : '#ECFDF5',
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: isDark ? '#059669' : '#A7F3D0',
                marginBottom: 8,
              }}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="sparkles" size={16} color={isDark ? '#34D399' : '#059669'} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#6EE7B7' : '#065F46' }}>
                  Mis Cuentas de Ahorro ({mySavingsAccounts.length})
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: isDark ? '#A7F3D0' : '#047857' }}>
                  {formatMoney(ownSavingsBalance, cur, true)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons
                  name={hideSavings ? 'eye-off-outline' : 'eye-outline'}
                  size={16}
                  color={isDark ? '#34D399' : '#059669'}
                />
                <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#34D399' : '#059669' }}>
                  {hideSavings ? 'Oculto' : 'Visible'}
                </Text>
              </View>
            </TouchableOpacity>

            {!hideSavings && (
              <>
                <Text style={[styles.helperNote, { marginBottom: 8 }]}>
                  Dinero guardado y apartado para ahorros y metas. No se descuenta de tu saldo diario ni se mezcla con tus cuentas operativas.
                </Text>
                {mySavingsAccounts.map((acc, idx) => renderAccountCard(acc, idx, false, mySavingsAccounts.length))}
              </>
            )}
          </View>
        )}

        {/* Cuentas Separadas / Dinero de Terceros (Al fondo y con toggle para ocultar/mostrar) */}
        {otherAccounts.length > 0 && (
          <View style={{ marginTop: 8, marginBottom: 20 }}>
            <TouchableOpacity
              onPress={toggleHideOtherMoney}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: isDark ? '#1E1B4B' : '#F5F3FF',
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: isDark ? '#4338CA' : '#DDD6FE',
                marginBottom: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="people-outline" size={16} color={isDark ? '#A78BFA' : '#7C3AED'} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#C4B5FD' : '#6D28D9' }}>
                  Cuentas Separadas / Dinero Ajeno ({otherAccounts.length})
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons
                  name={hideOtherMoney ? 'eye-off-outline' : 'eye-outline'}
                  size={16}
                  color={isDark ? '#A78BFA' : '#7C3AED'}
                />
                <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#A78BFA' : '#7C3AED' }}>
                  {hideOtherMoney ? 'Oculto' : 'Visible'}
                </Text>
              </View>
            </TouchableOpacity>

            {!hideOtherMoney && otherAccounts.map((acc, idx) => renderAccountCard(acc, idx, false))}
          </View>
        )}
      </ScrollView>

      {/* Modal para Editar el Saldo Real, Nombre, Dueño y 4 Dígitos de cualquier Cuenta */}
      <KeyboardSafeModal
        visible={Boolean(editingAccount)}
        animationType="fade"
        onClose={() => setEditingAccount(null)}
      >
        <Text style={styles.modalTitle}>
          Editar Cuenta: {editingAccount?.institution}
        </Text>
        <Text style={styles.modalSub}>
          Actualiza el saldo actual en dólares, el nombre o indica de quién es este dinero si es una cuenta separada.
        </Text>

        <Text style={styles.inputLabel}>Nombre de la Cuenta</Text>
        <TextInput
          style={styles.input}
          value={editAccName}
          onChangeText={setEditAccName}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 2 }}>
            <Text style={styles.inputLabel}>
              {editingAccount?.type === 'credit'
                ? `Deuda Actual en Tarjeta (${editAccCurrency})`
                : `Saldo Actual (${editAccCurrency})`}
            </Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={editAccBalance}
              onChangeText={setEditAccBalance}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Últimos 4 dígitos</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              maxLength={4}
              value={editAccMask}
              onChangeText={setEditAccMask}
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>
          ¿De quién es este dinero? (Para cuentas separadas o dinero guardado)
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Mamá, Hermano, Pareja, Guardado para Juan..."
          placeholderTextColor={colors.textMuted}
          value={editAccOwnerName}
          onChangeText={setEditAccOwnerName}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
          {OWNER_QUICK_CHIPS.map((label) => {
            const isSelected = editAccOwnerName === label;
            return (
              <TouchableOpacity
                key={label}
                style={[
                  styles.chip,
                  isSelected && {
                    borderColor: colors.primary,
                    backgroundColor: colors.primary + '22',
                  },
                ]}
                onPress={() => setEditAccOwnerName(label)}
              >
                <Text
                  style={[
                    styles.chipText,
                    isSelected && {
                      color: colors.primary,
                      fontFamily: FONTS.bodyBold,
                    },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {allUserCurrencies.length > 1 && (
          <View style={{ marginTop: 10 }}>
            <Text style={styles.inputLabel}>Moneda de esta cuenta</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              {allUserCurrencies.map((cCode) => {
                const isSel = editAccCurrency === cCode;
                return (
                  <TouchableOpacity
                    key={cCode}
                    style={[
                      styles.chip,
                      isSel && { borderColor: colors.primary, backgroundColor: colors.primary + '22' },
                    ]}
                    onPress={() => setEditAccCurrency(cCode)}
                  >
                    <Text style={[styles.chipText, isSel && { color: colors.primary, fontFamily: FONTS.bodyBold }]}>
                      {cCode}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <TouchableOpacity
            style={[styles.closeModalBtn, { flex: 1, marginTop: 0 }]}
            onPress={() => setEditingAccount(null)}
          >
            <Text style={styles.closeModalBtnText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.realPlaidBtn, { flex: 1, marginBottom: 0 }]}
            onPress={async () => {
              if (editingAccount) {
                await updateAccountBalanceAndMask(
                  editingAccount.id,
                  editAccName || editingAccount.name,
                  parseFloat(editAccBalance) || 0,
                  editAccMask,
                  editAccOwnerName,
                  editAccCurrency
                );
                setEditingAccount(null);
              }
            }}
          >
            <Text style={styles.realPlaidBtnText}>Guardar Cambios</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal de Importación Inteligente de Alertas / SMS / CSV */}
      <KeyboardSafeModal
        visible={showSmartImportModal}
        animationType="slide"
        onClose={() => setShowSmartImportModal(false)}
      >
        <Text style={styles.modalTitle}>
          Importar alertas o CSV (Wells, Chase, Truist, PayPal, Uber)
        </Text>
        <Text style={styles.modalSub}>
          Pega aquí una o varias notificaciones/SMS de tu banco o filas CSV. La app detecta comercio, monto, ícono y cuenta automáticamente.
        </Text>

        <AccountSelectorField
          label="Cuenta por defecto (si la alerta no dice el banco)"
          accounts={accounts}
          selectedId={smartImportAccId}
          onSelect={setSmartImportAccId}
          currency={cur}
          isOtherPersonAccount={isOtherPersonAccount}
          isOwnSavingsAccount={isOwnSavingsAccount}
        />

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <Text style={styles.inputLabel}>Pega tus alertas o líneas CSV aquí:</Text>
          <TouchableOpacity
            onPress={() =>
              setSmartImportText(
                `Wells Fargo: Purchase of $42.50 at Walmart with card ending 3319\nChase: You made a $19.99 transaction with STEAM GAMES on card 4829\nPayPal: You sent $35.00 to Uber Eats`
              )
            }
          >
            <Text style={{ color: '#38BDF8', fontSize: 11, fontWeight: '700' }}>
              + Poner Ejemplo
            </Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={[styles.input, { height: 110, textAlignVertical: 'top', marginTop: 4 }]}
          placeholder={
            'Ejemplos:\n• Chase: You made a $24.50 transaction with AMAZON\n• PayPal: You paid $18.00 to UBER\n• O escribe rápido: "Walmart $38.20"'
          }
          placeholderTextColor="#64748B"
          multiline
          value={smartImportText}
          onChangeText={setSmartImportText}
        />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <TouchableOpacity
            style={[styles.closeModalBtn, { flex: 1, marginTop: 0 }]}
            onPress={() => setShowSmartImportModal(false)}
          >
            <Text style={styles.closeModalBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.realPlaidBtn, { flex: 1, marginBottom: 0 }]}
            onPress={async () => {
              const imported = await importBankMovementsText(
                smartImportText,
                smartImportAccId || accounts[0]?.id
              );
              if (imported > 0) {
                setSmartImportText('');
                setShowSmartImportModal(false);
                Alert.alert(
                  '✓ Movimientos Aplicados',
                  `Se procesaron ${imported} movimientos automáticamente y se actualizaron tus saldos.`
                );
              } else {
                Alert.alert(
                  'No se detectaron montos',
                  'Asegúrate de que el texto incluya el signo de dólar (ej. $25.00).'
                );
              }
            }}
          >
            <Text style={styles.realPlaidBtnText}>Procesar Gastos</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal para Configurar Corte, Pago y Límite de Tarjeta de Crédito */}
      <KeyboardSafeModal
        visible={Boolean(editingCard)}
        animationType="fade"
        onClose={() => setEditingCard(null)}
      >
        <Text style={styles.modalTitle}>
          Configurar Tarjeta: {editingCard?.name}
        </Text>
        <Text style={styles.modalSub}>
          En EE. UU. mantener el uso bajo el 30% antes del día de corte (Statement Closing Date) mejora tu puntaje de crédito (Credit Score).
        </Text>

        <Text style={styles.inputLabel}>Límite de Crédito Total ({cur})</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. 3000"
          placeholderTextColor="#64748B"
          keyboardType="decimal-pad"
          value={editLimit}
          onChangeText={setEditLimit}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Día de Corte (1-31)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. 18"
              placeholderTextColor="#64748B"
              keyboardType="number-pad"
              value={editClosing}
              onChangeText={setEditClosing}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Día Límite Pago (1-31)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. 15"
              placeholderTextColor="#64748B"
              keyboardType="number-pad"
              value={editDue}
              onChangeText={setEditDue}
            />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <TouchableOpacity
            style={[styles.closeModalBtn, { flex: 1, marginTop: 0 }]}
            onPress={() => setEditingCard(null)}
          >
            <Text style={styles.closeModalBtnText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.realPlaidBtn, { flex: 1, marginBottom: 0 }]}
            onPress={handleSaveCreditCardSettings}
          >
            <Text style={styles.realPlaidBtnText}>Guardar</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal para Transferir Dinero entre Cuentas con Comisión Opcional */}
      <KeyboardSafeModal
        visible={showTransferModal}
        animationType="slide"
        onClose={() => setShowTransferModal(false)}
      >
        <Text style={styles.modalTitle}>Pasar Dinero o Pagar Tarjeta</Text>
        <Text style={styles.modalSub}>
          Mueve saldo de una cuenta a otra (o paga tu tarjeta de crédito). Si te cobraron comisión, agrégala opcionalmente.
        </Text>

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
          label="A qué cuenta entra o qué tarjeta paga (Destino)"
          accounts={accounts}
          selectedId={toAccId}
          onSelect={setToAccId}
          currency={cur}
          isOtherPersonAccount={isOtherPersonAccount}
          isOwnSavingsAccount={isOwnSavingsAccount}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Monto a Pasar ({cur})</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={transferAmount}
              onChangeText={setTransferAmount}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Comisión (Opcional $)</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={transferFee}
              onChangeText={setTransferFee}
            />
          </View>
        </View>

        <Text style={styles.inputLabel}>Concepto / Nota (Opcional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Pago de tarjeta Chase, Zelle a Truist..."
          placeholderTextColor="#64748B"
          value={transferNote}
          onChangeText={setTransferNote}
        />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <TouchableOpacity
            style={[styles.closeModalBtn, { flex: 1, marginTop: 0 }]}
            onPress={() => setShowTransferModal(false)}
          >
            <Text style={styles.closeModalBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.realPlaidBtn, { flex: 1, marginBottom: 0 }]}
            onPress={handleExecuteTransfer}
          >
            <Text style={styles.realPlaidBtnText}>Transferir Ahora</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal Directo de Bancos de EE. UU. (Wells Fargo, Chase, Truist, PayPal, Uber, etc.) */}
      <KeyboardSafeModal
        visible={showUSBankModal}
        animationType="slide"
        onClose={() => setShowUSBankModal(false)}
      >
        <Text style={styles.modalTitle}>Agregar Banco o Cuenta</Text>
        <Text style={styles.modalSub}>
          Selecciona tu banco o billetera (Wells Fargo, Chase, Truist, PayPal, Uber, etc.) e ingresa tu saldo actual.
        </Text>

        {allUserCurrencies.length > 1 && (
          <View style={{ marginBottom: 8 }}>
            <Text style={styles.inputLabel}>Moneda de esta cuenta</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              {allUserCurrencies.map((cCode) => {
                const isSel = newAccCurrency === cCode;
                return (
                  <TouchableOpacity
                    key={cCode}
                    style={[
                      styles.chip,
                      isSel && { borderColor: '#10B981', backgroundColor: isDark ? '#064E3B' : '#ECFDF5' },
                    ]}
                    onPress={() => {
                      setNewAccCurrency(cCode);
                      const list = getBanksForCurrency(cCode);
                      if (list[0]) handleSelectUSBankTemplate(list[0]);
                    }}
                  >
                    <Text style={[styles.chipText, isSel && { color: isDark ? '#34D399' : '#065F46', fontWeight: '800' }]}>
                      {cCode}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <Text style={styles.inputLabel}>1. Selecciona tu Banco o Billetera ({newAccCurrency})</Text>
        <TouchableOpacity
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
            borderWidth: 1,
            borderColor: colors.cardBorder,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 12,
            marginBottom: 8,
          }}
          onPress={() => {
            setBankSearch('');
            setShowBankPickerModal(true);
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.usBankDot, { backgroundColor: selectedBankTemplate.color }]} />
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
              {selectedBankTemplate.institution}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={styles.inputLabel}>2. Tipo de Cuenta en {selectedBankTemplate.shortName}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
          <TouchableOpacity
            style={[
              styles.typeSelectBtn,
              usBankAccountType === 'checking' && styles.typeSelectBtnActive,
            ]}
            onPress={() => handleSelectUSBankTemplate(selectedBankTemplate, 'checking')}
          >
            <Text
              style={[
                styles.typeSelectText,
                usBankAccountType === 'checking' && styles.typeSelectTextActive,
              ]}
            >
              Checking / Balance
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeSelectBtn,
              usBankAccountType === 'savings' && styles.typeSelectBtnActive,
            ]}
            onPress={() => handleSelectUSBankTemplate(selectedBankTemplate, 'savings')}
          >
            <Text
              style={[
                styles.typeSelectText,
                usBankAccountType === 'savings' && styles.typeSelectTextActive,
              ]}
            >
              Savings (Ahorro)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeSelectBtn,
              usBankAccountType === 'credit' && styles.typeSelectBtnActive,
            ]}
            onPress={() => handleSelectUSBankTemplate(selectedBankTemplate, 'credit')}
          >
            <Text
              style={[
                styles.typeSelectText,
                usBankAccountType === 'credit' && styles.typeSelectTextActive,
              ]}
            >
              Tarjeta Crédito
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.inputLabel}>Nombre de la Cuenta</Text>
        <TextInput
          style={styles.input}
          value={usBankCustomName}
          onChangeText={setUsBankCustomName}
          placeholder="Ej. Wells Fargo Checking, PayPal, Uber Pro..."
          placeholderTextColor="#64748B"
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 2 }}>
            <Text style={styles.inputLabel}>
              {usBankAccountType === 'credit'
                ? `Deuda Usada Actual (${newAccCurrency})`
                : `Tu Saldo Actual (${newAccCurrency})`}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              value={usBankBalance}
              onChangeText={setUsBankBalance}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inputLabel}>Últimos 4 dígitos</Text>
            <TextInput
              style={styles.input}
              placeholder={selectedBankTemplate.defaultMask}
              placeholderTextColor="#64748B"
              keyboardType="number-pad"
              maxLength={4}
              value={usBankMask}
              onChangeText={setUsBankMask}
            />
          </View>
        </View>

        {usBankAccountType === 'credit' ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Límite ($)</Text>
              <TextInput
                style={styles.input}
                placeholder="3000"
                placeholderTextColor="#64748B"
                keyboardType="decimal-pad"
                value={usBankCreditLimit}
                onChangeText={setUsBankCreditLimit}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Día Corte</Text>
              <TextInput
                style={styles.input}
                placeholder="18"
                placeholderTextColor="#64748B"
                keyboardType="number-pad"
                value={usBankClosingDay}
                onChangeText={setUsBankClosingDay}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Día Pago</Text>
              <TextInput
                style={styles.input}
                placeholder="15"
                placeholderTextColor="#64748B"
                keyboardType="number-pad"
                value={usBankDueDay}
                onChangeText={setUsBankDueDay}
              />
            </View>
          </View>
        ) : (
          <>
            <View style={[styles.switchRow, { marginTop: 12, marginBottom: 4 }]}>
              <Switch
                value={usBankIncludeTotal}
                onValueChange={setUsBankIncludeTotal}
                trackColor={{ false: '#334155', true: '#0284C7' }}
              />
              <Text style={styles.switchLabel}>
                {usBankIncludeTotal
                  ? 'Sumar esta cuenta a mi Saldo Total'
                  : 'Cuenta Separada (No sumar a mi total)'}
              </Text>
            </View>

            <Text style={styles.inputLabel}>
              ¿De quién es este dinero? (Opcional: si guardas dinero de alguien más)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Mamá, Hermano, Pareja, Guardado..."
              placeholderTextColor="#64748B"
              value={usBankOwnerName}
              onChangeText={(txt) => {
                setUsBankOwnerName(txt);
                if (txt.trim() && txt !== 'Mío (Ahorro)') {
                  setUsBankIncludeTotal(false);
                }
              }}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
              {OWNER_QUICK_CHIPS.map((label) => (
                <TouchableOpacity
                  key={label}
                  style={[
                    styles.chip,
                    usBankOwnerName === label && {
                      borderColor: '#C084FC',
                      backgroundColor: '#3B0764',
                    },
                  ]}
                  onPress={() => {
                    setUsBankOwnerName(label);
                    if (label !== 'Mío (Ahorro)') {
                      setUsBankIncludeTotal(false);
                    }
                  }}
                >
                  <Text style={styles.chipText}>{label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <TouchableOpacity
          style={[
            styles.realPlaidBtn,
            { marginTop: 10, backgroundColor: selectedBankTemplate.color },
          ]}
          onPress={handleConnectDirectUSBank}
        >
          <Ionicons name="shield-checkmark-outline" size={18} color="#FFF" />
          <Text style={[styles.realPlaidBtnText, { color: '#FFF' }]}>
            Guardar Cuenta ({selectedBankTemplate.shortName})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.closeModalBtn}
          onPress={() => setShowUSBankModal(false)}
        >
          <Text style={styles.closeModalBtnText}>Cerrar</Text>
        </TouchableOpacity>
      </KeyboardSafeModal>

      {/* Modal para Agregar Cuenta Manual, Efectivo o Dinero Guardado de Otra Persona */}
      <KeyboardSafeModal
        visible={showManualModal}
        animationType="slide"
        onClose={() => setShowManualModal(false)}
      >
        <Text style={styles.modalTitle}>Nueva Cuenta Personal / Dinero Separado</Text>

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <TouchableOpacity
            style={[
              styles.typeSelectBtn,
              accountType === 'checking' && styles.typeSelectBtnActive,
            ]}
            onPress={() => setAccountType('checking')}
          >
            <Text style={styles.typeSelectText}>Checking / Efectivo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeSelectBtn,
              accountType === 'savings' && styles.typeSelectBtnActive,
            ]}
            onPress={() => setAccountType('savings')}
          >
            <Text style={styles.typeSelectText}>Ahorro / Guardado</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeSelectBtn,
              accountType === 'credit' && styles.typeSelectBtnActive,
            ]}
            onPress={() => setAccountType('credit')}
          >
            <Text style={styles.typeSelectText}>Tarjeta Crédito</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.inputLabel}>Nombre de la cuenta o apartado</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Dinero guardado Mamá, Efectivo Casa, PayPal..."
          placeholderTextColor="#64748B"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.inputLabel}>Banco, App o Lugar</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Wells Fargo, Chase, Truist, PayPal, Uber, Efectivo..."
          placeholderTextColor="#64748B"
          value={institution}
          onChangeText={setInstitution}
        />

        <Text style={styles.inputLabel}>
          {accountType === 'credit' ? `Deuda / Saldo usado actual (${cur})` : `Monto / Saldo Inicial (${cur})`}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor="#64748B"
          keyboardType="decimal-pad"
          value={balance}
          onChangeText={setBalance}
        />

        {accountType === 'credit' ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Límite Crédito ($)</Text>
              <TextInput
                style={styles.input}
                placeholder="3000"
                placeholderTextColor="#64748B"
                keyboardType="decimal-pad"
                value={creditLimit}
                onChangeText={setCreditLimit}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Día Corte</Text>
              <TextInput
                style={styles.input}
                placeholder="18"
                placeholderTextColor="#64748B"
                keyboardType="number-pad"
                value={closingDay}
                onChangeText={setClosingDay}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Día Pago</Text>
              <TextInput
                style={styles.input}
                placeholder="15"
                placeholderTextColor="#64748B"
                keyboardType="number-pad"
                value={dueDay}
                onChangeText={setDueDay}
              />
            </View>
          </View>
        ) : (
          <>
            <View style={[styles.switchRow, { marginTop: 12 }]}>
              <Switch
                value={includeInTotal}
                onValueChange={setIncludeInTotal}
                trackColor={{ false: '#334155', true: '#0284C7' }}
              />
              <Text style={styles.switchLabel}>
                {includeInTotal
                  ? 'Sumar esta cuenta a mi Saldo Total'
                  : 'Separada (No sumar a mi dinero total)'}
              </Text>
            </View>

            <Text style={styles.inputLabel}>
              ¿De quién es este dinero? (Ideal si guardas dinero que no es tuyo)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Mamá, Hermano, Familiar, Amigo..."
              placeholderTextColor="#64748B"
              value={manualOwnerName}
              onChangeText={(txt) => {
                setManualOwnerName(txt);
                if (txt.trim() && txt !== 'Mío (Ahorro)') {
                  setIncludeInTotal(false);
                }
              }}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
              {OWNER_QUICK_CHIPS.map((label) => (
                <TouchableOpacity
                  key={label}
                  style={[
                    styles.chip,
                    manualOwnerName === label && {
                      borderColor: '#C084FC',
                      backgroundColor: '#3B0764',
                    },
                  ]}
                  onPress={() => {
                    setManualOwnerName(label);
                    if (label !== 'Mío (Ahorro)') {
                      setIncludeInTotal(false);
                    }
                  }}
                >
                  <Text style={styles.chipText}>{label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
          <TouchableOpacity
            style={[styles.closeModalBtn, { flex: 1, marginTop: 0 }]}
            onPress={() => setShowManualModal(false)}
          >
            <Text style={styles.closeModalBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.realPlaidBtn, { flex: 1, marginBottom: 0 }]}
            onPress={handleCreateManualAccount}
          >
            <Text style={styles.realPlaidBtnText}>Guardar</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSafeModal>

      {/* Modal: Ordenar Mis Cuentas con Drag & Drop y Flechas */}
      <KeyboardSafeModal
        visible={showReorderModal}
        animationType="slide"
        onClose={() => setShowReorderModal(false)}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={styles.modalTitle}>Ordenar Mis Cuentas</Text>
          <TouchableOpacity onPress={() => setShowReorderModal(false)}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        <Text style={styles.modalSub}>
          Arrastra apretando y subiendo o bajando con el dedo (o usa las flechas). La cuenta en la posición #1 será la predeterminada al registrar nuevos gastos e ingresos.
        </Text>

        <DraggableAccountList
          accounts={myActiveAccounts}
          onCommit={reorderAccounts}
          colors={colors}
          isDark={isDark}
          onClose={() => setShowReorderModal(false)}
        />
      </KeyboardSafeModal>

      {/* Modal Selector Vertical de Bancos filtrados por País/Moneda */}
      <KeyboardSafeModal
        visible={showBankPickerModal}
        animationType="slide"
        onClose={() => setShowBankPickerModal(false)}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={styles.modalTitle}>Bancos disponibles ({cur})</Text>
          <TouchableOpacity onPress={() => setShowBankPickerModal(false)}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        <TextInput
          style={styles.input}
          placeholder="Buscar banco o billetera..."
          placeholderTextColor="#64748B"
          value={bankSearch}
          onChangeText={setBankSearch}
        />
        <ScrollView style={{ maxHeight: 360, marginTop: 6 }}>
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
                <TouchableOpacity
                  key={bank.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 12,
                    borderRadius: 12,
                    marginBottom: 6,
                    backgroundColor: isSel
                      ? (isDark ? '#064E3B44' : '#ECFDF5')
                      : (isDark ? '#1E293B' : '#F8FAFC'),
                    borderWidth: 1,
                    borderColor: isSel ? '#10B981' : colors.cardBorder,
                  }}
                  onPress={() => {
                    handleSelectUSBankTemplate(bank);
                    setShowBankPickerModal(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.usBankDot, { backgroundColor: bank.color, width: 14, height: 14, borderRadius: 7 }]} />
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                      {bank.institution}
                    </Text>
                  </View>
                  <Ionicons
                    name={isSel ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={isSel ? '#10B981' : colors.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
        </ScrollView>
      </KeyboardSafeModal>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scrollContent: { padding: 20, paddingBottom: 40 },
    summaryBanner: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 24,
    },
    summaryCol: { flex: 1, minWidth: 0 },
    summaryDivider: { width: 1, backgroundColor: colors.border, marginHorizontal: 10 },
    summaryLabel: { color: colors.textMuted, fontFamily: FONTS.bodyBold, fontSize: 11 },
    summaryIncludedValue: { color: colors.info, fontSize: 19, marginTop: 4 },
    summaryExcludedValue: { color: colors.warning, fontSize: 19, marginTop: 4 },
    ownersBreakdownCard: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 24,
    },
    ownersBreakdownTitle: {
      color: colors.text,
      fontFamily: FONTS.bodyBold,
      fontSize: 13,
      flex: 1,
    },
    ownerItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
      minHeight: 44,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    ownerDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    ownerItemPerson: {
      color: colors.text,
      fontFamily: FONTS.bodyBold,
      fontSize: 13,
    },
    ownerItemSub: {
      color: colors.textSecondary,
      fontFamily: FONTS.body,
      fontSize: 11,
    },
    ownerItemAmount: {
      color: colors.text,
      fontSize: 14,
    },
    ownerBadgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 4,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      marginTop: 5,
    },
    ownerBadgeText: {
      color: colors.textSecondary,
      fontFamily: FONTS.bodyBold,
      fontSize: 11,
    },
    topButtonsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    plaidConnectBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      minHeight: 44,
      paddingVertical: 12,
      borderRadius: 14,
    },
    plaidConnectBtnText: { color: colors.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 13 },
    transferBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.surfaceAlt,
      minHeight: 44,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    transferBtnText: { color: colors.primary, fontFamily: FONTS.bodyBold, fontSize: 13 },
    manualBtn: {
      width: 46,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reorderBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.surfaceAlt,
      minHeight: 44,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reorderBtnText: {
      color: colors.info,
      fontFamily: FONTS.bodyBold,
      fontSize: 13,
    },
    reorderPillHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 10,
      minHeight: 36,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reorderPillHeaderText: {
      color: colors.info,
      fontSize: 11,
      fontFamily: FONTS.bodyBold,
    },
    primaryBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.primary,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
    },
    primaryBadgeText: {
      color: colors.onPrimary,
      fontSize: 10,
      fontFamily: FONTS.bodyBold,
    },
    miniArrowBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    reorderModalItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 12,
      minHeight: 54,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reorderModalItemPrimary: {
      borderColor: colors.primary,
      backgroundColor: colors.primary + '1A',
    },
    reorderPosCircle: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reorderPosText: {
      fontSize: 11,
      fontFamily: FONTS.bodyBold,
      color: colors.text,
    },
    bankBadgeSmall: {
      width: 30,
      height: 30,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reorderAccName: {
      color: colors.text,
      fontSize: 14,
      fontFamily: FONTS.bodyBold,
    },
    reorderAccSub: {
      color: colors.textMuted,
      fontSize: 11,
      fontFamily: FONTS.body,
      marginTop: 2,
    },
    primaryBadgeMini: {
      backgroundColor: colors.primary,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    primaryBadgeMiniText: {
      color: colors.onPrimary,
      fontSize: 9,
      fontFamily: FONTS.bodyBold,
    },
    reorderArrowActionBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    fullWidthPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      minHeight: 44,
      paddingVertical: 14,
      borderRadius: 14,
      marginTop: 10,
    },
    fullWidthPrimaryBtnText: {
      color: colors.onPrimary,
      fontFamily: FONTS.bodyBold,
      fontSize: 14,
    },
    helperNote: {
      color: colors.textMuted,
      fontFamily: FONTS.body,
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 24,
    },
    accountCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    accountCardExcluded: {
      opacity: 0.95,
      borderColor: colors.warning,
      borderStyle: 'dashed',
    },
    accountTopRow: { flexDirection: 'row', alignItems: 'center' },
    bankBadge: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    accountName: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 16 },
    accountMask: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 12 },
    accountInstitution: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 12, marginTop: 2 },
    accountBalance: { color: colors.text, fontSize: 18, ...MONEY_TEXT_STYLE },
    creditSubTag: { color: colors.danger, fontFamily: FONTS.bodySemi, fontSize: 10 },
    creditBox: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      padding: 12,
      marginTop: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    creditHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    creditDatesText: { color: colors.textSecondary, fontFamily: FONTS.body, fontSize: 11 },
    creditHighlight: { color: colors.info, fontFamily: FONTS.bodyBold },
    editCreditBtn: {
      backgroundColor: colors.surface,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    editCreditBtnText: { color: colors.info, fontSize: 11, fontFamily: FONTS.bodyBold },
    creditUtilRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 5,
    },
    creditUtilLabel: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 11 },
    creditUtilPct: { fontSize: 11, fontFamily: FONTS.bodyBold },
    progressTrack: {
      height: 6,
      backgroundColor: colors.surface,
      borderRadius: 999,
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: 999 },
    accountFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 12,
      paddingTop: 10,
    },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
    switchLabel: { color: colors.textSecondary, fontFamily: FONTS.bodySemi, fontSize: 12, flexShrink: 1 },
    typeSelectBtn: {
      flex: 1,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    typeSelectBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    typeSelectText: { color: colors.text, fontSize: 12, fontFamily: FONTS.bodyBold },
    typeSelectTextActive: { color: colors.onPrimary, fontFamily: FONTS.bodyBold },
    usBankPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
      minHeight: 44,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1.5,
      marginRight: 8,
    },
    usBankDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    usBankPillText: {
      color: colors.text,
      fontSize: 13,
      fontFamily: FONTS.bodyBold,
    },
    modalTitle: { color: colors.text, fontFamily: FONTS.bodyBold, fontSize: 19, marginBottom: 6 },
    modalSub: { color: colors.textMuted, fontFamily: FONTS.body, fontSize: 12, lineHeight: 18, marginBottom: 12 },
    realPlaidBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      minHeight: 44,
      paddingVertical: 12,
      borderRadius: 14,
      marginBottom: 14,
    },
    realPlaidBtnText: { color: colors.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 13 },
    closeModalBtn: {
      marginTop: 8,
      minHeight: 44,
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    closeModalBtnText: { color: colors.textSecondary, fontFamily: FONTS.bodyBold },
    inputLabel: { color: colors.textMuted, fontFamily: FONTS.bodySemi, fontSize: 12, marginTop: 8, marginBottom: 4 },
    input: {
      backgroundColor: colors.surfaceAlt,
      color: colors.text,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      minHeight: 44,
      fontFamily: FONTS.body,
      fontSize: 14,
    },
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
    chipText: { color: colors.text, fontSize: 12, fontFamily: FONTS.bodySemi },
  });
