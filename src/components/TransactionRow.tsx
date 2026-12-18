import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BankAccount, Category, Transaction } from '../types/finance';
import { SmartIcon } from './BrandIcon';
import { ThemeColors, FONTS, MONEY_TEXT_STYLE } from '../context/ThemeContext';
import { formatMoney } from '../constants/currencies';
import { shortName } from '../utils/formatters';
import { usePrivacy } from '../ui/features';

interface TransactionRowProps {
  tx: Transaction;
  category?: Category;
  account?: BankAccount;
  destAccount?: BankAccount;
  currency: string;
  colors: ThemeColors;
  onPress: (tx: Transaction) => void;
}

export const TransactionRow = React.memo<TransactionRowProps>(
  ({ tx, category, account, destAccount, currency, colors, onPress }) => {
    const { mask } = usePrivacy();
    const isTransfer = tx.type === 'transfer';

    return (
      <TouchableOpacity
        style={[
          styles.txRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
        activeOpacity={0.75}
        onPress={() => onPress(tx)}
      >
        <View style={{ marginRight: 12 }}>
          <SmartIcon
            iconName={isTransfer ? 'swap-horizontal-outline' : category?.icon}
            color={isTransfer ? colors.info : category?.color}
            titleForAutoBrand={tx.description}
          />
        </View>

        <View style={styles.txInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text
              style={[styles.txDescription, { color: colors.text }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {tx.description ? shortName(tx.description) : ''}
            </Text>
            {(tx.isAntExpense || tx.categoryId === 'cat-ant') && (
              <View
                style={[
                  styles.antPill,
                  { backgroundColor: colors.warning + '22', borderColor: colors.warning },
                ]}
              >
                <Ionicons name="cafe-outline" size={10} color={colors.warning} />
                <Text style={[styles.antPillText, { color: colors.warning }]}>Hormiga</Text>
              </View>
            )}
          </View>

          <Text
            style={[styles.txMeta, { color: colors.textMuted }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {isTransfer
              ? `${account?.name || 'Origen'} → ${destAccount?.name || 'Destino'}`
              : `${tx.recurringId || /\(Recurrente/i.test(tx.description) ? 'Recurrente' : shortName(category?.name) || 'General'} • ${account?.institution || account?.name || ''}`}
          </Text>

          {tx.fee !== undefined && tx.fee > 0 && (
            <Text
              style={[styles.feeBadgeText, { color: colors.warning }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              Incluye comisión bancaria: {mask(`−${formatMoney(tx.fee, currency)}`)}
            </Text>
          )}
        </View>

        <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
          <Text
            style={[
              styles.txAmount,
              MONEY_TEXT_STYLE,
              {
                color:
                  tx.type === 'income'
                    ? colors.primary
                    : tx.type === 'transfer'
                    ? colors.info
                    : colors.text,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {mask(`${tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '−'}${formatMoney(tx.amount, currency)}`)}
          </Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
            {tx.isApplied === false && (
              <View
                style={[
                  styles.scheduledPill,
                  { backgroundColor: colors.warning + '22', borderColor: colors.warning },
                ]}
              >
                <Ionicons name="time-outline" size={10} color={colors.warning} />
                <Text style={[styles.scheduledText, { color: colors.warning }]}>Programado</Text>
              </View>
            )}
            <Ionicons name="create-outline" size={13} color={colors.info} />
          </View>
        </View>
      </TouchableOpacity>
    );
  }
);

const styles = StyleSheet.create({
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    minHeight: 64,
    borderRadius: 20,
    marginBottom: 8,
    borderWidth: 1,
  },
  txInfo: { flex: 1, marginRight: 8, minWidth: 0 },
  txDescription: { fontFamily: FONTS.bodySemi, fontSize: 15 },
  txMeta: { fontFamily: FONTS.body, fontSize: 12, marginTop: 2 },
  feeBadgeText: { fontFamily: FONTS.bodySemi, fontSize: 11, marginTop: 3 },
  txAmount: { fontSize: 15 },
  antPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  antPillText: { fontSize: 10, fontFamily: FONTS.bodyBold },
  scheduledPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  scheduledText: { fontSize: 10, fontFamily: FONTS.bodyBold },
});
