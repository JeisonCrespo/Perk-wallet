import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { BankAccount, InstallmentDebt, LoanRecord, RecurringItem } from '../types/finance';
import { formatMoney } from '../constants/currencies';
import { localDateKey } from '../utils/dates';
import { getNextDueDate } from '../utils/installmentDates';

const SHORT_MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function getNextMonthlyOccurrence(
  dayOfMonth: number,
  referenceDate: Date = new Date()
): { date: Date; label: string; daysUntil: number } {
  const safeDay = Math.max(1, Math.min(31, Math.round(dayOfMonth)));
  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  const lastDayCurrent = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    0
  ).getDate();
  let candidate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    Math.min(safeDay, lastDayCurrent)
  );

  if (candidate.getTime() < todayStart.getTime()) {
    const lastDayNext = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() + 2,
      0
    ).getDate();
    candidate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() + 1,
      Math.min(safeDay, lastDayNext)
    );
  }

  const daysUntil = Math.round((candidate.getTime() - todayStart.getTime()) / 86400000);
  const label = `${candidate.getDate()} ${SHORT_MONTHS_ES[candidate.getMonth()]}`;
  return { date: candidate, label, daysUntil };
}

export const ANDROID_CHANNEL_ID = 'recordatorios-recurrentes';

// Configuración para que las notificaciones aparezcan con banner y sonido incluso con la app abierta
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch {
  // En entornos donde no esté disponible el módulo nativo aún
}

export async function requestAndroidNotificationPermissions(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Recordatorios de Pagos e Ingresos Recurrentes',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#38BDF8',
        sound: 'default',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

/**
 * Envía una notificación local en Android en 2 segundos para probar que las alertas funcionan
 */
export async function sendTestNotificationNow(): Promise<boolean> {
  const granted = await requestAndroidNotificationPermissions();
  if (!granted) return false;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🔔 Perk Wallet • Recordatorios Activos',
        body: '¡Tus notificaciones en Android funcionan! Te avisaremos 1 o 2 días antes de cada pago recurrente.',
        sound: 'default',
        color: '#38BDF8',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

async function cancelNonDailyNotifications(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notif of scheduled) {
      if (notif.identifier !== 'daily-expense-reminder') {
        await Notifications.cancelScheduledNotificationAsync(notif.identifier);
      }
    }
  } catch {}
}

/**
 * Sincroniza todos los recordatorios en Android para los gastos e ingresos recurrentes activos
 * Programa aviso 1 o 2 días antes (según reminderDaysBefore) + aviso el mismo día de vencimiento a las 9:00 AM.
 */
export async function syncRecurringNotifications(items: RecurringItem[]): Promise<number> {
  try {
    const granted = await requestAndroidNotificationPermissions();
    if (!granted) return 0;

    await cancelNonDailyNotifications();

    const now = new Date();
    let scheduledCount = 0;

    for (const item of items) {
      if (!item.active) continue;

      const effectiveDateStr = item.postponedUntil || item.nextDueDate;
      const parts = effectiveDateStr.split('-').map(Number);
      if (parts.length !== 3) continue;

      const [year, month, day] = parts;
      const daysBefore = item.reminderDaysBefore ?? 1;

      // 1. Notificación N días antes (1 o 2 días antes a las 09:00 AM)
      if (daysBefore > 0) {
        const advanceDate = new Date(year, month - 1, day - daysBefore, 9, 0, 0);
        if (advanceDate.getTime() > now.getTime()) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `⏰ Recordatorio (${daysBefore} ${daysBefore === 1 ? 'día' : 'días'} antes): ${item.title}`,
              body: `${
                item.type === 'expense' ? 'Pago programado' : 'Ingreso esperado'
              } de $${item.amount.toFixed(2)} para el ${effectiveDateStr}. Recuerda confirmarlo o posponerlo.`,
              sound: 'default',
              color: '#38BDF8',
              data: { recurringId: item.id, type: 'advance_reminder' },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: advanceDate,
              channelId: ANDROID_CHANNEL_ID,
            },
          });
          scheduledCount++;
        }
      }

      // 2. Notificación el mismo día del vencimiento a las 09:00 AM
      const dueDateMorning = new Date(year, month - 1, day, 9, 0, 0);
      if (dueDateMorning.getTime() > now.getTime()) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `📅 Hoy vence: ${item.title} ($${item.amount.toFixed(2)})`,
            body: `No se descontará solo. Entra a Perk Wallet para confirmar o posponer este movimiento.`,
            sound: 'default',
            color: '#F59E0B',
            data: { recurringId: item.id, type: 'due_day' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: dueDateMorning,
            channelId: ANDROID_CHANNEL_ID,
          },
        });
        scheduledCount++;
      }
    }

    return scheduledCount;
  } catch {
    return 0;
  }
}

