import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import {
  AccountType,
  BankAccount,
  Category,
  CategoryBreakdown,
  GoalContribution,
  InstallmentDebt,
  LoanPayment,
  LoanRecord,
  MonthlyBudgetItem,
  RecurringItem,
  SavingsGoal,
  Transaction,
  UserProfile,
  SecuritySettings,
} from '../types/finance';
import {
  addDaysToDate,
  calculateNextCycleDate,
  getDb,
  seedDefaultCategoriesOnly,
} from '../db/database';
import { syncRecurringNotifications, syncAllNotifications, scheduleDailyExpenseReminder } from '../services/notificationService';
import { matchAccountForAlert, parseBankAlertsOrCsv } from '../services/bankAutoImportService';
import { hapticSuccess } from '../utils/haptics';
import { localDateKey, localMonthKey } from '../utils/dates';
import { computeSharedPersonShares, roundMoney2, splitAmountEqually, splitSharedNames } from '../utils/sharedLoans';
import { InstallmentPaymentLogEntry, InstallmentViewPrefs } from '../utils/installmentDates';
import { awardXp, clearXpEvents, getCachedXpEvents, importXpEvents } from '../game/engine';
import type { XpEvent } from '../game/rules';
import { isGoogleAvailable } from '../services/googleAuth';
import { autoDriveBackupIfDue } from '../services/googleDrive';
import { withXp } from '../services/useGoogleAccount';

export interface AppBackupPayload {
  version: number;
  exportedAt: string;
  accounts: BankAccount[];
  categories: Category[];
  transactions: Transaction[];
  recurringItems: RecurringItem[];
  monthlyBudgets?: MonthlyBudgetItem[];
  savingsGoals?: SavingsGoal[];
  goalContributions?: GoalContribution[];
  loans?: LoanRecord[];
  loanPayments?: LoanPayment[];
  installmentDebts?: InstallmentDebt[];
  xpEvents?: XpEvent[];
}

export interface TransferParams {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  fee?: number;
  description?: string;
  date: string;
  loanId?: string;
}

export interface InterAccountLoanParams {
  sourceAccountId: string;
  destAccountId: string;
  amount: number;
  date?: string;
  dueDate?: string;
  note?: string;
}

export interface AccountUpdateChanges {
  name: string;
  institution?: string;
  type?: AccountType;
  mask?: string;
  balance: number;
  currency?: string;
  includeInTotal?: boolean;
  isOtherPerson?: boolean;
  ownerName?: string;
  holderName?: string;
  color?: string;
  creditLimit?: number;
  closingDay?: number;
  dueDay?: number;
  isPrimary?: boolean;
}

