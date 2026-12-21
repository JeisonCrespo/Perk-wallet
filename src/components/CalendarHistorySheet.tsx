import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { F, R, T, useUI } from '../ui/theme';
import { BottomSheet, TransactionItem } from '../ui/blocks';
import { Card, Chip, Divider, EmptyStateCard, IconTile, MonthStepper, Row } from '../ui/components';
import { BankAccount, Category, Transaction } from '../types/finance';
import { formatMoney } from '../constants/currencies';
import { shortName } from '../utils/formatters';
import { ArrowLeftRight, Calendar } from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrivacy } from '../ui/features';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const WEEKDAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

interface CalendarHistorySheetProps {
  visible: boolean;
  onClose: () => void;
  calMonth: { year: number; month: number };
  setCalMonth: React.Dispatch<React.SetStateAction<{ year: number; month: number }>>;
  selectedCalDate: string;
  setSelectedCalDate: (date: string) => void;
  today: string;
  transactions: Transaction[];
  accountMap: Map<string, BankAccount>;
  categoryMap: Map<string, Category>;
  currency: string;
  onSelectTransaction: (tx: Transaction) => void;
}

export function CalendarHistorySheet({
  visible,
  onClose,
  calMonth,
  setCalMonth,
  selectedCalDate,
  setSelectedCalDate,
  today,
  transactions,
  accountMap,
  categoryMap,
  currency,
  onSelectTransaction,
}: CalendarHistorySheetProps) {
  const { c } = useUI();
  const { mask } = usePrivacy();
  if (!visible) return null;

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
    <BottomSheet visible={visible} title="Historial por día" onClose={onClose}>
      <MonthStepper
        label={`${MONTH_NAMES[calMonth.month]} ${calMonth.year}`}
        onPrev={() =>
          setCalMonth((prev) =>
            prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
          )
        }
        onNext={() =>
          setCalMonth((prev) =>
            prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
          )
        }
      />

      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={[T.captionStrong, { width: '14.28%', textAlign: 'center', color: c.textMuted }]}>
            {w}
          </Text>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((dayNum, idx) => {
          if (dayNum === null) {
            return <View key={`empty-${idx}`} style={{ width: '14.28%', height: 42 }} />;
          }
          const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
          const isSelected = selectedCalDate === dateStr;
          const isToday = today === dateStr;
          const txsForDay = transactions.filter((t) => t.date === dateStr);
          const hasInc = txsForDay.some((t) => t.type === 'income');
          const hasExp = txsForDay.some((t) => t.type === 'expense');
          const hasTr = txsForDay.some((t) => t.type === 'transfer');

          return (
            <Pressable
              key={dateStr}
              onPress={() => setSelectedCalDate(dateStr)}
              style={{
                width: '14.28%',
                height: 42,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: R.icon,
                backgroundColor: isSelected ? c.primary : isToday ? c.surfaceAlt : 'transparent',
                borderWidth: isToday && !isSelected ? 1 : 0,
                borderColor: c.info,
              }}
            >
              <Text
                style={{
                  fontFamily: isSelected || isToday ? F.numBold : F.medium,
                  fontSize: 13,
                  color: isSelected ? c.onPrimary : c.text,
                }}
              >
                {dayNum}
              </Text>
              {(hasInc || hasExp || hasTr) ? (
                <View style={{ flexDirection: 'row', gap: 2, marginTop: 2 }}>
                  {hasInc ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? c.onPrimary : c.primary }} /> : null}
                  {hasExp ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? c.onPrimary : c.danger }} /> : null}
                  {hasTr ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSelected ? c.onPrimary : c.info }} /> : null}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Card alt padding={12}>
        <Row between>
          <Text style={[T.captionStrong, { color: c.text }]}>Día: {selectedCalDate}</Text>
          <Row gap={10}>
            <Text style={[T.amountSmall, { color: c.primary }]}>{mask(`+${formatMoney(dayIncome, currency)}`)}</Text>
            <Text style={[T.amountSmall, { color: c.danger }]}>{mask(`−${formatMoney(dayExpense, currency)}`)}</Text>
          </Row>
        </Row>
      </Card>

      {dayTxs.length === 0 ? (
        <EmptyStateCard
          icon={Calendar}
          title="Sin movimientos este día"
          subtitle={`No hubo gastos ni ingresos registrados el ${selectedCalDate}.`}
        />
      ) : (
        <Card padding={0} style={{ paddingHorizontal: 14, paddingVertical: 6 }}>
          {dayTxs.map((tx, i) => {
            const cat = categoryMap.get(tx.categoryId);
            const acc = accountMap.get(tx.accountId);
            const isTransfer = tx.type === 'transfer';
            const accCur = acc?.currency || currency;
            const isMixed = accCur !== currency;
            return (
              <React.Fragment key={tx.id}>
                {i > 0 ? <Divider /> : null}
                <TransactionItem
                  icon={isTransfer ? ArrowLeftRight : undefined}
                  tone={isTransfer ? 'info' : 'neutral'}
                  tile={
                    !isTransfer && cat ? (
                      <IconTile
                        color={cat.color}
                        node={<Ionicons name={cat.icon as any} size={20} color={cat.color} />}
                      />
                    ) : undefined
                  }
                  title={shortName(tx.description)}
                  subtitle={`${tx.recurringId || /\(Recurrente/i.test(tx.description) ? 'Recurrente' : shortName(cat?.name) || 'Movimiento'} · ${acc?.name || 'Cuenta'}${tx.isApplied === false ? ' · Programado' : ''}`}
                  amount={mask(formatMoney(tx.amount, accCur, isMixed ? { withCode: true } : undefined))}
                  kind={tx.type}
                  onPress={() => {
                    onClose();
                    onSelectTransaction(tx);
                  }}
                />
              </React.Fragment>
            );
          })}
        </Card>
      )}
    </BottomSheet>
  );
}