/**
 * Sincroniza notificaciones completas en Android para Recurrentes, Cuotas (BNPL/Affirm) y Préstamos
 */
export async function syncAllNotifications(
  recurringItems: RecurringItem[],
  installmentDebts: InstallmentDebt[] = [],
  loans: LoanRecord[] = [],
  accounts: BankAccount[] = []
): Promise<number> {
  try {
    const granted = await requestAndroidNotificationPermissions();
    if (!granted) return 0;

    await cancelNonDailyNotifications();
    const now = new Date();
    let scheduledCount = 0;

    // 1. Recurrentes
    for (const item of recurringItems) {
      if (!item.active) continue;
      const effectiveDateStr = item.postponedUntil || item.nextDueDate;
      const parts = effectiveDateStr.split('-').map(Number);
      if (parts.length !== 3) continue;

      const [year, month, day] = parts;
      const daysBefore = item.reminderDaysBefore ?? 1;

      if (daysBefore > 0) {
        const advanceDate = new Date(year, month - 1, day - daysBefore, 9, 0, 0);
        if (advanceDate.getTime() > now.getTime()) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `⏰ Recordatorio (${daysBefore}d antes): ${item.title}`,
              body: `${item.type === 'expense' ? 'Pago' : 'Ingreso'} de $${item.amount.toFixed(2)} para el ${effectiveDateStr}.`,
              sound: 'default',
              color: '#38BDF8',
              data: { id: item.id, type: 'recurring' },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: advanceDate,
              channelId: ANDROID_CHANNEL_ID,
            },
          });
          scheduledCount++;
        }
      }

      const dueDateMorning = new Date(year, month - 1, day, 9, 0, 0);
      if (dueDateMorning.getTime() > now.getTime()) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `📅 Hoy vence: ${item.title} ($${item.amount.toFixed(2)})`,
            body: `Entra a Perk Wallet para confirmar o posponer este movimiento.`,
            sound: 'default',
            color: '#F59E0B',
            data: { id: item.id, type: 'recurring_today' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: dueDateMorning,
            channelId: ANDROID_CHANNEL_ID,
          },
        });
        scheduledCount++;
      }
    }

    // 2. Cuotas / Affirm / Klarna
    for (const debt of installmentDebts) {
      if (debt.remainingBalance <= 0) continue;

      // Calcular la fecha de la próxima cuota (cuota # installmentsPaid + 1)
      const targetDateStr = getNextDueDate(debt);
      if (!targetDateStr) continue;

      const parts = targetDateStr.split('-').map(Number);
      if (parts.length !== 3) continue;
      const [year, month, day] = parts;
      const daysBefore = debt.reminderDaysBefore ?? 1;

      if (daysBefore > 0) {
        const advanceDate = new Date(year, month - 1, day - daysBefore, 9, 0, 0);
        if (advanceDate.getTime() > now.getTime()) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `💳 Cuota por vencer: ${debt.platform} (${debt.title})`,
              body: `Vence el ${targetDateStr}. Cuota mínima: $${debt.minimumPayment.toFixed(2)} (Cuota ${debt.installmentsPaid + 1} de ${debt.installmentsTotal}).`,
              sound: 'default',
              color: '#38BDF8',
              data: { debtId: debt.id, type: 'installment_reminder' },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: advanceDate,
              channelId: ANDROID_CHANNEL_ID,
            },
          });
          scheduledCount++;
        }
      }
    }

    // 3. Préstamos con fecha límite
    for (const loan of loans) {
      if (loan.isSettled || !loan.dueDate) continue;
      const parts = loan.dueDate.split('-').map(Number);
      if (parts.length !== 3) continue;
      const [year, month, day] = parts;

      const advanceDate = new Date(year, month - 1, day - 1, 9, 0, 0);
      if (advanceDate.getTime() > now.getTime()) {
        const isLent = loan.direction === 'lent';
        const isInterAccount = Boolean(loan.sourceAccountId) || loan.category === 'Entre cuentas';
        const remainingStr = (loan.totalAmount - loan.paidAmount).toFixed(2);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: isInterAccount
              ? `⇄ Devolver a cuenta: ${loan.personName}`
              : `🤝 Préstamo: ${loan.personName}`,
            body: isInterAccount
              ? `Mañana vence la fecha para devolver $${remainingStr} a ${loan.personName}.`
              : isLent
              ? `Mañana vence el plazo para que ${loan.personName} te devuelva $${remainingStr}.`
              : `Mañana vence tu fecha para pagarle $${remainingStr} a ${loan.personName}.`,
            sound: 'default',
            color: '#A855F7',
            data: { loanId: loan.id, type: 'loan_reminder' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: advanceDate,
            channelId: ANDROID_CHANNEL_ID,
          },
        });
        scheduledCount++;
      }
    }

    // 4. Tarjetas de crédito: 3 días antes del corte (para bajar al 10%) y 2 días antes de la fecha límite de pago
    for (const acc of accounts) {
      if (acc.type !== 'credit') continue;
      const used = Math.abs(acc.balance);
      const limit = acc.creditLimit || 0;
      const cur = acc.currency || 'USD';

      if (acc.closingDay && acc.closingDay > 0 && limit > 0) {
        const amountToTenPct = used - limit * 0.1;
        if (amountToTenPct > 0) {
          const cutInfo = getNextMonthlyOccurrence(acc.closingDay, now);
          const cutReminder = new Date(
            cutInfo.date.getFullYear(),
            cutInfo.date.getMonth(),
            cutInfo.date.getDate() - 3,
            9,
            0,
            0
          );
          if (cutReminder.getTime() > now.getTime()) {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: `Corte cercano: ${acc.name}`,
                body: `Paga ${formatMoney(amountToTenPct, cur)} de tu ${acc.name} antes del ${cutInfo.label} para quedar en 10%`,
                sound: 'default',
                data: { accountId: acc.id, type: 'credit_cut_10pct' },
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: cutReminder,
                channelId: ANDROID_CHANNEL_ID,
              },
            });
            scheduledCount++;
          }
        }
      }

      if (acc.dueDay && acc.dueDay > 0 && used > 0) {
        const dueInfo = getNextMonthlyOccurrence(acc.dueDay, now);
        const dueReminder = new Date(
          dueInfo.date.getFullYear(),
          dueInfo.date.getMonth(),
          dueInfo.date.getDate() - 2,
          9,
          0,
          0
        );
        if (dueReminder.getTime() > now.getTime()) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Pago próximo: ${acc.name}`,
              body: `Faltan 2 días para la fecha límite de pago (${dueInfo.label}) de tu ${acc.name}.`,
              sound: 'default',
              data: { accountId: acc.id, type: 'credit_due_reminder' },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: dueReminder,
              channelId: ANDROID_CHANNEL_ID,
            },
          });
          scheduledCount++;
        }
      }
    }

    return scheduledCount;
  } catch {
    return 0;
  }
}

/**
 * Programa un recordatorio diario recurrente para que el usuario registre sus gastos
 */
export async function scheduleDailyExpenseReminder(hour: number, minute: number): Promise<boolean> {
  const granted = await requestAndroidNotificationPermissions();
  if (!granted) return false;

  try {
    await Notifications.cancelScheduledNotificationAsync('daily-expense-reminder');
  } catch {}

  try {
    await Notifications.scheduleNotificationAsync({
      identifier: 'daily-expense-reminder',
      content: {
        title: '✍️ ¿Registraste tus gastos de hoy?',
        body: 'Mantén tus finanzas al día. Tómate 10 segundos para registrar compras, salidas o transferencias.',
        sound: 'default',
        color: '#10B981',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelDailyExpenseReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync('daily-expense-reminder');
  } catch {}
}