interface FinanceContextType {
  loading: boolean;
  accounts: BankAccount[];
  categories: Category[];
  transactions: Transaction[];
  recurringItems: RecurringItem[];
  monthlyBudgets: MonthlyBudgetItem[];
  savingsGoals: SavingsGoal[];
  goalContributions: GoalContribution[];
  loans: LoanRecord[];
  loanPayments: LoanPayment[];
  installmentDebts: InstallmentDebt[];
  installmentPaymentLog: InstallmentPaymentLogEntry[];
  installmentsView: InstallmentViewPrefs;
  updateInstallmentsView: (prefs: InstallmentViewPrefs) => Promise<void>;
  lastDriveBackupAt: string | null;
  recordDriveBackupTimestamp: () => Promise<void>;
  accountMap: Map<string, BankAccount>;
  categoryMap: Map<string, Category>;
  includedTotalBalance: number;
  ownSavingsBalance: number;
  excludedTotalBalance: number;
  otherPeopleTotalBalance: number;
  netWorthBalance: number;
  hideOtherMoney: boolean;
  toggleHideOtherMoney: () => Promise<void>;
  hideSavings: boolean;
  toggleHideSavings: () => Promise<void>;
  isOtherPersonAccount: (account: BankAccount) => boolean;
  isOwnSavingsAccount: (account: BankAccount) => boolean;
  // Cuentas y Tarjetas de Crédito
  toggleAccountIncludeInTotal: (accountId: string) => Promise<void>;
  addManualAccount: (account: Omit<BankAccount, 'id' | 'isPlaidConnected'>) => Promise<void>;
  connectCustomUSBank: (account: Omit<BankAccount, 'id' | 'isPlaidConnected'>) => Promise<void>;
  updateAccount: (accountId: string, changes: AccountUpdateChanges) => Promise<void>;
  updateAccountBalanceAndMask: (
    accountId: string,
    newName: string,
    newBalance: number,
    newMask?: string,
    newOwnerName?: string,
    newCurrency?: string,
    newIsOtherPerson?: boolean,
    newHolderName?: string
  ) => Promise<void>;
  updateCreditCardDetails: (
    accountId: string,
    creditLimit: number,
    closingDay: number,
    dueDay: number
  ) => Promise<void>;
  deleteAccount: (accountId: string) => Promise<void>;
  reorderAccounts: (orderedAccountIds: string[]) => Promise<void>;
  moveAccount: (accountId: string, direction: 'up' | 'down') => Promise<void>;
  // Categorías (Separadas en Ajustes)
  addCategory: (category: Omit<Category, 'id' | 'isCustom'>) => Promise<void>;
  updateCategory: (
    categoryId: string,
    updates: { name: string; color: string; icon: string }
  ) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  // Presupuestos Mensuales (Apartado Independiente)
  addMonthlyBudget: (budget: Omit<MonthlyBudgetItem, 'id' | 'manualSpent'>) => Promise<void>;
  updateMonthlyBudget: (budget: MonthlyBudgetItem) => Promise<void>;
  addManualSpendToBudget: (budgetId: string, extraAmount: number) => Promise<void>;
  deleteMonthlyBudget: (budgetId: string) => Promise<void>;
  getBudgetSpentAmount: (budget: MonthlyBudgetItem) => number;
  // Metas de Ahorro (Savings Goals)
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => Promise<void>;
  updateSavingsGoal: (goalId: string, updates: Omit<SavingsGoal, 'id'>) => Promise<void>;
  updateSavingsGoalAmount: (goalId: string, deltaAmount: number) => Promise<void>;
  deleteSavingsGoal: (goalId: string) => Promise<(() => Promise<void>) | undefined>;
  // Préstamos y Deudas (Me deben / Yo debo)
  addLoanRecord: (loan: Omit<LoanRecord, 'id' | 'paidAmount' | 'isSettled'>) => Promise<void>;
  updateLoanRecord: (
    loanId: string,
    updates: {
      personName: string;
      direction: LoanRecord['direction'];
      totalAmount: number;
      paidAmount?: number;
      fee?: number;
      category?: string;
      notes?: string;
      date: string;
      dueDate?: string;
      accountId?: string;
      isSettled?: boolean;
    }
  ) => Promise<void>;
  registerLoanPayment: (
    loanId: string,
    paymentAmount: number,
    fromAccountId?: string,
    fee?: number,
    date?: string,
    note?: string
  ) => Promise<void>;
  splitLoanByPerson: (loanId: string) => Promise<void>;
  createInterAccountLoan: (params: InterAccountLoanParams) => Promise<void>;
  deleteLoanRecord: (
    loanId: string,
    deleteLinkedTransactions?: boolean
  ) => Promise<(() => Promise<void>) | undefined>;
  clearSettledLoans: (loanIds?: string[]) => Promise<void>;
  // Rastreador de Cuotas / Deudas (Affirm, Klarna, Afterpay, Tarjetas) + Bola de Nieve / Avalancha
  addInstallmentDebt: (debt: Omit<InstallmentDebt, 'id'>) => Promise<void>;
  updateInstallmentDebt: (
    debtId: string,
    updates: {
      title: string;
      platform: string;
      totalAmount: number;
      remainingBalance: number;
      minimumPayment: number;
      interestRate: number;
      dueDates: string;
      installmentsTotal: number;
      installmentsPaid: number;
      color: string;
      icon: string;
      frequency?: 'monthly' | 'biweekly' | 'weekly';
      firstDueDate?: string;
      reminderDaysBefore?: number;
      accountId?: string;
    }
  ) => Promise<void>;
  registerInstallmentPayment: (
    debtId: string,
    paymentAmount: number,
    fromAccountId?: string,
    date?: string
  ) => Promise<void>;
  deleteInstallmentDebt: (debtId: string) => Promise<(() => Promise<void>) | undefined>;
  // Transacciones y Transferencias (Incluye Gastos Hormiga)
  addTransaction: (tx: Omit<Transaction, 'id' | 'isFromPlaid'>) => Promise<void>;
  updateTransaction: (
    txId: string,
    updated: {
      accountId: string;
      toAccountId?: string;
      categoryId: string;
      type: Transaction['type'];
      amount: number;
      fee?: number;
      description: string;
      date: string;
      isAntExpense?: boolean;
      remitCountry?: string;
      remitRate?: number;
    }
  ) => Promise<void>;
  importBankMovementsText: (rawText: string, defaultAccountId?: string) => Promise<number>;
  transferBetweenAccounts: (params: TransferParams) => Promise<void>;
  deleteTransaction: (txId: string) => Promise<(() => Promise<void>) | undefined>;
  // Recurrentes, Suscripciones Compartidas y Recordatorios en Android
  addRecurringItem: (item: Omit<RecurringItem, 'id' | 'active'>) => Promise<void>;
  updateRecurringItem: (
    recurringId: string,
    updates: {
      title: string;
      amount: number;
      type: 'expense' | 'income';
      categoryId: string;
      accountId: string;
      frequency: RecurringItem['frequency'];
      nextDueDate: string;
      reminderDaysBefore?: number;
      notes?: string;
    }
  ) => Promise<void>;
  updateRecurringReminderDays: (recurringId: string, reminderDaysBefore: number) => Promise<void>;
  toggleRecurringReimbursed: (recurringId: string) => Promise<void>;
  updateRecurringSharing: (
    recurringId: string,
    params: {
      isShared: boolean;
      sharedWithNames?: string;
      sharedPeopleCount?: number;
      myShareAmount?: number;
    }
  ) => Promise<void>;
  confirmRecurringItem: (recurringId: string, customAmount?: number, customFee?: number) => Promise<void>;
  postponeRecurringItem: (recurringId: string, daysToPostpone: number) => Promise<void>;
  postponeRecurringToDate: (recurringId: string, nextDate: string) => Promise<void>;
  skipRecurringCycle: (recurringId: string) => Promise<void>;
  deleteRecurringItem: (recurringId: string) => Promise<(() => Promise<void>) | undefined>;
  // Gráficas
  getCategoryBreakdown: (type: 'expense' | 'income', accountFilterId?: string, yearMonthFilter?: string) => CategoryBreakdown[];
  // Perfil de Usuario, Seguridad y Onboarding
  userProfile: UserProfile;
  securitySettings: SecuritySettings;
  biometricUnlock: boolean;
  privacyMode: boolean;
  lastMonthSummary: string;
  hasCompletedOnboarding: boolean;
  welcomeSeen: boolean;
  updateUserProfile: (profile: Partial<UserProfile>) => Promise<void>;
  updateSecuritySettings: (settings: Partial<SecuritySettings>) => Promise<void>;
  setBiometricUnlock: (enabled: boolean) => Promise<void>;
  setPrivacyMode: (enabled: boolean) => Promise<void>;
  markMonthSummaryShown: (yearMonth: string) => Promise<void>;
  setHasCompletedOnboarding: (completed: boolean) => Promise<void>;
  markWelcomeSeen: () => Promise<void>;
  loginUser: (name: string, email: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  // Respaldo, Google Drive y Reinicio
  isDriveConnected: boolean;
  driveEmail: string;
  connectGoogleDrive: (email?: string) => Promise<void>;
  disconnectGoogleDrive: () => Promise<void>;
  autoDriveBackupEnabled: boolean;
  toggleAutoDriveBackup: (enabled: boolean) => Promise<void>;
  performSilentBackup: () => Promise<void>;
  resetToZero: () => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => Promise<void>;
  refreshAll: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

const DEFAULT_USER_PROFILE: UserProfile = {
  name: '',
  email: '',
  phone: '',
  currency: 'USD',
  accountType: 'Personal',
  isLogged: false,
  avatarColor: '#10B981',
};

const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  pinEnabled: false,
  pinCode: '',
  requirePinOnOpen: false,
  biometricEnabled: false,
};

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recurringItems, setRecurringItems] = useState<RecurringItem[]>([]);
  const [monthlyBudgets, setMonthlyBudgets] = useState<MonthlyBudgetItem[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [goalContributions, setGoalContributions] = useState<GoalContribution[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [loanPayments, setLoanPayments] = useState<LoanPayment[]>([]);
  const [installmentDebts, setInstallmentDebts] = useState<InstallmentDebt[]>([]);
  const [installmentPaymentLog, setInstallmentPaymentLog] = useState<InstallmentPaymentLogEntry[]>([]);
  const [installmentsView, setInstallmentsView] = useState<InstallmentViewPrefs>({
    platformFilter: 'ALL',
    sortBy: 'date',
  });
  const [lastDriveBackupAt, setLastDriveBackupAtState] = useState<string | null>(null);
  const [isDriveConnected, setIsDriveConnected] = useState(false);
  const [driveEmail, setDriveEmail] = useState('');
  const [autoDriveBackupEnabled, setAutoDriveBackupEnabled] = useState(true);
  const [hideOtherMoney, setHideOtherMoney] = useState(false);
  const [hideSavings, setHideSavings] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(DEFAULT_SECURITY_SETTINGS);
  const [biometricUnlock, setBiometricUnlockState] = useState(false);
  const [privacyMode, setPrivacyModeState] = useState(false);
  const [lastMonthSummary, setLastMonthSummaryState] = useState('');
  const [hasCompletedOnboarding, setHasCompletedOnboardingState] = useState(true);
  const [welcomeSeen, setWelcomeSeenState] = useState(false);
  const confirmingRecIdsRef = useRef(new Set<string>());

  const refreshAll = useCallback(async () => {
    try {
      const db = await getDb();

      // Una sola consulta para todas las configuraciones de app_settings
      const settingsRows = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key, value FROM app_settings'
      );
      const settingsMap = new Map(settingsRows.map((r) => [r.key, r.value]));

      const savedDriveBackup = settingsMap.get('last_drive_backup_at');
      if (savedDriveBackup) {
        setLastDriveBackupAtState(savedDriveBackup);
      }

      const savedDriveEmail = settingsMap.get('drive_email');
      if (savedDriveEmail) {
        setDriveEmail(savedDriveEmail);
      }

      const savedDriveConn = settingsMap.get('drive_connected');
      if (savedDriveConn !== undefined) {
        setIsDriveConnected(savedDriveConn === '1');
      } else {
        setIsDriveConnected(Boolean(savedDriveEmail));
      }

      const savedAutoBackup = settingsMap.get('auto_drive_backup_enabled');
      if (savedAutoBackup !== undefined) {
        setAutoDriveBackupEnabled(savedAutoBackup === '1');
      }

      const savedHideMoney = settingsMap.get('hide_separated_money');
      if (savedHideMoney !== undefined) {
        setHideOtherMoney(savedHideMoney === '1');
      }

      const savedHideSavings = settingsMap.get('hide_savings');
      if (savedHideSavings !== undefined) {
        setHideSavings(savedHideSavings === '1');
      }

      const profileRaw = settingsMap.get('user_profile');
      if (profileRaw) {
        try {
          const parsedProfile = JSON.parse(profileRaw);
          setUserProfile(parsedProfile);
          if (parsedProfile.dailyReminderEnabled) {
            const parts = (parsedProfile.dailyReminderTime || '20:00').split(':').map(Number);
            const h = Number.isFinite(parts[0]) ? parts[0] : 20;
            const m = Number.isFinite(parts[1]) ? parts[1] : 0;
            scheduleDailyExpenseReminder(h, m).catch(() => {});
          }
        } catch {}
      }

      const securityRaw = settingsMap.get('security_settings');
      if (securityRaw) {
        try {
          setSecuritySettings(JSON.parse(securityRaw));
        } catch {}
      }

      const bioRaw = settingsMap.get('biometric_unlock');
      if (bioRaw !== undefined) {
        setBiometricUnlockState(bioRaw === '1');
      }

      const privacyRaw = settingsMap.get('privacy_mode');
      if (privacyRaw !== undefined) {
        setPrivacyModeState(privacyRaw === '1');
      }

      const lastSummaryRaw = settingsMap.get('last_month_summary');
      if (lastSummaryRaw !== undefined) {
        setLastMonthSummaryState(lastSummaryRaw);
      }

      const onboardingRaw = settingsMap.get('has_completed_onboarding');

      const welcomeRaw = settingsMap.get('welcome_seen');
      setWelcomeSeenState(welcomeRaw === '1' || welcomeRaw === 'true');

      const installmentsViewRaw = settingsMap.get('installments_view');
      if (installmentsViewRaw) {
        try {
          const parsedView = JSON.parse(installmentsViewRaw);
          if (parsedView && typeof parsedView === 'object') {
            setInstallmentsView({
              platformFilter: typeof parsedView.platformFilter === 'string' ? parsedView.platformFilter : 'ALL',
              sortBy:
                parsedView.sortBy === 'platform' ||
                parsedView.sortBy === 'installment' ||
                parsedView.sortBy === 'remaining'
                  ? parsedView.sortBy
                  : 'date',
            });
          }
        } catch {}
      }

      const instPayLogRaw = settingsMap.get('installment_payment_log');
      if (instPayLogRaw) {
        try {
          const parsedLog = JSON.parse(instPayLogRaw);
          if (Array.isArray(parsedLog)) {
            setInstallmentPaymentLog(parsedLog);
          }
        } catch {}
      } else {
        setInstallmentPaymentLog([]);
      }

      // Aplicar transacciones programadas cuya fecha ya llegó (date <= hoy)
      const todayStr = localDateKey();
      const duePendingTx = await db.getAllAsync<any>(
        'SELECT * FROM transactions WHERE is_applied = 0 AND date <= ?',
        [todayStr]
      );
      for (const ptx of duePendingTx) {
        const feeVal = Number(ptx.fee || 0);
        const amt = Number(ptx.amount || 0);
        const accRow = await db.getFirstAsync<{ type: string }>(
          'SELECT type FROM accounts WHERE id = ?',
          [ptx.account_id]
        );
        const isCreditCard = accRow?.type === 'credit';

        if (ptx.type === 'transfer' && ptx.to_account_id) {
          const toAccRow = await db.getFirstAsync<{ type: string }>(
            'SELECT type FROM accounts WHERE id = ?',
            [ptx.to_account_id]
          );
          await db.runAsync('UPDATE accounts SET balance = balance - ? WHERE id = ?', [
            amt + feeVal,
            ptx.account_id,
          ]);
          if (toAccRow?.type === 'credit') {
            await db.runAsync('UPDATE accounts SET balance = MAX(0, balance - ?) WHERE id = ?', [
              amt,
              ptx.to_account_id,
            ]);
          } else {
            await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
              amt,
              ptx.to_account_id,
            ]);
          }
        } else if (ptx.type === 'income') {
          const netIncome = amt - feeVal;
          const delta = isCreditCard ? -netIncome : netIncome;
          await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
            delta,
            ptx.account_id,
          ]);
        } else if (ptx.type === 'expense') {
          const totalOut = amt + feeVal;
          const delta = isCreditCard ? totalOut : -totalOut;
          await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
            delta,
            ptx.account_id,
          ]);
        }
        await db.runAsync('UPDATE transactions SET is_applied = 1 WHERE id = ?', [ptx.id]);
      }

      const rawAccounts = await db.getAllAsync<any>('SELECT * FROM accounts ORDER BY sort_order ASC, rowid ASC');
      setHasCompletedOnboardingState(
        onboardingRaw !== undefined
          ? onboardingRaw === '1' || onboardingRaw === 'true'
          : rawAccounts.length > 0
      );
      const mappedAccounts: BankAccount[] = rawAccounts.map((r) => ({
        id: r.id,
        name: r.name,
        institution: r.institution,
        mask: r.mask ?? undefined,
        type: r.type,
        balance: Number(r.balance),
        currency: r.currency,
        includeInTotal: Boolean(r.include_in_total),
        isPlaidConnected: Boolean(r.is_plaid_connected),
        plaidAccountId: r.plaid_account_id ?? undefined,
        plaidItemId: r.plaid_item_id ?? undefined,
        color: r.color,
        lastSyncedAt: r.last_synced_at ?? undefined,
        ownerName: r.owner_name ?? undefined,
        isOtherPerson:
          r.is_other_person !== null && r.is_other_person !== undefined
            ? Boolean(r.is_other_person)
            : undefined,
        holderName: r.holder_name ?? undefined,
        creditLimit: Number(r.credit_limit || 0),
        closingDay: Number(r.closing_day || 0),
        dueDay: Number(r.due_day || 0),
        sortOrder: Number(r.sort_order ?? 0),
      }));
      setAccounts(mappedAccounts);

      const rawCategories = await db.getAllAsync<any>('SELECT * FROM categories ORDER BY name ASC');
      setCategories(
        rawCategories.map((c) => ({
          id: c.id,
          name: c.name,
          type: c.type,
          color: c.color,
          icon: c.icon,
          isCustom: Boolean(c.is_custom),
        }))
      );

      const rawBudgets = await db.getAllAsync<any>('SELECT * FROM monthly_budgets ORDER BY rowid DESC');
      setMonthlyBudgets(
        rawBudgets.map((b) => ({
          id: b.id,
          title: b.title,
          limitAmount: Number(b.limit_amount),
          categoryId: b.category_id ?? undefined,
          manualSpent: Number(b.manual_spent || 0),
          color: b.color,
          icon: b.icon,
        }))
      );

      const rawGoals = await db.getAllAsync<any>('SELECT * FROM savings_goals ORDER BY rowid DESC');
      setSavingsGoals(
        rawGoals.map((g) => ({
          id: g.id,
          title: g.title,
          targetAmount: Number(g.target_amount),
          savedAmount: Number(g.saved_amount || 0),
          color: g.color,
          icon: g.icon,
          deadline: g.deadline ?? undefined,
          targetDate: g.target_date ?? g.deadline ?? undefined,
        }))
      );

      const rawGoalContrib = await db.getAllAsync<any>('SELECT * FROM goal_contributions ORDER BY date DESC, rowid DESC');
      setGoalContributions(
        rawGoalContrib.map((gc) => ({
          id: gc.id,
          goalId: gc.goal_id,
          amount: Number(gc.amount || 0),
          date: gc.date,
        }))
      );

      const rawLoans = await db.getAllAsync<any>('SELECT * FROM loans ORDER BY is_settled ASC, rowid DESC');
      const mappedLoans: LoanRecord[] = rawLoans.map((l) => ({
        id: l.id,
        personName: l.person_name,
        direction: l.direction,
        totalAmount: Number(l.total_amount),
        paidAmount: Number(l.paid_amount || 0),
        fee: Number(l.fee || 0),
        category: l.category ?? undefined,
        notes: l.notes ?? undefined,
        date: l.date,
        dueDate: l.due_date ?? undefined,
        isSettled: Boolean(l.is_settled),
        accountId: l.account_id ?? undefined,
        sourceAccountId: l.source_account_id ?? undefined,
      }));
      setLoans(mappedLoans);

      const rawLoanPayments = await db.getAllAsync<any>('SELECT * FROM loan_payments ORDER BY date DESC, rowid DESC');
      setLoanPayments(
        rawLoanPayments.map((lp) => ({
          id: lp.id,
          loanId: lp.loan_id,
          amount: Number(lp.amount || 0),
          date: lp.date,
          accountId: lp.account_id ?? undefined,
          note: lp.note ?? undefined,
        }))
      );

      const rawDebts = await db.getAllAsync<any>('SELECT * FROM installment_debts ORDER BY rowid DESC');
      const mappedDebts: InstallmentDebt[] = rawDebts.map((d) => ({
        id: d.id,
        title: d.title,
        platform: d.platform,
        totalAmount: Number(d.total_amount),
        remainingBalance: Number(d.remaining_balance),
        minimumPayment: Number(d.minimum_payment || 0),
        interestRate: Number(d.interest_rate || 0),
        dueDates: d.due_dates || 'Mensual',
        installmentsTotal: Number(d.installments_total || 4),
        installmentsPaid: Number(d.installments_paid || 0),
        color: d.color || '#38BDF8',
        icon: d.icon || 'card-outline',
        frequency: d.frequency || 'monthly',
        firstDueDate: d.first_due_date ?? undefined,
        reminderDaysBefore: d.reminder_days ? Number(d.reminder_days) : 1,
        accountId: d.account_id ?? undefined,
      }));
      setInstallmentDebts(mappedDebts);

      const rawTx = await db.getAllAsync<any>(
        'SELECT * FROM transactions ORDER BY date DESC, rowid DESC'
      );
      setTransactions(
        rawTx.map((t) => ({
          id: t.id,
          accountId: t.account_id,
          toAccountId: t.to_account_id ?? undefined,
          categoryId: t.category_id,
          type: t.type,
          amount: Number(t.amount),
          fee: Number(t.fee || 0),
          description: t.description,
          merchantName: t.merchant_name ?? undefined,
          date: t.date,
          isFromPlaid: Boolean(t.is_from_plaid),
          plaidTransactionId: t.plaid_transaction_id ?? undefined,
          recurringId: t.recurring_id ?? undefined,
          isAntExpense: Boolean(t.is_ant_expense),
          isApplied: t.is_applied !== undefined ? Boolean(t.is_applied) : true,
          remitCountry: t.remit_country ?? undefined,
          remitRate:
            t.remit_rate !== null && t.remit_rate !== undefined
              ? Number(t.remit_rate)
              : undefined,
          loanId: t.loan_id ?? undefined,
        }))
      );

      const rawRec = await db.getAllAsync<any>(
        'SELECT * FROM recurring_items WHERE active = 1 ORDER BY next_due_date ASC'
      );
      const mappedRec: RecurringItem[] = rawRec.map((r) => ({
        id: r.id,
        title: r.title,
        amount: Number(r.amount),
        type: r.type,
        categoryId: r.category_id,
        accountId: r.account_id,
        frequency: r.frequency,
        nextDueDate: r.next_due_date,
        postponedUntil: r.postponed_until ?? undefined,
        reminderDaysBefore: r.reminder_days !== undefined ? Number(r.reminder_days) : 1,
        active: Boolean(r.active),
        notes: r.notes ?? undefined,
        isShared: Boolean(r.is_shared),
        sharedWithNames: r.shared_with_names ?? undefined,
        sharedPeopleCount: Number(r.shared_people_count || 1),
        myShareAmount: r.my_share_amount !== undefined && r.my_share_amount !== null ? Number(r.my_share_amount) : undefined,
        reimbursedThisCycle: Boolean(r.reimbursed_this_cycle),
      }));
      setRecurringItems(mappedRec);

      // Programar notificaciones locales en Android para recurrentes, cuotas, préstamos y tarjetas
      syncAllNotifications(mappedRec, mappedDebts, mappedLoans, mappedAccounts).catch(() => {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const recordDriveBackupTimestamp = async () => {
    const nowIso = new Date().toISOString();
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_drive_backup_at', ?)",
      [nowIso]
    );
    setLastDriveBackupAtState(nowIso);
  };

  const toggleHideOtherMoney = async () => {
    const nextVal = !hideOtherMoney;
    setHideOtherMoney(nextVal);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('hide_separated_money', ?)",
      [nextVal ? '1' : '0']
    );
  };

  const toggleHideSavings = async () => {
    const nextVal = !hideSavings;
    setHideSavings(nextVal);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('hide_savings', ?)",
      [nextVal ? '1' : '0']
    );
  };

  const normalizeOwnerText = (text: string): string =>
    text
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  // Helper para identificar si una cuenta pertenece a otra persona
  const isOtherPersonAccount = useCallback(
    (account: BankAccount): boolean => {
      if (account.isOtherPerson !== undefined) {
        return account.isOtherPerson;
      }
      if (!account.ownerName || !account.ownerName.trim()) return false;
      const clean = normalizeOwnerText(account.ownerName);
      const ownWords = ['yo', 'mio', 'mi dinero', 'personal', 'propio', 'me', 'propia', 'mia', 'mio (ahorro)'];
      const userClean = userProfile.name ? normalizeOwnerText(userProfile.name) : '';
      if (userClean && clean === userClean) return false;
      return !ownWords.includes(clean);
    },
    [userProfile.name]
  );

  // Helper para saber si una cuenta corresponde a Ahorro Propio (solo si no está incluida en el saldo total y es savings o marcada como Ahorro)
  const isOwnSavingsAccount = useCallback(
    (account: BankAccount): boolean => {
      if (isOtherPersonAccount(account)) return false;
      // Si el usuario activó "Incluida en mi Saldo Total", pertenece a su balance disponible
      if (account.includeInTotal) return false;
      if (account.type === 'savings') return true;
      if (account.ownerName) {
        const clean = account.ownerName.trim().toLowerCase();
        if (clean.includes('ahorro')) {
          return true;
        }
      }
      return false;
    },
    [isOtherPersonAccount]
  );

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const activeMainCurrency = userProfile.currency || 'USD';
  const hasMultiCurrency = Boolean(userProfile.secondaryCurrencies && userProfile.secondaryCurrencies.length > 0);
  const matchesActiveCurrency = useCallback(
    (acc: BankAccount) => !hasMultiCurrency || (acc.currency || 'USD') === activeMainCurrency,
    [hasMultiCurrency, activeMainCurrency]
  );

  // Dinero total de otras personas guardado o administrado (se suman entre ellos, nunca con el saldo propio)
  const otherPeopleTotalBalance = useMemo(() => {
    return accounts
      .filter((a) => isOtherPersonAccount(a) && matchesActiveCurrency(a))
      .reduce((sum, a) => sum + a.balance, 0);
  }, [accounts, isOtherPersonAccount, matchesActiveCurrency]);

  // Dinero de Ahorro Propio: Cuentas separadas de tipo savings O donde se especificó "Mío (Ahorro)"
  const ownSavingsBalance = useMemo(() => {
    return accounts
      .filter((a) => isOwnSavingsAccount(a) && a.type !== 'credit' && matchesActiveCurrency(a))
      .reduce((sum, a) => sum + a.balance, 0);
  }, [accounts, isOwnSavingsAccount, matchesActiveCurrency]);

  // Saldo Propio Disponible (Checking / efectivo propio o cualquier cuenta propia que el usuario incluya en su saldo total)
  const includedTotalBalance = useMemo(() => {
    return accounts
      .filter((a) => a.includeInTotal && !isOtherPersonAccount(a) && a.type !== 'credit' && matchesActiveCurrency(a))
      .reduce((sum, a) => sum + a.balance, 0);
  }, [accounts, isOtherPersonAccount, matchesActiveCurrency]);

  // Cuentas separadas propias (excluidas del saldo de gasto diario, pero propias)
  const excludedTotalBalance = useMemo(() => {
    return accounts
      .filter((a) => !a.includeInTotal && !isOtherPersonAccount(a) && matchesActiveCurrency(a))
      .reduce((sum, a) => sum + a.balance, 0);
  }, [accounts, isOtherPersonAccount, matchesActiveCurrency]);

  // PATRIMONIO NETO REAL DEL USUARIO:
  // Suma únicamente los activos PROPIOS del usuario (cuentas incluidas y separadas propias,
  // restando deudas de tarjetas de crédito).
  // Las cuentas separadas o guardadas para OTRAS PERSONAS nunca se suman aquí.
  const netWorthBalance = useMemo(() => {
    const ownAssets = accounts
      .filter((a) => !isOtherPersonAccount(a) && a.type !== 'credit' && matchesActiveCurrency(a))
      .reduce((sum, a) => sum + a.balance, 0);
    const ownCreditDebt = accounts
      .filter((a) => !isOtherPersonAccount(a) && a.type === 'credit' && matchesActiveCurrency(a))
      .reduce((sum, a) => sum + Math.abs(a.balance), 0);
    return ownAssets - ownCreditDebt;
  }, [accounts, isOtherPersonAccount, matchesActiveCurrency]);

  const toggleAccountIncludeInTotal = async (accountId: string) => {
    const db = await getDb();
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return;

    const newVal = target.includeInTotal ? 0 : 1;
    await db.runAsync('UPDATE accounts SET include_in_total = ? WHERE id = ?', [
      newVal,
      accountId,
    ]);
    await refreshAll();
  };

  const addManualAccount = async (account: Omit<BankAccount, 'id' | 'isPlaidConnected'>) => {
    const db = await getDb();
    const id = `acc-${Date.now()}`;
    const nextOrder = accounts.length;
    const isOtherFlag = account.isOtherPerson ?? false;
    const cleanHolder = isOtherFlag ? null : account.holderName?.trim() || null;
    await db.runAsync(
      `INSERT INTO accounts (
        id, name, institution, mask, type, balance, currency, include_in_total, is_plaid_connected, color,
        owner_name, is_other_person, holder_name, credit_limit, closing_day, due_day, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        account.name,
        account.institution,
        account.mask ?? null,
        account.type,
        account.balance,
        account.currency || 'USD',
        isOtherFlag ? 0 : account.includeInTotal ? 1 : 0,
        account.color,
        account.ownerName?.trim() || null,
        isOtherFlag ? 1 : 0,
        cleanHolder,
        account.creditLimit ?? 0,
        account.closingDay ?? 0,
        account.dueDay ?? 0,
        nextOrder,
      ]
    );
    const newAcc: BankAccount = {
      id,
      name: account.name,
      institution: account.institution,
      mask: account.mask,
      type: account.type,
      balance: account.balance,
      currency: account.currency || 'USD',
      includeInTotal: isOtherFlag ? false : account.includeInTotal,
      isPlaidConnected: false,
      color: account.color,
      ownerName: account.ownerName?.trim() || undefined,
      isOtherPerson: isOtherFlag,
      holderName: cleanHolder || undefined,
      creditLimit: account.creditLimit ?? 0,
      closingDay: account.closingDay ?? 0,
      dueDay: account.dueDay ?? 0,
      sortOrder: nextOrder,
    };
    setAccounts((prev) => [...prev, newAcc]);
  };

  const connectCustomUSBank = async (account: Omit<BankAccount, 'id' | 'isPlaidConnected'>) => {
    const db = await getDb();
    const id = `acc-usbank-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const nextOrder = accounts.length;
    const isOtherFlag = account.isOtherPerson ?? false;
    const cleanHolder = isOtherFlag ? null : account.holderName?.trim() || null;
    await db.runAsync(
      `INSERT INTO accounts (
        id, name, institution, mask, type, balance, currency, include_in_total, is_plaid_connected, plaid_account_id, color, last_synced_at,
        owner_name, is_other_person, holder_name, credit_limit, closing_day, due_day, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        account.name,
        account.institution,
        account.mask ?? null,
        account.type,
        account.balance,
        account.currency || 'USD',
        isOtherFlag ? 0 : account.includeInTotal ? 1 : 0,
        `us_bank_${id}`,
        account.color,
        nowIso,
        account.ownerName?.trim() || null,
        isOtherFlag ? 1 : 0,
        cleanHolder,
        account.creditLimit ?? 0,
        account.closingDay ?? 0,
        account.dueDay ?? 0,
        nextOrder,
      ]
    );
    const newBankAcc: BankAccount = {
      id,
      name: account.name,
      institution: account.institution,
      mask: account.mask,
      type: account.type,
      balance: account.balance,
      currency: account.currency || 'USD',
      includeInTotal: isOtherFlag ? false : account.includeInTotal,
      isPlaidConnected: true,
      plaidAccountId: `us_bank_${id}`,
      color: account.color,
      lastSyncedAt: nowIso,
      ownerName: account.ownerName?.trim() || undefined,
      isOtherPerson: isOtherFlag,
      holderName: cleanHolder || undefined,
      creditLimit: account.creditLimit ?? 0,
      closingDay: account.closingDay ?? 0,
      dueDay: account.dueDay ?? 0,
      sortOrder: nextOrder,
    };
    setAccounts((prev) => [...prev, newBankAcc]);
  };

  const updateAccount = async (accountId: string, changes: AccountUpdateChanges) => {
    const db = await getDb();
    const row = await db.getFirstAsync<any>(`SELECT * FROM accounts WHERE id = ?`, [accountId]);
    if (!row) return;

    const targetAcc = accounts.find((a) => a.id === accountId);
    const oldBalance = Number(row.balance || 0);
    const oldType: AccountType = row.type || 'checking';
    const nextName = changes.name.trim() || row.name;
    const nextInstitution =
      changes.institution !== undefined ? changes.institution.trim() || row.institution : row.institution;
    const nextType: AccountType = changes.type ?? oldType;
    const nextIsCash =
      nextType === 'cash' ||
      /efectivo/i.test(nextInstitution) ||
      (changes.mask || '').toUpperCase() === 'CASH';
    const nextMask = nextIsCash
      ? null
      : changes.mask !== undefined
      ? changes.mask.trim() || null
      : row.mask ?? null;
    const nextColor = changes.color ?? row.color;
    const nextCurrency = changes.currency || row.currency || 'USD';

    const cleanOwner =
      changes.ownerName !== undefined ? changes.ownerName.trim() : row.owner_name || '';
    const finalIsOtherPerson =
      changes.isOtherPerson !== undefined
        ? changes.isOtherPerson
        : targetAcc
        ? isOtherPersonAccount(targetAcc)
        : row.is_other_person === 1;

    const nextIncludeInTotal = finalIsOtherPerson
      ? false
      : nextType === 'credit'
      ? false
      : changes.includeInTotal !== undefined
      ? changes.includeInTotal
      : Boolean(row.include_in_total);

    const finalHolder =
      finalIsOtherPerson || nextType === 'credit'
        ? null
        : changes.holderName !== undefined
        ? changes.holderName.trim() || null
        : row.holder_name ?? null;

    const nextCreditLimit =
      nextType === 'credit'
        ? changes.creditLimit !== undefined
          ? changes.creditLimit
          : Number(row.credit_limit || 0)
        : 0;
    const nextClosingDay =
      nextType === 'credit'
        ? changes.closingDay !== undefined
          ? changes.closingDay
          : Number(row.closing_day || 0)
        : 0;
    const nextDueDay =
      nextType === 'credit'
        ? changes.dueDay !== undefined
          ? changes.dueDay
          : Number(row.due_day || 0)
        : 0;

    await db.runAsync(
      `UPDATE accounts
       SET name = ?, institution = ?, type = ?, mask = ?, balance = ?, currency = ?,
           include_in_total = ?, color = ?, owner_name = ?, is_other_person = ?,
           holder_name = ?, credit_limit = ?, closing_day = ?, due_day = ?
       WHERE id = ?`,
      [
        nextName,
        nextInstitution,
        nextType,
        nextMask,
        changes.balance,
        nextCurrency,
        nextIncludeInTotal ? 1 : 0,
        nextColor,
        cleanOwner || null,
        finalIsOtherPerson ? 1 : 0,
        finalHolder,
        nextCreditLimit,
        nextClosingDay,
        nextDueDay,
        accountId,
      ]
    );

    // Reordenar si se marcó como cuenta Principal (#1)
    let updatedSortOrder = Number(row.sort_order ?? 0);
    if (changes.isPrimary === true) {
      const otherIds = accounts.filter((a) => a.id !== accountId).map((a) => a.id);
      const newOrder = [accountId, ...otherIds];
      for (let i = 0; i < newOrder.length; i++) {
        await db.runAsync('UPDATE accounts SET sort_order = ? WHERE id = ?', [i, newOrder[i]]);
      }
      updatedSortOrder = 0;
    }

    // Si cambió el saldo manualmente (sin cambiar entre crédito/débito), registrar Ajuste de saldo
    if (!finalIsOtherPerson && oldType === nextType && Math.abs(changes.balance - oldBalance) > 0.009) {
      const isCredit = nextType === 'credit';
      const expenseDiff = isCredit ? changes.balance - oldBalance : oldBalance - changes.balance;
      const txId = `tx-adj-${Date.now()}`;
      const todayStr = localDateKey();
      if (expenseDiff > 0.009) {
        await db.runAsync(
          `INSERT INTO transactions (
            id, account_id, category_id, type, amount, fee, description, date, is_from_plaid, is_ant_expense, is_applied
          ) VALUES (?, ?, 'cat-adjusted', 'expense', ?, 0, ?, ?, 0, 0, 1)`,
          [txId, accountId, Number(expenseDiff.toFixed(2)), `Ajuste de saldo: ${nextName}`, todayStr]
        );
      } else if (expenseDiff < -0.009) {
        await db.runAsync(
          `INSERT INTO transactions (
            id, account_id, category_id, type, amount, fee, description, date, is_from_plaid, is_ant_expense, is_applied
          ) VALUES (?, ?, 'cat-income-other', 'income', ?, 0, ?, ?, 0, 0, 1)`,
          [
            txId,
            accountId,
            Number(Math.abs(expenseDiff).toFixed(2)),
            `Ajuste de saldo: ${nextName}`,
            todayStr,
          ]
        );
      }
    }

    setAccounts((prev) => {
      const mapped = prev.map((a) =>
        a.id === accountId
          ? {
              ...a,
              name: nextName,
              institution: nextInstitution,
              type: nextType,
              mask: nextMask ?? undefined,
              balance: changes.balance,
              currency: nextCurrency,
              includeInTotal: nextIncludeInTotal,
              color: nextColor,
              ownerName: cleanOwner || undefined,
              isOtherPerson: finalIsOtherPerson,
              holderName: finalHolder ?? undefined,
              creditLimit: nextCreditLimit,
              closingDay: nextClosingDay,
              dueDay: nextDueDay,
              sortOrder: changes.isPrimary ? 0 : updatedSortOrder,
            }
          : changes.isPrimary
          ? { ...a, sortOrder: (a.sortOrder ?? 0) + 1 }
          : a
      );
      return changes.isPrimary
        ? [...mapped].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        : mapped;
    });

    await refreshAll();
  };

  const updateAccountBalanceAndMask = async (
    accountId: string,
    newName: string,
    newBalance: number,
    newMask?: string,
    newOwnerName?: string,
    newCurrency?: string,
    newIsOtherPerson?: boolean,
    newHolderName?: string
  ) => {
    const db = await getDb();
    const cleanOwner = newOwnerName?.trim() || '';
    const normOwner = cleanOwner ? normalizeOwnerText(cleanOwner) : '';
    const targetAcc = accounts.find((a) => a.id === accountId);

    const finalIsOtherPerson =
      newIsOtherPerson !== undefined
        ? newIsOtherPerson
        : targetAcc?.isOtherPerson;

    let nextIncludeInTotal = targetAcc?.includeInTotal ?? true;
    if (finalIsOtherPerson === true) {
      nextIncludeInTotal = false;
    } else if (finalIsOtherPerson === false) {
      nextIncludeInTotal = normOwner.includes('ahorro') ? false : targetAcc?.includeInTotal ?? true;
    } else if (cleanOwner) {
      const ownBalanceWords = ['yo', 'mio', 'mi dinero', 'personal', 'propio', 'me', 'propia', 'mia'];
      const userClean = userProfile.name ? normalizeOwnerText(userProfile.name) : '';
      if (ownBalanceWords.includes(normOwner) || (userClean && normOwner === userClean)) {
        nextIncludeInTotal = true;
      } else {
        nextIncludeInTotal = false;
      }
    }

    const finalCurrency = newCurrency || targetAcc?.currency || 'USD';
    const finalHolder =
      finalIsOtherPerson === true
        ? null
        : newHolderName !== undefined
        ? newHolderName.trim() || null
        : targetAcc?.holderName ?? null;

    await db.runAsync(
      `UPDATE accounts SET name = ?, balance = ?, mask = ?, owner_name = ?, include_in_total = ?, currency = ?, is_other_person = ?, holder_name = ? WHERE id = ?`,
      [
        newName.trim(),
        newBalance,
        newMask?.trim() || null,
        cleanOwner || null,
        nextIncludeInTotal ? 1 : 0,
        finalCurrency,
        finalIsOtherPerson !== undefined ? (finalIsOtherPerson ? 1 : 0) : null,
        finalHolder,
        accountId,
      ]
    );

    // Si el usuario redujo su saldo (o aumentó deuda en tarjeta) al editar la cuenta,
    // registrar la diferencia en "Gastos Modificados" para rastrear gastos olvidados
    if (targetAcc && !isOtherPersonAccount(targetAcc)) {
      const oldBal = targetAcc.balance;
      const isCredit = targetAcc.type === 'credit';
      const forgottenExpense = isCredit ? newBalance - oldBal : oldBal - newBalance;
      if (forgottenExpense > 0.009) {
        const txId = `tx-adj-${Date.now()}`;
        const todayStr = localDateKey();
        await db.runAsync(
          `INSERT INTO transactions (
            id, account_id, category_id, type, amount, fee, description, date, is_from_plaid, is_ant_expense, is_applied
          ) VALUES (?, ?, 'cat-adjusted', 'expense', ?, 0, ?, ?, 0, 0, 1)`,
          [
            txId,
            accountId,
            Number(forgottenExpense.toFixed(2)),
            `Gasto olvidado / Ajuste: ${newName.trim()}`,
            todayStr,
          ]
        );
      }
    }

    await refreshAll();
  };

  const updateCreditCardDetails = async (
    accountId: string,
    creditLimit: number,
    closingDay: number,
    dueDay: number
  ) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE accounts SET credit_limit = ?, closing_day = ?, due_day = ? WHERE id = ?`,
      [creditLimit, closingDay, dueDay, accountId]
    );
    await refreshAll();
  };

  const deleteAccount = async (accountId: string) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?', [
      accountId,
      accountId,
    ]);
    await db.runAsync('DELETE FROM recurring_items WHERE account_id = ?', [accountId]);
    await db.runAsync('DELETE FROM accounts WHERE id = ?', [accountId]);
    await refreshAll();
  };

  const reorderAccounts = useCallback(
    async (orderedIds: string[]) => {
      const db = await getDb();
      for (let i = 0; i < orderedIds.length; i++) {
        await db.runAsync('UPDATE accounts SET sort_order = ? WHERE id = ?', [i, orderedIds[i]]);
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const moveAccount = useCallback(
    async (accountId: string, direction: 'up' | 'down') => {
      const currentIndex = accounts.findIndex((a) => a.id === accountId);
      if (currentIndex < 0) return;
      const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      if (targetIndex < 0 || targetIndex >= accounts.length) return;

      const newOrder = [...accounts];
      const [moved] = newOrder.splice(currentIndex, 1);
      newOrder.splice(targetIndex, 0, moved);

      const db = await getDb();
      for (let i = 0; i < newOrder.length; i++) {
        await db.runAsync('UPDATE accounts SET sort_order = ? WHERE id = ?', [i, newOrder[i].id]);
      }
      await refreshAll();
    },
    [accounts, refreshAll]
  );

  const addCategory = async (category: Omit<Category, 'id' | 'isCustom'>) => {
    const db = await getDb();
    const id = `cat-custom-${Date.now()}`;
    await db.runAsync(
      `INSERT INTO categories (id, name, type, color, icon, is_custom) VALUES (?, ?, ?, ?, ?, 1)`,
      [id, category.name.trim(), category.type, category.color, category.icon]
    );
    await refreshAll();
  };

  const updateCategory = async (
    categoryId: string,
    updates: { name: string; color: string; icon: string }
  ) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE categories SET name = ?, color = ?, icon = ? WHERE id = ?`,
      [updates.name.trim(), updates.color, updates.icon, categoryId]
    );
    await refreshAll();
  };

  const deleteCategory = async (categoryId: string) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM categories WHERE id = ? AND is_custom = 1', [categoryId]);
    setCategories((prev) => prev.filter((c) => !(c.id === categoryId && c.isCustom)));
  };

  // --- PRESUPUESTOS MENSUALES (INDEPENDIENTES DE CATEGORÍAS) ---
  const addMonthlyBudget = async (budget: Omit<MonthlyBudgetItem, 'id' | 'manualSpent'>) => {
    const db = await getDb();
    const id = `budget-${Date.now()}`;
    await db.runAsync(
      `INSERT INTO monthly_budgets (id, title, limit_amount, category_id, manual_spent, color, icon)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        budget.title.trim(),
        budget.limitAmount,
        budget.categoryId || null,
        budget.color,
        budget.icon,
      ]
    );
    setMonthlyBudgets((prev) => [
      ...prev,
      {
        id,
        title: budget.title.trim(),
        limitAmount: budget.limitAmount,
        categoryId: budget.categoryId || undefined,
        manualSpent: 0,
        color: budget.color,
        icon: budget.icon,
      },
    ]);
  };

  const addManualSpendToBudget = async (budgetId: string, extraAmount: number) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE monthly_budgets SET manual_spent = MAX(0, manual_spent + ?) WHERE id = ?`,
      [extraAmount, budgetId]
    );
    setMonthlyBudgets((prev) =>
      prev.map((b) =>
        b.id === budgetId ? { ...b, manualSpent: Math.max(0, b.manualSpent + extraAmount) } : b
      )
    );
  };

  const updateMonthlyBudget = async (budget: MonthlyBudgetItem) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE monthly_budgets
       SET title = ?, limit_amount = ?, category_id = ?, color = ?, icon = ?
       WHERE id = ?`,
      [
        budget.title.trim(),
        budget.limitAmount,
        budget.categoryId || null,
        budget.color,
        budget.icon,
        budget.id,
      ]
    );
    setMonthlyBudgets((prev) =>
      prev.map((b) =>
        b.id === budget.id
          ? {
              ...b,
              title: budget.title.trim(),
              limitAmount: budget.limitAmount,
              categoryId: budget.categoryId || undefined,
              color: budget.color,
              icon: budget.icon,
            }
          : b
      )
    );
  };

  const deleteMonthlyBudget = async (budgetId: string) => {
    const db = await getDb();
    await db.runAsync(`DELETE FROM monthly_budgets WHERE id = ?`, [budgetId]);
    setMonthlyBudgets((prev) => prev.filter((b) => b.id !== budgetId));
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    const next = { ...userProfile, ...updates };
    setUserProfile(next);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('user_profile', ?)",
      [JSON.stringify(next)]
    );
    hapticSuccess();
  };

  const updateSecuritySettings = async (updates: Partial<SecuritySettings>) => {
    const next = { ...securitySettings, ...updates };
    setSecuritySettings(next);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('security_settings', ?)",
      [JSON.stringify(next)]
    );
    hapticSuccess();
  };

  const setBiometricUnlock = async (enabled: boolean) => {
    setBiometricUnlockState(enabled);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('biometric_unlock', ?)",
      [enabled ? '1' : '0']
    );
  };

  const setPrivacyMode = useCallback(async (enabled: boolean) => {
    setPrivacyModeState(enabled);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('privacy_mode', ?)",
      [enabled ? '1' : '0']
    );
    if (enabled) void awardXp('privacy_used', localDateKey());
  }, []);

  const markMonthSummaryShown = useCallback(async (yearMonth: string) => {
    setLastMonthSummaryState(yearMonth);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_month_summary', ?)",
      [yearMonth]
    );
  }, []);

  const setHasCompletedOnboarding = async (completed: boolean) => {
    setHasCompletedOnboardingState(completed);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('has_completed_onboarding', ?)",
      [completed ? '1' : '0']
    );
  };

  const markWelcomeSeen = useCallback(async () => {
    setWelcomeSeenState(true);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('welcome_seen', '1')"
    );
  }, []);

  const loginUser = async (name: string, email: string) => {
    await updateUserProfile({
      name: name.trim(),
      email: email.trim(),
      isLogged: Boolean(name.trim() || email.trim()),
    });
  };

  const logoutUser = async () => {
    await updateUserProfile({
      isLogged: false,
    });
  };

  const getBudgetSpentAmount = useCallback(
    (budget: MonthlyBudgetItem): number => {
      const currentYearMonth = localMonthKey();
      let catSpent = 0;
      if (budget.categoryId) {
        catSpent = transactions
          .filter(
            (t) =>
              t.type === 'expense' &&
              t.categoryId === budget.categoryId &&
              t.date.startsWith(currentYearMonth)
          )
          .reduce((sum, t) => sum + t.amount, 0);
      }
      return catSpent + (budget.manualSpent || 0);
    },
    [transactions]
  );

  // --- METAS DE AHORRO (SAVINGS GOALS) ---
  const addSavingsGoal = async (goal: Omit<SavingsGoal, 'id'>) => {
    const db = await getDb();
    const id = `goal-${Date.now()}`;
    const targetDate = goal.targetDate || goal.deadline || null;
    await db.runAsync(
      `INSERT INTO savings_goals (id, title, target_amount, saved_amount, color, icon, deadline, target_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        goal.title.trim(),
        goal.targetAmount,
        goal.savedAmount || 0,
        goal.color,
        goal.icon,
        targetDate,
        targetDate,
      ]
    );
    await refreshAll();
  };

  const updateSavingsGoal = async (goalId: string, updates: Omit<SavingsGoal, 'id'>) => {
    const db = await getDb();
    const targetDate = updates.targetDate || updates.deadline || null;
    await db.runAsync(
      `UPDATE savings_goals
       SET title = ?, target_amount = ?, saved_amount = ?, color = ?, icon = ?, deadline = ?, target_date = ?
       WHERE id = ?`,
      [
        updates.title.trim(),
        updates.targetAmount,
        updates.savedAmount || 0,
        updates.color,
        updates.icon,
        targetDate,
        targetDate,
        goalId,
      ]
    );
    await refreshAll();
  };

  const updateSavingsGoalAmount = async (goalId: string, deltaAmount: number) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE savings_goals SET saved_amount = MAX(0, saved_amount + ?) WHERE id = ?`,
      [deltaAmount, goalId]
    );
    if (deltaAmount > 0) {
      const todayStr = localDateKey();
      const contribId = `gc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.runAsync(
        `INSERT INTO goal_contributions (id, goal_id, amount, date) VALUES (?, ?, ?, ?)`,
        [contribId, goalId, deltaAmount, todayStr]
      );
    }
    await refreshAll();
    hapticSuccess();
    if (deltaAmount > 0) void awardXp('goal_contribution', `${goalId}:${Date.now()}`);
  };

  const reinsertRawTransactions = async (db: any, rows: any[]) => {
    for (const r of rows) {
      await db.runAsync(
        `INSERT OR REPLACE INTO transactions (
          id, account_id, to_account_id, category_id, type, amount, fee, description, merchant_name, date, is_from_plaid, plaid_transaction_id, recurring_id, is_ant_expense, is_applied, remit_country, remit_rate, loan_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          r.account_id,
          r.to_account_id ?? null,
          r.category_id,
          r.type,
          r.amount,
          r.fee ?? 0,
          r.description,
          r.merchant_name ?? null,
          r.date,
          r.is_from_plaid ?? 0,
          r.plaid_transaction_id ?? null,
          r.recurring_id ?? null,
          r.is_ant_expense ?? 0,
          r.is_applied ?? 1,
          r.remit_country ?? null,
          r.remit_rate ?? null,
          r.loan_id ?? null,
        ]
      );
    }
  };

  const deleteSavingsGoal = async (goalId: string) => {
    const target = savingsGoals.find((g) => g.id === goalId);
    const contribSnapshot = goalContributions.filter((gc) => gc.goalId === goalId);
    const db = await getDb();
    await db.runAsync(`DELETE FROM goal_contributions WHERE goal_id = ?`, [goalId]);
    await db.runAsync(`DELETE FROM savings_goals WHERE id = ?`, [goalId]);
    await refreshAll();
    if (!target) return undefined;
    return async () => {
      const restoreDb = await getDb();
      const targetDate = target.targetDate ?? target.deadline ?? null;
      await restoreDb.runAsync(
        `INSERT OR REPLACE INTO savings_goals (id, title, target_amount, saved_amount, color, icon, deadline, target_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          target.id,
          target.title,
          target.targetAmount,
          target.savedAmount,
          target.color,
          target.icon,
          targetDate,
          targetDate,
        ]
      );
      for (const gc of contribSnapshot) {
        await restoreDb.runAsync(
          `INSERT OR REPLACE INTO goal_contributions (id, goal_id, amount, date) VALUES (?, ?, ?, ?)`,
          [gc.id, gc.goalId, gc.amount, gc.date]
        );
      }
      await refreshAll();
    };
  };

  // --- PRÉSTAMOS Y DEUDAS (ME DEBEN / YO DEBO) ---
  const addLoanRecord = async (loan: Omit<LoanRecord, 'id' | 'paidAmount' | 'isSettled'>) => {
    const db = await getDb();
    const id = `loan-${Date.now()}`;
    const feeVal = loan.fee && loan.fee > 0 ? loan.fee : 0;
    await db.runAsync(
      `INSERT INTO loans (id, person_name, direction, total_amount, paid_amount, fee, category, notes, date, due_date, is_settled, account_id)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        loan.personName.trim(),
        loan.direction,
        loan.totalAmount,
        feeVal,
        loan.category?.trim() || null,
        loan.notes || null,
        loan.date,
        loan.dueDate || null,
        loan.accountId || null,
      ]
    );

    // Si asoció una cuenta bancaria, registrar opcionalmente el movimiento (incluyendo comisión)
    if (loan.accountId) {
      if (loan.direction === 'lent') {
        // Presté dinero -> Salida de mi cuenta
        await addTransaction({
          accountId: loan.accountId,
          categoryId: 'cat-services',
          type: 'expense',
          amount: loan.totalAmount,
          fee: feeVal,
          description: `Préstamo entregado a: ${loan.personName.trim()}${loan.category ? ` (${loan.category})` : ''}`,
          date: loan.date,
          loanId: id,
        });
      } else {
        // Me prestaron dinero -> Entrada a mi cuenta
        await addTransaction({
          accountId: loan.accountId,
          categoryId: 'cat-income-other',
          type: 'income',
          amount: loan.totalAmount,
          fee: feeVal,
          description: `Préstamo recibido de: ${loan.personName.trim()}${loan.category ? ` (${loan.category})` : ''}`,
          date: loan.date,
          loanId: id,
        });
      }
    }

    await refreshAll();
  };

  const updateLoanRecord = async (
    loanId: string,
    updates: {
      personName: string;
      direction: LoanRecord['direction'];
      totalAmount: number;
      paidAmount?: number;
      fee?: number;
      category?: string;
      notes?: string;
      date: string;
      dueDate?: string;
      accountId?: string;
      isSettled?: boolean;
    }
  ) => {
    const db = await getDb();
    const target = loans.find((l) => l.id === loanId);
    const paid = updates.paidAmount !== undefined ? updates.paidAmount : (target?.paidAmount ?? 0);
    const feeVal = updates.fee !== undefined ? updates.fee : (target?.fee ?? 0);
    const settled = updates.isSettled !== undefined
      ? (updates.isSettled ? 1 : 0)
      : (paid >= updates.totalAmount ? 1 : 0);

    await db.runAsync(
      `UPDATE loans
       SET person_name = ?, direction = ?, total_amount = ?, paid_amount = ?, fee = ?, category = ?,
           notes = ?, date = ?, due_date = ?, is_settled = ?, account_id = ?
       WHERE id = ?`,
      [
        updates.personName.trim(),
        updates.direction,
        updates.totalAmount,
        paid,
        feeVal,
        updates.category?.trim() || null,
        updates.notes || null,
        updates.date,
        updates.dueDate || null,
        settled,
        updates.accountId || null,
        loanId,
      ]
    );
    await refreshAll();
  };

  const createInterAccountLoan = async (params: InterAccountLoanParams) => {
    const cleanAmount = roundMoney2(params.amount);
    if (!params.sourceAccountId || !params.destAccountId) return;
    if (params.sourceAccountId === params.destAccountId || cleanAmount <= 0) return;

    const db = await getDb();
    const srcRow = await db.getFirstAsync<any>(`SELECT * FROM accounts WHERE id = ?`, [
      params.sourceAccountId,
    ]);
    const dstRow = await db.getFirstAsync<any>(`SELECT * FROM accounts WHERE id = ?`, [
      params.destAccountId,
    ]);
    if (!srcRow || !dstRow) return;

    const srcAcc = accounts.find((a) => a.id === params.sourceAccountId);
    const isSrcOther = srcAcc ? isOtherPersonAccount(srcAcc) : srcRow.is_other_person === 1;
    const rawCustodian = isSrcOther ? srcRow.owner_name : srcRow.holder_name;
    const custodian =
      rawCustodian &&
      typeof rawCustodian === 'string' &&
      rawCustodian.trim().length > 0 &&
      rawCustodian.trim().toLowerCase() !== 'yo'
        ? rawCustodian.trim()
        : '';
    const lenderName = custodian ? `${srcRow.name} · ${custodian}` : srcRow.name;

    const payDate =
      params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : localDateKey();
    const shouldApplyNow = payDate <= localDateKey();
    const stamp = Date.now();
    const loanId = `loan-between-${stamp}-${Math.random().toString(36).slice(2, 5)}`;
    const txId = `tx-transfer-${stamp}-${Math.random().toString(36).slice(2, 5)}`;
    const noteClean = params.note?.trim() || undefined;
    const transferDesc = noteClean
      ? `Préstamo entre cuentas (${noteClean}): ${srcRow.name} → ${dstRow.name}`
      : `Préstamo entre cuentas: ${srcRow.name} → ${dstRow.name}`;

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO transactions (
          id, account_id, to_account_id, category_id, type, amount, fee, description, date, is_from_plaid, is_applied, loan_id
        ) VALUES (?, ?, ?, 'cat-fees', 'transfer', ?, 0, ?, ?, 0, ?, ?)`,
        [
          txId,
          params.sourceAccountId,
          params.destAccountId,
          cleanAmount,
          transferDesc,
          payDate,
          shouldApplyNow ? 1 : 0,
          loanId,
        ]
      );

      if (shouldApplyNow) {
        await db.runAsync('UPDATE accounts SET balance = balance - ? WHERE id = ?', [
          cleanAmount,
          params.sourceAccountId,
        ]);
        if (dstRow.type === 'credit') {
          await db.runAsync('UPDATE accounts SET balance = MAX(0, balance - ?) WHERE id = ?', [
            cleanAmount,
            params.destAccountId,
          ]);
        } else {
          await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
            cleanAmount,
            params.destAccountId,
          ]);
        }
      }

      await db.runAsync(
        `INSERT INTO loans (
          id, person_name, direction, total_amount, paid_amount, fee, category, notes, date, due_date, is_settled, account_id, source_account_id
        ) VALUES (?, ?, 'borrowed', ?, 0, 0, 'Entre cuentas', ?, ?, ?, 0, ?, ?)`,
        [
          loanId,
          lenderName,
          cleanAmount,
          noteClean ?? null,
          payDate,
          params.dueDate?.trim() || null,
          params.destAccountId,
          params.sourceAccountId,
        ]
      );
    });

    hapticSuccess();
    await refreshAll();
  };

  const registerLoanPayment = async (
    loanId: string,
    paymentAmount: number,
    fromAccountId?: string,
    fee: number = 0,
    date?: string,
    note?: string
  ) => {
    const db = await getDb();
    const row = await db.getFirstAsync<{
      id: string;
      person_name: string;
      direction: LoanRecord['direction'];
      total_amount: number;
      paid_amount: number;
      category: string | null;
      account_id: string | null;
      source_account_id: string | null;
    }>(
      `SELECT id, person_name, direction, total_amount, paid_amount, category, account_id, source_account_id FROM loans WHERE id = ?`,
      [loanId]
    );
    const cleanInput = roundMoney2(paymentAmount);
    if (!row || cleanInput <= 0) return;

    const totalAmount = Number(row.total_amount || 0);
    const currentPaid = Number(row.paid_amount || 0);
    const rawNewPaid = Math.min(totalAmount, roundMoney2(currentPaid + cleanInput));
    const settled = rawNewPaid >= totalAmount - 0.005 ? 1 : 0;
    const finalPaid = settled ? totalAmount : rawNewPaid;
    const actualPayment = roundMoney2(Math.max(0, finalPaid - currentPaid));
    if (actualPayment <= 0) return;

    const cleanFee = fee > 0 ? fee : 0;
    const payDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : localDateKey();
    const isInterAccount = Boolean(row.source_account_id) || row.category === 'Entre cuentas';
    const effectiveFromAccId = fromAccountId || row.account_id || undefined;

    await db.runAsync(
      `UPDATE loans SET paid_amount = ?, is_settled = ? WHERE id = ?`,
      [finalPaid, settled, loanId]
    );
    setLoans((prev) =>
      prev.map((l) => (l.id === loanId ? { ...l, paidAmount: finalPaid, isSettled: settled === 1 } : l))
    );

    const paymentId = `lp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.runAsync(
      `INSERT INTO loan_payments (id, loan_id, amount, date, account_id, note) VALUES (?, ?, ?, ?, ?, ?)`,
      [paymentId, loanId, actualPayment, payDate, effectiveFromAccId ?? null, note?.trim() || null]
    );

    if (settled === 1 && row.direction === 'lent' && row.category) {
      const remainingRow = await db.getFirstAsync<{ cnt: number }>(
        `SELECT COUNT(*) as cnt FROM loans
         WHERE is_settled = 0 AND direction = 'lent'
           AND LOWER(TRIM(COALESCE(category, ''))) = LOWER(TRIM(?))`,
        [row.category]
      );
      if ((remainingRow?.cnt ?? 0) === 0) {
        await db.runAsync(
          `UPDATE recurring_items SET reimbursed_this_cycle = 1
           WHERE LOWER(TRIM(title)) = LOWER(TRIM(?)) AND is_shared = 1`,
          [row.category]
        );
      }
    }

    if (isInterAccount && row.source_account_id) {
      if (effectiveFromAccId && effectiveFromAccId !== row.source_account_id) {
        await transferBetweenAccounts({
          fromAccountId: effectiveFromAccId,
          toAccountId: row.source_account_id,
          amount: actualPayment,
          fee: 0,
          description: `Devolución préstamo: ${row.person_name}`,
          date: payDate,
          loanId,
        });
      }
    } else if (fromAccountId) {
      const catSuffix = row.category ? ` (${row.category})` : '';
      if (row.direction === 'lent') {
        // Me devolvieron dinero -> Ingreso a mi cuenta
        await addTransaction({
          accountId: fromAccountId,
          categoryId: 'cat-income-other',
          type: 'income',
          amount: actualPayment,
          fee: cleanFee,
          description: `Cobro de préstamo${catSuffix}: ${row.person_name}`,
          date: payDate,
          loanId,
        });
      } else {
        // Pagué lo que debía -> Gasto de mi cuenta
        await addTransaction({
          accountId: fromAccountId,
          categoryId: 'cat-services',
          type: 'expense',
          amount: actualPayment,
          fee: cleanFee,
          description: `Pago de préstamo${catSuffix} a: ${row.person_name}`,
          date: payDate,
          loanId,
        });
      }
    }

    await refreshAll();
  };

  const splitLoanByPerson = async (loanId: string) => {
    const db = await getDb();
    const row = await db.getFirstAsync<any>(`SELECT * FROM loans WHERE id = ?`, [loanId]);
    if (!row) return;

    const names = splitSharedNames(row.person_name);
    if (names.length <= 1) return;

    const remaining = roundMoney2(Math.max(0, Number(row.total_amount || 0) - Number(row.paid_amount || 0)));
    if (remaining <= 0) return;

    const shares = splitAmountEqually(remaining, names);
    const stamp = Date.now();
    await db.withTransactionAsync(async () => {
      await db.runAsync(`DELETE FROM loan_payments WHERE loan_id = ?`, [loanId]);
      await db.runAsync(`DELETE FROM loans WHERE id = ?`, [loanId]);
      for (let i = 0; i < shares.length; i++) {
        const share = shares[i];
        if (share.amount <= 0) continue;
        const newId = `loan-split-${stamp}-${i}-${Math.random().toString(36).slice(2, 5)}`;
        await db.runAsync(
          `INSERT INTO loans (id, person_name, direction, total_amount, paid_amount, fee, category, notes, date, due_date, is_settled, account_id)
           VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?, 0, ?)`,
          [
            newId,
            share.personName,
            row.direction,
            share.amount,
            row.category ?? null,
            row.notes ?? `Dividido de ${row.person_name}`,
            row.date,
            row.due_date ?? null,
            row.account_id ?? null,
          ]
        );
      }
    });
    await refreshAll();
  };

  const deleteLoanRecord = async (
    loanId: string,
    deleteLinkedTransactions: boolean = false
  ) => {
    const target = loans.find((l) => l.id === loanId);
    const db = await getDb();
    let relatedRows: any[] = [];
    const savedPayments = await db.getAllAsync<any>(
      `SELECT * FROM loan_payments WHERE loan_id = ?`,
      [loanId]
    );
    const reverseTxRowBalance = async (targetDb: typeof db, r: any, factor: 1 | -1) => {
      if (r.is_applied === 0) return;
      const feeVal = Number(r.fee || 0);
      const amt = Number(r.amount || 0);
      const acc = await targetDb.getFirstAsync<{ type: string }>(
        'SELECT type FROM accounts WHERE id = ?',
        [r.account_id]
      );
      const isCreditCard = acc?.type === 'credit';
      if (r.type === 'transfer' && r.to_account_id) {
        const srcDelta = -(amt + feeVal) * factor;
        await targetDb.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          srcDelta,
          r.account_id,
        ]);
        const toAcc = await targetDb.getFirstAsync<{ type: string }>(
          'SELECT type FROM accounts WHERE id = ?',
          [r.to_account_id]
        );
        const dstDelta = (toAcc?.type === 'credit' ? -amt : amt) * factor;
        await targetDb.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          dstDelta,
          r.to_account_id,
        ]);
      } else if (r.type === 'income') {
        const netIncome = amt - feeVal;
        const delta = (isCreditCard ? -netIncome : netIncome) * factor;
        await targetDb.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          delta,
          r.account_id,
        ]);
      } else if (r.type === 'expense') {
        const totalOut = amt + feeVal;
        const delta = (isCreditCard ? totalOut : -totalOut) * factor;
        await targetDb.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          delta,
          r.account_id,
        ]);
      }
    };

    if (deleteLinkedTransactions) {
      relatedRows = await db.getAllAsync<any>(
        `SELECT * FROM transactions WHERE loan_id = ?`,
        [loanId]
      );
      for (const rowTx of relatedRows) {
        await reverseTxRowBalance(db, rowTx, -1);
      }
      await db.runAsync(`DELETE FROM transactions WHERE loan_id = ?`, [loanId]);
    }
    await db.runAsync(`DELETE FROM loan_payments WHERE loan_id = ?`, [loanId]);
    await db.runAsync(`DELETE FROM loans WHERE id = ?`, [loanId]);
    setLoans((prev) => prev.filter((l) => l.id !== loanId));
    setLoanPayments((prev) => prev.filter((lp) => lp.loanId !== loanId));
    await refreshAll();
    if (!target) return undefined;
    return async () => {
      const restoreDb = await getDb();
      await restoreDb.runAsync(
        `INSERT OR REPLACE INTO loans (id, person_name, direction, total_amount, paid_amount, fee, category, notes, date, due_date, is_settled, account_id, source_account_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          target.id,
          target.personName,
          target.direction,
          target.totalAmount,
          target.paidAmount,
          target.fee ?? 0,
          target.category ?? null,
          target.notes ?? null,
          target.date,
          target.dueDate ?? null,
          target.isSettled ? 1 : 0,
          target.accountId ?? null,
          target.sourceAccountId ?? null,
        ]
      );
      for (const lp of savedPayments) {
        await restoreDb.runAsync(
          `INSERT OR REPLACE INTO loan_payments (id, loan_id, amount, date, account_id, note)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [lp.id, lp.loan_id, lp.amount, lp.date, lp.account_id ?? null, lp.note ?? null]
        );
      }
      if (relatedRows.length > 0) {
        await reinsertRawTransactions(restoreDb, relatedRows);
        for (const rowTx of relatedRows) {
          await reverseTxRowBalance(restoreDb, rowTx, 1);
        }
      }
      await refreshAll();
    };
  };

  const clearSettledLoans = async (loanIds?: string[]) => {
    const db = await getDb();
    if (Array.isArray(loanIds) && loanIds.length === 0) return;
    let idsToDelete: string[];
    if (Array.isArray(loanIds) && loanIds.length > 0) {
      idsToDelete = loanIds;
    } else {
      const settledRows = await db.getAllAsync<{ id: string }>(
        `SELECT id FROM loans WHERE is_settled = 1`
      );
      idsToDelete = settledRows.map((r) => r.id);
    }
    if (idsToDelete.length === 0) return;

    await db.withTransactionAsync(async () => {
      for (const lid of idsToDelete) {
        await db.runAsync(`DELETE FROM loan_payments WHERE loan_id = ?`, [lid]);
        await db.runAsync(`DELETE FROM loans WHERE id = ? AND is_settled = 1`, [lid]);
      }
    });
    const removedSet = new Set(idsToDelete);
    setLoans((prev) => prev.filter((l) => !removedSet.has(l.id)));
    setLoanPayments((prev) => prev.filter((lp) => !removedSet.has(lp.loanId)));
    await refreshAll();
  };

  // --- RASTREADOR DE DEUDAS / CUOTAS (AFFIRM, KLARNA, AFTERPAY, TARJETAS) ---
  const addInstallmentDebt = async (debt: Omit<InstallmentDebt, 'id'>) => {
    const db = await getDb();
    const id = `debt-${Date.now()}`;
    await db.runAsync(
      `INSERT INTO installment_debts (
        id, title, platform, total_amount, remaining_balance, minimum_payment,
        interest_rate, due_dates, installments_total, installments_paid, color, icon,
        frequency, first_due_date, reminder_days, account_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        debt.title.trim(),
        debt.platform.trim() || 'Affirm',
        debt.totalAmount,
        debt.remainingBalance,
        debt.minimumPayment || 0,
        debt.interestRate || 0,
        debt.dueDates.trim() || 'Mensual',
        debt.installmentsTotal || 4,
        debt.installmentsPaid || 0,
        debt.color || '#38BDF8',
        debt.icon || 'card-outline',
        debt.frequency || 'monthly',
        debt.firstDueDate || null,
        debt.reminderDaysBefore ?? 1,
        debt.accountId || null,
      ]
    );
    await refreshAll();
  };

  const updateInstallmentDebt = async (
    debtId: string,
    updates: {
      title: string;
      platform: string;
      totalAmount: number;
      remainingBalance: number;
      minimumPayment: number;
      interestRate: number;
      dueDates: string;
      installmentsTotal: number;
      installmentsPaid: number;
      color: string;
      icon: string;
      frequency?: 'monthly' | 'biweekly' | 'weekly';
      firstDueDate?: string;
      reminderDaysBefore?: number;
      accountId?: string;
    }
  ) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE installment_debts
       SET title = ?, platform = ?, total_amount = ?, remaining_balance = ?,
           minimum_payment = ?, interest_rate = ?, due_dates = ?,
           installments_total = ?, installments_paid = ?, color = ?, icon = ?,
           frequency = ?, first_due_date = ?, reminder_days = ?, account_id = ?
       WHERE id = ?`,
      [
        updates.title.trim(),
        updates.platform.trim() || 'Affirm',
        updates.totalAmount,
        updates.remainingBalance,
        updates.minimumPayment || 0,
        updates.interestRate || 0,
        updates.dueDates.trim() || 'Mensual',
        updates.installmentsTotal || 4,
        updates.installmentsPaid || 0,
        updates.color || '#38BDF8',
        updates.icon || 'card-outline',
        updates.frequency || 'monthly',
        updates.firstDueDate || null,
        updates.reminderDaysBefore ?? 1,
        updates.accountId || null,
        debtId,
      ]
    );
    await refreshAll();
  };

  const updateInstallmentsView = useCallback(async (prefs: InstallmentViewPrefs) => {
    setInstallmentsView(prefs);
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO app_settings (key, value) VALUES ('installments_view', ?)`,
      [JSON.stringify(prefs)]
    );
  }, []);

  const registerInstallmentPayment = async (
    debtId: string,
    paymentAmount: number,
    fromAccountId?: string,
    date?: string
  ) => {
    const db = await getDb();
    const row = await db.getFirstAsync<any>(`SELECT * FROM installment_debts WHERE id = ?`, [debtId]);
    if (!row || paymentAmount <= 0) return;

    const currentRemaining = Number(row.remaining_balance || 0);
    const totalInst = Number(row.installments_total || 99);
    const paidInst = Number(row.installments_paid || 0);
    const newRemaining = Math.max(0, roundMoney2(currentRemaining - paymentAmount));
    const newPaidCount = Math.min(totalInst, paidInst + 1);
    const payDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : localDateKey();

    await db.runAsync(
      `UPDATE installment_debts SET remaining_balance = ?, installments_paid = ? WHERE id = ?`,
      [newRemaining, newPaidCount, debtId]
    );

    try {
      const logRow = await db.getFirstAsync<{ value: string }>(
        `SELECT value FROM app_settings WHERE key = 'installment_payment_log'`
      );
      const existingLog: InstallmentPaymentLogEntry[] = logRow?.value
        ? JSON.parse(logRow.value)
        : [];
      const newEntry: InstallmentPaymentLogEntry = {
        id: `ip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        debtId,
        title: row.title || 'Cuota',
        platform: row.platform || 'Otro',
        amount: roundMoney2(paymentAmount),
        date: payDate,
      };
      const updatedLog = [newEntry, ...(Array.isArray(existingLog) ? existingLog : [])];
      await db.runAsync(
        `INSERT OR REPLACE INTO app_settings (key, value) VALUES ('installment_payment_log', ?)`,
        [JSON.stringify(updatedLog)]
      );
      setInstallmentPaymentLog(updatedLog);
    } catch {}

    // Si eligió descontarlo de una cuenta bancaria, registra el movimiento automáticamente
    if (fromAccountId) {
      await addTransaction({
        accountId: fromAccountId,
        categoryId: 'cat-shopping',
        type: 'expense',
        amount: paymentAmount,
        fee: 0,
        description: `Pago cuota: ${row.title} (${row.platform})`,
        date: payDate,
      });
      return;
    }

    await refreshAll();
  };

  const deleteInstallmentDebt = async (debtId: string) => {
    const target = installmentDebts.find((d) => d.id === debtId);
    const db = await getDb();
    let relatedRows: any[] = [];
    if (target) {
      relatedRows = await db.getAllAsync<any>(
        `SELECT * FROM transactions WHERE description LIKE ?`,
        [`%${target.title.trim()}%`]
      );
      await db.runAsync(
        `DELETE FROM transactions WHERE description LIKE ?`,
        [`%${target.title.trim()}%`]
      );
    }
    await db.runAsync(`DELETE FROM installment_debts WHERE id = ?`, [debtId]);
    await refreshAll();
    if (!target) return undefined;
    return async () => {
      const restoreDb = await getDb();
      await restoreDb.runAsync(
        `INSERT OR REPLACE INTO installment_debts (
          id, title, platform, total_amount, remaining_balance, minimum_payment, interest_rate,
          due_dates, installments_total, installments_paid, color, icon, frequency, first_due_date, reminder_days, account_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          target.id,
          target.title,
          target.platform,
          target.totalAmount,
          target.remainingBalance,
          target.minimumPayment,
          target.interestRate,
          target.dueDates,
          target.installmentsTotal,
          target.installmentsPaid,
          target.color,
          target.icon,
          target.frequency ?? 'monthly',
          target.firstDueDate ?? null,
          target.reminderDaysBefore ?? 1,
          target.accountId ?? null,
        ]
      );
      await reinsertRawTransactions(restoreDb, relatedRows);
      await refreshAll();
    };
  };

  // --- TRANSACCIONES Y TRANSFERENCIAS ---
  const importBankMovementsText = async (
    rawText: string,
    defaultAccountId?: string
  ): Promise<number> => {
    const parsedList = parseBankAlertsOrCsv(rawText);
    if (parsedList.length === 0 || accounts.length === 0) return 0;

    let count = 0;
    for (const item of parsedList) {
      const targetAccId = matchAccountForAlert(accounts, item.detectedBankHint, defaultAccountId);
      if (!targetAccId) continue;

      await addTransaction({
        accountId: targetAccId,
        categoryId: item.categoryId,
        type: item.type,
        amount: item.amount,
        fee: 0,
        description: item.description,
        merchantName: item.merchantName,
        date: item.date,
      });
      count++;
    }
    return count;
  };

  const addTransaction = async (tx: Omit<Transaction, 'id' | 'isFromPlaid'>) => {
    const db = await getDb();
    try { await db.execAsync(`ALTER TABLE transactions ADD COLUMN is_applied INTEGER NOT NULL DEFAULT 1;`); } catch {}
    const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const feeVal = tx.fee && tx.fee > 0 ? tx.fee : 0;
    const todayStr = localDateKey();
    const shouldApplyNow = tx.date <= todayStr;

    await db.runAsync(
      `INSERT INTO transactions (
        id, account_id, to_account_id, category_id, type, amount, fee, description, merchant_name, date, is_from_plaid, recurring_id, is_ant_expense, is_applied, remit_country, remit_rate, loan_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        tx.accountId,
        tx.toAccountId ?? null,
        tx.categoryId,
        tx.type,
        tx.amount,
        feeVal,
        tx.description.trim(),
        tx.merchantName ?? null,
        tx.date,
        tx.recurringId ?? null,
        tx.isAntExpense || tx.categoryId === 'cat-ant' ? 1 : 0,
        shouldApplyNow ? 1 : 0,
        tx.remitCountry ?? null,
        tx.remitRate && tx.remitRate > 0 ? tx.remitRate : null,
        tx.loanId ?? null,
      ]
    );

    let balanceDelta = 0;
    if (shouldApplyNow) {
      const acc = accountMap.get(tx.accountId);
      const isCreditCard = acc?.type === 'credit';

      if (tx.type === 'income') {
        const netIncome = tx.amount - feeVal;
        balanceDelta = isCreditCard ? -netIncome : netIncome;
        await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          balanceDelta,
          tx.accountId,
        ]);
      } else if (tx.type === 'expense') {
        const totalOut = tx.amount + feeVal;
        balanceDelta = isCreditCard ? totalOut : -totalOut;
        await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          balanceDelta,
          tx.accountId,
        ]);
      }
    }

    const newTx: Transaction = {
      id,
      accountId: tx.accountId,
      toAccountId: tx.toAccountId,
      categoryId: tx.categoryId,
      type: tx.type,
      amount: tx.amount,
      fee: feeVal,
      description: tx.description.trim(),
      merchantName: tx.merchantName,
      date: tx.date,
      isFromPlaid: false,
      recurringId: tx.recurringId,
      isAntExpense: Boolean(tx.isAntExpense || tx.categoryId === 'cat-ant'),
      isApplied: shouldApplyNow,
      remitCountry: tx.remitCountry,
      remitRate: tx.remitRate && tx.remitRate > 0 ? tx.remitRate : undefined,
      loanId: tx.loanId,
    };

    setTransactions((prev) => [newTx, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
    if (balanceDelta !== 0) {
      setAccounts((prev) =>
        prev.map((a) => (a.id === tx.accountId ? { ...a, balance: a.balance + balanceDelta } : a))
      );
    }
    hapticSuccess();
    void awardXp('register', id);
  };

  const transferBetweenAccounts = async ({
    fromAccountId,
    toAccountId,
    amount,
    fee = 0,
    description,
    date,
    loanId,
  }: TransferParams) => {
    if (fromAccountId === toAccountId || amount <= 0) return;

    const db = await getDb();
    const fromAcc = accounts.find((a) => a.id === fromAccountId);
    const toAcc = accounts.find((a) => a.id === toAccountId);
    const cleanFee = fee > 0 ? fee : 0;
    const todayStr = localDateKey();
    const shouldApplyNow = date <= todayStr;

    const txId = `tx-transfer-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const autoDesc =
      description?.trim() ||
      `Transferencia: ${fromAcc?.name || 'Origen'} → ${toAcc?.name || 'Destino'}`;

    await db.runAsync(
      `INSERT INTO transactions (
        id, account_id, to_account_id, category_id, type, amount, fee, description, date, is_from_plaid, is_applied, loan_id
      ) VALUES (?, ?, ?, 'cat-fees', 'transfer', ?, ?, ?, ?, 0, ?, ?)`,
      [
        txId,
        fromAccountId,
        toAccountId,
        amount,
        cleanFee,
        autoDesc,
        date,
        shouldApplyNow ? 1 : 0,
        loanId ?? null,
      ]
    );

    if (shouldApplyNow) {
      await db.runAsync('UPDATE accounts SET balance = balance - ? WHERE id = ?', [
        amount + cleanFee,
        fromAccountId,
      ]);

      if (toAcc?.type === 'credit') {
        await db.runAsync('UPDATE accounts SET balance = MAX(0, balance - ?) WHERE id = ?', [
          amount,
          toAccountId,
        ]);
      } else {
        await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          amount,
          toAccountId,
        ]);
      }
    }

    const newTransfer: Transaction = {
      id: txId,
      accountId: fromAccountId,
      toAccountId,
      categoryId: 'cat-fees',
      type: 'transfer',
      amount,
      fee: cleanFee,
      description: autoDesc,
      date,
      isFromPlaid: false,
      isApplied: shouldApplyNow,
      loanId,
    };

    setTransactions((prev) => [newTransfer, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
    if (shouldApplyNow) {
      setAccounts((prev) =>
        prev.map((a) => {
          if (a.id === fromAccountId) return { ...a, balance: a.balance - (amount + cleanFee) };
          if (a.id === toAccountId) {
            return {
              ...a,
              balance: a.type === 'credit' ? Math.max(0, a.balance - amount) : a.balance + amount,
            };
          }
          return a;
        })
      );
    }
  };

  const revertTxBalanceEffect = async (db: any, target: Transaction) => {
    const feeVal = target.fee || 0;
    const acc = accounts.find((a) => a.id === target.accountId);
    const isCreditCard = acc?.type === 'credit';

    if (target.type === 'transfer' && target.toAccountId) {
      const toAcc = accounts.find((a) => a.id === target.toAccountId);
      await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
        target.amount + feeVal,
        target.accountId,
      ]);
      if (toAcc?.type === 'credit') {
        await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          target.amount,
          target.toAccountId,
        ]);
      } else {
        await db.runAsync('UPDATE accounts SET balance = balance - ? WHERE id = ?', [
          target.amount,
          target.toAccountId,
        ]);
      }
    } else if (target.type === 'income') {
      const netIncome = target.amount - feeVal;
      const reverseDelta = isCreditCard ? netIncome : -netIncome;
      await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
        reverseDelta,
        target.accountId,
      ]);
    } else {
      const totalOut = target.amount + feeVal;
      const reverseDelta = isCreditCard ? -totalOut : totalOut;
      await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
        reverseDelta,
        target.accountId,
      ]);
    }
  };

  const applyTxBalanceEffect = async (
    db: any,
    tx: {
      accountId: string;
      toAccountId?: string;
      type: Transaction['type'];
      amount: number;
      fee?: number;
    }
  ) => {
    const feeVal = tx.fee && tx.fee > 0 ? tx.fee : 0;
    const acc = accounts.find((a) => a.id === tx.accountId);
    const isCreditCard = acc?.type === 'credit';

    if (tx.type === 'transfer' && tx.toAccountId) {
      const toAcc = accounts.find((a) => a.id === tx.toAccountId);
      await db.runAsync('UPDATE accounts SET balance = balance - ? WHERE id = ?', [
        tx.amount + feeVal,
        tx.accountId,
      ]);
      if (toAcc?.type === 'credit') {
        await db.runAsync('UPDATE accounts SET balance = MAX(0, balance - ?) WHERE id = ?', [
          tx.amount,
          tx.toAccountId,
        ]);
      } else {
        await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
          tx.amount,
          tx.toAccountId,
        ]);
      }
    } else if (tx.type === 'income') {
      const netIncome = tx.amount - feeVal;
      const delta = isCreditCard ? -netIncome : netIncome;
      await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
        delta,
        tx.accountId,
      ]);
    } else if (tx.type === 'expense') {
      const totalOut = tx.amount + feeVal;
      const delta = isCreditCard ? totalOut : -totalOut;
      await db.runAsync('UPDATE accounts SET balance = balance + ? WHERE id = ?', [
        delta,
        tx.accountId,
      ]);
    }
  };

  const deleteTransaction = async (txId: string) => {
    const db = await getDb();
    const target = transactions.find((t) => t.id === txId);
    if (!target) return undefined;

    const rawRows = await db.getAllAsync<any>('SELECT * FROM transactions WHERE id = ?', [txId]);
    if (target.isApplied !== false) {
      await revertTxBalanceEffect(db, target);
    }
    await db.runAsync('DELETE FROM transactions WHERE id = ?', [txId]);
    await refreshAll();
    return async () => {
      const restoreDb = await getDb();
      await reinsertRawTransactions(restoreDb, rawRows);
      if (target.isApplied !== false) {
        await applyTxBalanceEffect(restoreDb, {
          accountId: target.accountId,
          toAccountId: target.toAccountId,
          type: target.type,
          amount: target.amount,
          fee: target.fee,
        });
      }
      await refreshAll();
    };
  };

  const updateTransaction = async (
    txId: string,
    updated: {
      accountId: string;
      toAccountId?: string;
      categoryId: string;
      type: Transaction['type'];
      amount: number;
      fee?: number;
      description: string;
      date: string;
      isAntExpense?: boolean;
      remitCountry?: string;
      remitRate?: number;
    }
  ) => {
    const db = await getDb();
    const target = transactions.find((t) => t.id === txId);
    if (!target || updated.amount <= 0) return;

    // 1. Revertir el efecto del movimiento anterior en los saldos (solo si ya se había aplicado)
    if (target.isApplied !== false) {
      await revertTxBalanceEffect(db, target);
    }

    // 2. Actualizar el registro en la base de datos
    const cleanFee = updated.fee && updated.fee > 0 ? updated.fee : 0;
    const isAnt =
      updated.isAntExpense !== undefined
        ? updated.isAntExpense
        : updated.categoryId === 'cat-ant' || Boolean(target.isAntExpense);
    const finalDate = updated.date.trim() || target.date;
    const todayStr = localDateKey();
    const shouldApplyNow = finalDate <= todayStr;

    await db.runAsync(
      `UPDATE transactions
       SET account_id = ?, to_account_id = ?, category_id = ?, type = ?, amount = ?, fee = ?, description = ?, merchant_name = ?, date = ?, is_ant_expense = ?, is_applied = ?, remit_country = ?, remit_rate = ?
       WHERE id = ?`,
      [
        updated.accountId,
        updated.type === 'transfer' ? updated.toAccountId ?? null : null,
        updated.type === 'transfer' ? 'cat-fees' : updated.categoryId,
        updated.type,
        updated.amount,
        cleanFee,
        updated.description.trim(),
        updated.description.trim(),
        finalDate,
        isAnt ? 1 : 0,
        shouldApplyNow ? 1 : 0,
        updated.categoryId === 'cat-remittance' ? updated.remitCountry ?? null : null,
        updated.categoryId === 'cat-remittance' && updated.remitRate && updated.remitRate > 0
          ? updated.remitRate
          : null,
        txId,
      ]
    );

    // 3. Aplicar el nuevo efecto en los saldos (solo si la fecha ya llegó)
    if (shouldApplyNow) {
      await applyTxBalanceEffect(db, {
        accountId: updated.accountId,
        toAccountId: updated.type === 'transfer' ? updated.toAccountId : undefined,
        type: updated.type,
        amount: updated.amount,
        fee: cleanFee,
      });
    }

    await refreshAll();
  };

  const addRecurringItem = async (item: Omit<RecurringItem, 'id' | 'active'>) => {
    const db = await getDb();
    const id = `rec-${Date.now()}`;
    const peopleCount = item.sharedPeopleCount && item.sharedPeopleCount > 1 ? item.sharedPeopleCount : 1;
    const myShare =
      item.isShared && item.myShareAmount !== undefined
        ? item.myShareAmount
        : item.isShared
        ? item.amount / peopleCount
        : item.amount;

    await db.runAsync(
      `INSERT INTO recurring_items (
        id, title, amount, type, category_id, account_id, frequency, next_due_date, postponed_until, reminder_days, active, notes,
        is_shared, shared_with_names, shared_people_count, my_share_amount, reimbursed_this_cycle
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 0)`,
      [
        id,
        item.title.trim(),
        item.amount,
        item.type,
        item.categoryId,
        item.accountId,
        item.frequency,
        item.nextDueDate,
        item.postponedUntil ?? null,
        item.reminderDaysBefore !== undefined ? item.reminderDaysBefore : 1,
        item.notes ?? null,
        item.isShared ? 1 : 0,
        item.sharedWithNames?.trim() || null,
        peopleCount,
        myShare,
      ]
    );
    await refreshAll();
  };

  const updateRecurringItem = async (
    recurringId: string,
    updates: {
      title: string;
      amount: number;
      type: 'expense' | 'income';
      categoryId: string;
      accountId: string;
      frequency: RecurringItem['frequency'];
      nextDueDate: string;
      reminderDaysBefore?: number;
      notes?: string;
    }
  ) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE recurring_items
       SET title = ?, amount = ?, type = ?, category_id = ?, account_id = ?,
           frequency = ?, next_due_date = ?, reminder_days = ?, notes = ?
       WHERE id = ?`,
      [
        updates.title.trim(),
        updates.amount,
        updates.type,
        updates.categoryId,
        updates.accountId,
        updates.frequency,
        updates.nextDueDate,
        updates.reminderDaysBefore !== undefined ? updates.reminderDaysBefore : 1,
        updates.notes?.trim() || null,
        recurringId,
      ]
    );
    await refreshAll();
  };

  const updateRecurringReminderDays = async (recurringId: string, reminderDaysBefore: number) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE recurring_items SET reminder_days = ? WHERE id = ?`,
      [reminderDaysBefore, recurringId]
    );
    await refreshAll();
  };

  const toggleRecurringReimbursed = async (recurringId: string) => {
    const target = recurringItems.find((r) => r.id === recurringId);
    if (!target) return;
    const db = await getDb();
    const nextVal = target.reimbursedThisCycle ? 0 : 1;
    await db.runAsync(
      `UPDATE recurring_items SET reimbursed_this_cycle = ? WHERE id = ?`,
      [nextVal, recurringId]
    );
    await refreshAll();
  };

  const updateRecurringSharing = async (
    recurringId: string,
    params: {
      isShared: boolean;
      sharedWithNames?: string;
      sharedPeopleCount?: number;
      myShareAmount?: number;
    }
  ) => {
    const db = await getDb();
    await db.runAsync(
      `UPDATE recurring_items
       SET is_shared = ?, shared_with_names = ?, shared_people_count = ?, my_share_amount = ?
       WHERE id = ?`,
      [
        params.isShared ? 1 : 0,
        params.sharedWithNames?.trim() || null,
        params.sharedPeopleCount || 1,
        params.myShareAmount ?? 0,
        recurringId,
      ]
    );
    await refreshAll();
  };

  const confirmRecurringItem = async (
    recurringId: string,
    customAmount?: number,
    customFee?: number
  ) => {
    if (confirmingRecIdsRef.current.has(recurringId)) return;
    const item = recurringItems.find((r) => r.id === recurringId);
    if (!item) return;

    confirmingRecIdsRef.current.add(recurringId);
    try {
      const db = await getDb();
      const fresh = await db.getFirstAsync<{ next_due_date: string }>(
        'SELECT next_due_date FROM recurring_items WHERE id = ? AND active = 1',
        [recurringId]
      );
      if (!fresh || fresh.next_due_date !== item.nextDueDate) {
        return;
      }

      const finalAmount = customAmount !== undefined ? customAmount : item.amount;
      const today = localDateKey();

      await addTransaction({
        accountId: item.accountId,
        categoryId: item.categoryId,
        type: item.type,
        amount: finalAmount,
        fee: customFee || 0,
        description: item.title,
        date: today,
        recurringId: item.id,
      });

      // Si es un pago compartido y aún no le han pagado, enviar la parte de cada persona a Préstamos
      if (item.isShared && !item.reimbursedThisCycle && item.type === 'expense') {
        const shares = computeSharedPersonShares({
          totalAmount: finalAmount,
          myShareAmount: item.myShareAmount,
          sharedPeopleCount: item.sharedPeopleCount,
          sharedWithNames: item.sharedWithNames,
        });

        const baseStamp = Date.now();
        for (let idx = 0; idx < shares.length; idx++) {
          const share = shares[idx];
          if (share.amount <= 0) continue;

          const existingLoan = await db.getFirstAsync<{ id: string; total_amount: number }>(
            `SELECT id, total_amount FROM loans
             WHERE is_settled = 0
               AND direction = 'lent'
               AND LOWER(TRIM(COALESCE(category, ''))) = LOWER(TRIM(?))
               AND LOWER(TRIM(person_name)) = LOWER(TRIM(?))
             LIMIT 1`,
            [item.title, share.personName]
          );

          if (existingLoan) {
            const newTotal = roundMoney2(Number(existingLoan.total_amount) + share.amount);
            await db.runAsync(
              `UPDATE loans SET total_amount = ?, date = ?, notes = ? WHERE id = ?`,
              [
                newTotal,
                today,
                `Parte de ${item.title} · ${today}`,
                existingLoan.id,
              ]
            );
          } else {
            const loanId = `loan-shared-${baseStamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
            await db.runAsync(
              `INSERT INTO loans (id, person_name, direction, total_amount, paid_amount, fee, category, notes, date, due_date, is_settled, account_id)
               VALUES (?, ?, 'lent', ?, 0, 0, ?, ?, ?, NULL, 0, ?)`,
              [
                loanId,
                share.personName,
                share.amount,
                item.title,
                `Parte de ${item.title} · ${today}`,
                today,
                item.accountId,
              ]
            );
          }
        }
      }

      const nextCycleDate = calculateNextCycleDate(item.nextDueDate, item.frequency);
      await db.runAsync(
        `UPDATE recurring_items SET next_due_date = ?, postponed_until = NULL, reimbursed_this_cycle = 0 WHERE id = ?`,
        [nextCycleDate, recurringId]
      );
      await refreshAll();
      hapticSuccess();
      if (localDateKey() <= item.nextDueDate) {
        void awardXp('pay_on_time', `${item.id}:${item.nextDueDate}`);
      }
    } finally {
      confirmingRecIdsRef.current.delete(recurringId);
    }
  };

  const postponeRecurringItem = async (recurringId: string, daysToPostpone: number) => {
    const item = recurringItems.find((r) => r.id === recurringId);
    if (!item) return;

    const baseDate = item.postponedUntil || item.nextDueDate;
    const newDate = addDaysToDate(baseDate, daysToPostpone);

    const db = await getDb();
    await db.runAsync(
      `UPDATE recurring_items SET next_due_date = ?, postponed_until = ? WHERE id = ?`,
      [newDate, newDate, recurringId]
    );
    await refreshAll();
    hapticSuccess();
  };

  const postponeRecurringToDate = async (recurringId: string, nextDate: string) => {
    const item = recurringItems.find((r) => r.id === recurringId);
    if (!item || !nextDate) return;

    const db = await getDb();
    await db.runAsync(
      `UPDATE recurring_items SET next_due_date = ?, postponed_until = ? WHERE id = ?`,
      [nextDate, nextDate, recurringId]
    );
    await refreshAll();
    hapticSuccess();
  };

  const skipRecurringCycle = async (recurringId: string) => {
    const item = recurringItems.find((r) => r.id === recurringId);
    if (!item) return;

    const nextCycleDate = calculateNextCycleDate(item.nextDueDate, item.frequency);
    const db = await getDb();
    await db.runAsync(
      `UPDATE recurring_items SET next_due_date = ?, postponed_until = NULL WHERE id = ?`,
      [nextCycleDate, recurringId]
    );
    await refreshAll();
  };

  const deleteRecurringItem = async (recurringId: string) => {
    const target = recurringItems.find((r) => r.id === recurringId);
    const db = await getDb();
    await db.runAsync('DELETE FROM recurring_items WHERE id = ?', [recurringId]);
    await refreshAll();
    if (!target) return undefined;
    return async () => {
      const restoreDb = await getDb();
      await restoreDb.runAsync(
        `INSERT OR REPLACE INTO recurring_items (
          id, title, amount, type, category_id, account_id, frequency, next_due_date, postponed_until, reminder_days, active, notes,
          is_shared, shared_with_names, shared_people_count, my_share_amount, reimbursed_this_cycle
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          target.id,
          target.title,
          target.amount,
          target.type,
          target.categoryId,
          target.accountId,
          target.frequency,
          target.nextDueDate,
          target.postponedUntil ?? null,
          target.reminderDaysBefore ?? 1,
          target.active ? 1 : 0,
          target.notes ?? null,
          target.isShared ? 1 : 0,
          target.sharedWithNames ?? null,
          target.sharedPeopleCount ?? 1,
          target.myShareAmount ?? 0,
          target.reimbursedThisCycle ? 1 : 0,
        ]
      );
      await refreshAll();
    };
  };

  const resetToZero = async () => {
    const db = await getDb();
    await db.execAsync(`
      DELETE FROM transactions;
      DELETE FROM recurring_items;
      DELETE FROM accounts;
      DELETE FROM monthly_budgets;
      DELETE FROM savings_goals;
      DELETE FROM goal_contributions;
      DELETE FROM loan_payments;
      DELETE FROM loans;
      DELETE FROM installment_debts;
    `);
    await db.runAsync("DELETE FROM app_settings WHERE key IN ('welcome_seen', 'installment_payment_log')");
    setWelcomeSeenState(false);
    setInstallmentPaymentLog([]);
    await seedDefaultCategoriesOnly(db);
    await clearXpEvents();
    await refreshAll();
  };

  const exportBackupJson = (): string => {
    const payload: AppBackupPayload = {
      version: 3,
      exportedAt: new Date().toISOString(),
      accounts,
      categories,
      transactions,
      recurringItems,
      monthlyBudgets,
      savingsGoals,
      goalContributions,
      loans,
      loanPayments,
      installmentDebts,
      xpEvents: getCachedXpEvents(),
    };
    return JSON.stringify(payload, null, 2);
  };

  const importBackupJson = async (rawJson: string) => {
    const parsed: AppBackupPayload = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.categories)) {
      throw new Error('Formato de respaldo inválido');
    }

    // 1. Guardar respaldo local automático de seguridad antes de reemplazar los datos
    try {
      const safetyJson = exportBackupJson();
      const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
      if (baseDir) {
        const folderUri = `${baseDir}PerkWallet_Respaldos/`;
        const folderInfo = await FileSystem.getInfoAsync(folderUri);
        if (!folderInfo.exists) {
          await FileSystem.makeDirectoryAsync(folderUri, { intermediates: true });
        }
        await FileSystem.writeAsStringAsync(`${folderUri}PerkWallet_PreRestoreBackup.json`, safetyJson, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        await FileSystem.writeAsStringAsync(`${folderUri}PerkWallet_AutoBackup.json`, safetyJson, {
          encoding: FileSystem.EncodingType.UTF8,
        });
      }
    } catch (backupErr) {
      console.log('Safety backup before restore skipped:', backupErr);
    }

    const db = await getDb();

    // 2. Reemplazar todo dentro de una transacción atómica de SQLite (rollback automático si algo falla)
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM transactions');
      await db.runAsync('DELETE FROM recurring_items');
      await db.runAsync('DELETE FROM accounts');
      await db.runAsync('DELETE FROM categories');
      await db.runAsync('DELETE FROM monthly_budgets');
      await db.runAsync('DELETE FROM savings_goals');
      await db.runAsync('DELETE FROM goal_contributions');
      await db.runAsync('DELETE FROM loan_payments');
      await db.runAsync('DELETE FROM loans');
      await db.runAsync('DELETE FROM installment_debts');

      for (const c of parsed.categories) {
        await db.runAsync(
          `INSERT INTO categories (id, name, type, color, icon, is_custom) VALUES (?, ?, ?, ?, ?, ?)`,
          [c.id, c.name, c.type, c.color, c.icon, c.isCustom ? 1 : 0]
        );
      }
      await seedDefaultCategoriesOnly(db);

      for (let i = 0; i < parsed.accounts.length; i++) {
        const a = parsed.accounts[i];
        await db.runAsync(
          `INSERT INTO accounts (
            id, name, institution, mask, type, balance, currency,
            include_in_total, is_plaid_connected, plaid_account_id, plaid_item_id, color, last_synced_at,
            owner_name, is_other_person, holder_name, credit_limit, closing_day, due_day, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            a.id,
            a.name,
            a.institution,
            a.mask ?? null,
            a.type,
            a.balance,
            a.currency || 'USD',
            a.includeInTotal ? 1 : 0,
            a.isPlaidConnected ? 1 : 0,
            a.plaidAccountId ?? null,
            a.plaidItemId ?? null,
            a.color,
            a.lastSyncedAt ?? null,
            a.ownerName ?? null,
            a.isOtherPerson !== undefined ? (a.isOtherPerson ? 1 : 0) : null,
            a.holderName ?? null,
            a.creditLimit ?? 0,
            a.closingDay ?? 0,
            a.dueDay ?? 0,
            a.sortOrder ?? i,
          ]
        );
      }

      for (const t of parsed.transactions || []) {
        await db.runAsync(
          `INSERT INTO transactions (
            id, account_id, to_account_id, category_id, type, amount, fee, description, merchant_name, date, is_from_plaid, plaid_transaction_id, recurring_id, is_ant_expense, is_applied, remit_country, remit_rate, loan_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            t.id,
            t.accountId,
            t.toAccountId ?? null,
            t.categoryId,
            t.type,
            t.amount,
            t.fee ?? 0,
            t.description,
            t.merchantName ?? null,
            t.date,
            t.isFromPlaid ? 1 : 0,
            t.plaidTransactionId ?? null,
            t.recurringId ?? null,
            t.isAntExpense ? 1 : 0,
            t.isApplied === false ? 0 : 1,
            t.remitCountry ?? null,
            t.remitRate ?? null,
            t.loanId ?? null,
          ]
        );
      }

      for (const r of parsed.recurringItems || []) {
        await db.runAsync(
          `INSERT INTO recurring_items (
            id, title, amount, type, category_id, account_id, frequency, next_due_date, postponed_until, reminder_days, active, notes,
            is_shared, shared_with_names, shared_people_count, my_share_amount, reimbursed_this_cycle
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id,
            r.title,
            r.amount,
            r.type,
            r.categoryId,
            r.accountId,
            r.frequency,
            r.nextDueDate,
            r.postponedUntil ?? null,
            r.reminderDaysBefore !== undefined ? r.reminderDaysBefore : 1,
            r.active ? 1 : 0,
            r.notes ?? null,
            r.isShared ? 1 : 0,
            r.sharedWithNames ?? null,
            r.sharedPeopleCount ?? 1,
            r.myShareAmount ?? 0,
            r.reimbursedThisCycle ? 1 : 0,
          ]
        );
      }

      for (const b of parsed.monthlyBudgets || []) {
        await db.runAsync(
          `INSERT INTO monthly_budgets (id, title, limit_amount, category_id, manual_spent, color, icon)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [b.id, b.title, b.limitAmount, b.categoryId ?? null, b.manualSpent || 0, b.color, b.icon]
        );
      }

      for (const g of parsed.savingsGoals || []) {
        const targetDate = g.targetDate ?? g.deadline ?? null;
        await db.runAsync(
          `INSERT INTO savings_goals (id, title, target_amount, saved_amount, color, icon, deadline, target_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [g.id, g.title, g.targetAmount, g.savedAmount || 0, g.color, g.icon, targetDate, targetDate]
        );
      }

      for (const gc of parsed.goalContributions || []) {
        await db.runAsync(
          `INSERT INTO goal_contributions (id, goal_id, amount, date) VALUES (?, ?, ?, ?)`,
          [gc.id, gc.goalId, gc.amount || 0, gc.date]
        );
      }

      for (const l of parsed.loans || []) {
        await db.runAsync(
          `INSERT INTO loans (id, person_name, direction, total_amount, paid_amount, fee, category, notes, date, due_date, is_settled, account_id, source_account_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            l.id,
            l.personName,
            l.direction,
            l.totalAmount,
            l.paidAmount || 0,
            l.fee ?? 0,
            l.category ?? null,
            l.notes ?? null,
            l.date,
            l.dueDate ?? null,
            l.isSettled ? 1 : 0,
            l.accountId ?? null,
            l.sourceAccountId ?? null,
          ]
        );
      }

      for (const lp of parsed.loanPayments || []) {
        await db.runAsync(
          `INSERT INTO loan_payments (id, loan_id, amount, date, account_id, note)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            lp.id,
            lp.loanId,
            lp.amount || 0,
            lp.date,
            lp.accountId ?? null,
            lp.note ?? null,
          ]
        );
      }

      for (const d of parsed.installmentDebts || []) {
        await db.runAsync(
          `INSERT INTO installment_debts (
            id, title, platform, total_amount, remaining_balance, minimum_payment,
            interest_rate, due_dates, installments_total, installments_paid, color, icon,
            frequency, first_due_date, reminder_days, account_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            d.id,
            d.title,
            d.platform || 'Affirm',
            d.totalAmount,
            d.remainingBalance,
            d.minimumPayment || 0,
            d.interestRate || 0,
            d.dueDates || 'Mensual',
            d.installmentsTotal || 4,
            d.installmentsPaid || 0,
            d.color || '#38BDF8',
            d.icon || 'card-outline',
            d.frequency || 'monthly',
            d.firstDueDate ?? null,
            d.reminderDaysBefore ?? 1,
            d.accountId ?? null,
          ]
        );
      }
    });

    if (Array.isArray((parsed as any).xpEvents)) {
      await importXpEvents((parsed as any).xpEvents);
    }

    await refreshAll();
  };

  const connectGoogleDrive = useCallback(async (email?: string) => {
    const chosenEmail = email?.trim() || userProfile.email?.trim() || '';
    setIsDriveConnected(true);
    setDriveEmail(chosenEmail);
    const db = await getDb();
    await db.runAsync("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('drive_connected', '1')");
    await db.runAsync("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('drive_email', ?)", [chosenEmail]);
  }, [userProfile.email]);

  const disconnectGoogleDrive = useCallback(async () => {
    setIsDriveConnected(false);
    const db = await getDb();
    await db.runAsync("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('drive_connected', '0')");
  }, []);

  const toggleAutoDriveBackup = useCallback(async (enabled: boolean) => {
    setAutoDriveBackupEnabled(enabled);
    const db = await getDb();
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('auto_drive_backup_enabled', ?)",
      [enabled ? '1' : '0']
    );
  }, []);

  const performSilentBackup = useCallback(async () => {
    try {
      const json = exportBackupJson();
      const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
      if (baseDir) {
        const folderUri = `${baseDir}PerkWallet_Respaldos/`;
        const folderInfo = await FileSystem.getInfoAsync(folderUri);
        if (!folderInfo.exists) {
          await FileSystem.makeDirectoryAsync(folderUri, { intermediates: true });
        }
        const fileUri = `${folderUri}PerkWallet_AutoBackup.json`;
        await FileSystem.writeAsStringAsync(fileUri, json, {
          encoding: FileSystem.EncodingType.UTF8,
        });
      }
      if (isDriveConnected && isGoogleAvailable()) {
        const at = await autoDriveBackupIfDue(withXp(exportBackupJson()), lastDriveBackupAt);
        if (at) await recordDriveBackupTimestamp();
      } else {
        await recordDriveBackupTimestamp();
      }
      void awardXp('backup', localDateKey());
    } catch (err) {
      console.log('Silent auto backup skipped:', err);
    }
  }, [exportBackupJson, isDriveConnected, lastDriveBackupAt, recordDriveBackupTimestamp]);

  // Auto-backup al iniciar la app o al pasar a segundo plano / salir
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (autoDriveBackupEnabled && isDriveConnected) {
        if (nextAppState === 'active' || nextAppState === 'background') {
          performSilentBackup();
        }
      }
    });
    return () => {
      subscription.remove();
    };
  }, [autoDriveBackupEnabled, isDriveConnected, performSilentBackup]);

  const getCategoryBreakdown = useCallback(
    (
      type: 'expense' | 'income',
      accountFilterId?: string,
      yearMonthFilter?: string
    ): CategoryBreakdown[] => {
      const relevantTx = transactions.filter(
        (t) =>
          (!accountFilterId || accountFilterId === 'all' || t.accountId === accountFilterId) &&
          (!yearMonthFilter || yearMonthFilter === 'all' || t.date.startsWith(yearMonthFilter))
      );

      const map = new Map<string, { total: number; count: number }>();
      let grandTotal = 0;

      for (const tx of relevantTx) {
        if (tx.type === type) {
          const prev = map.get(tx.categoryId) || { total: 0, count: 0 };
          map.set(tx.categoryId, {
            total: prev.total + tx.amount,
            count: prev.count + 1,
          });
          grandTotal += tx.amount;
        }

        if (type === 'expense' && tx.fee && tx.fee > 0) {
          const prevFee = map.get('cat-fees') || { total: 0, count: 0 };
          map.set('cat-fees', {
            total: prevFee.total + tx.fee,
            count: prevFee.count + 1,
          });
          grandTotal += tx.fee;
        }
      }

      if (grandTotal === 0) return [];

      const result: CategoryBreakdown[] = [];
      for (const [categoryId, stats] of map.entries()) {
        const cat = categories.find((c) => c.id === categoryId);
        result.push({
          categoryId,
          categoryName: cat ? cat.name : 'Comisiones / Otros',
          color: cat ? cat.color : '#94A3B8',
          icon: cat ? cat.icon : 'card-outline',
          total: stats.total,
          percentage: (stats.total / grandTotal) * 100,
          count: stats.count,
        });
      }

      return result.sort((a, b) => b.total - a.total);
    },
    [transactions, categories]
  );

  const contextValue = useMemo<FinanceContextType>(
    () => ({
      loading,
      accounts,
      categories,
      accountMap,
      categoryMap,
      transactions,
      recurringItems,
      monthlyBudgets,
      savingsGoals,
      goalContributions,
      loans,
      loanPayments,
      installmentDebts,
      installmentPaymentLog,
      installmentsView,
      updateInstallmentsView,
      lastDriveBackupAt,
      recordDriveBackupTimestamp,
      includedTotalBalance,
      ownSavingsBalance,
      excludedTotalBalance,
      otherPeopleTotalBalance,
      netWorthBalance,
      hideOtherMoney,
      toggleHideOtherMoney,
      hideSavings,
      toggleHideSavings,
      isOtherPersonAccount,
      isOwnSavingsAccount,
      toggleAccountIncludeInTotal,
      addManualAccount,
      connectCustomUSBank,
      updateAccount,
      updateAccountBalanceAndMask,
      updateCreditCardDetails,
      deleteAccount,
      reorderAccounts,
      moveAccount,
      addCategory,
      updateCategory,
      deleteCategory,
      addMonthlyBudget,
      updateMonthlyBudget,
      addManualSpendToBudget,
      deleteMonthlyBudget,
      getBudgetSpentAmount,
      addSavingsGoal,
      updateSavingsGoal,
      updateSavingsGoalAmount,
      deleteSavingsGoal,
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
      addTransaction,
      updateTransaction,
      importBankMovementsText,
      transferBetweenAccounts,
      deleteTransaction,
      addRecurringItem,
      updateRecurringItem,
      updateRecurringReminderDays,
      toggleRecurringReimbursed,
      updateRecurringSharing,
      confirmRecurringItem,
      postponeRecurringItem,
      postponeRecurringToDate,
      skipRecurringCycle,
      deleteRecurringItem,
      getCategoryBreakdown,
      userProfile,
      securitySettings,
      biometricUnlock,
      privacyMode,
      lastMonthSummary,
      hasCompletedOnboarding,
      welcomeSeen,
      updateUserProfile,
      updateSecuritySettings,
      setBiometricUnlock,
      setPrivacyMode,
      markMonthSummaryShown,
      setHasCompletedOnboarding,
      markWelcomeSeen,
      loginUser,
      logoutUser,
      isDriveConnected,
      driveEmail,
      connectGoogleDrive,
      disconnectGoogleDrive,
      autoDriveBackupEnabled,
      toggleAutoDriveBackup,
      performSilentBackup,
      resetToZero,
      exportBackupJson,
      importBackupJson,
      refreshAll,
    }),
    [
      loading,
      accounts,
      categories,
      accountMap,
      categoryMap,
      transactions,
      recurringItems,
      monthlyBudgets,
      savingsGoals,
      goalContributions,
      loans,
      loanPayments,
      installmentDebts,
      installmentPaymentLog,
      installmentsView,
      lastDriveBackupAt,
      includedTotalBalance,
      ownSavingsBalance,
      excludedTotalBalance,
      otherPeopleTotalBalance,
      netWorthBalance,
      hideOtherMoney,
      hideSavings,
      isOtherPersonAccount,
      isOwnSavingsAccount,
      userProfile,
      securitySettings,
      biometricUnlock,
      privacyMode,
      lastMonthSummary,
      hasCompletedOnboarding,
      welcomeSeen,
      isDriveConnected,
      driveEmail,
      autoDriveBackupEnabled,
      refreshAll,
      updateInstallmentsView,
      setPrivacyMode,
      markMonthSummaryShown,
      markWelcomeSeen,
    ]
  );

  return (
    <FinanceContext.Provider value={contextValue}>
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextType {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance debe usarse dentro de un FinanceProvider');
  }
  return ctx;
}
