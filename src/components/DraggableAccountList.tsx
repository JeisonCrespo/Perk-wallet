import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  PanResponder,
  Animated,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BankAccount } from '../types/finance';
import { ThemeColors, FONTS, MONEY_TEXT_STYLE } from '../context/ThemeContext';
import { formatMoney } from '../constants/currencies';
import { usePrivacy } from '../ui/features';

interface DraggableAccountListProps {
  accounts: BankAccount[];
  onCommit: (orderedIds: string[]) => Promise<void>;
  colors: ThemeColors;
  isDark: boolean;
  onClose?: () => void;
}

const ROW_HEIGHT = 70;

interface DraggableRowProps {
  account: BankAccount;
  index: number;
  total: number;
  isDark: boolean;
  colors: ThemeColors;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragStart: (index: number) => void;
  onDragMove: (dy: number) => void;
  onDragEnd: () => void;
  isCurrentlyDragging: boolean;
  hasMixedCurrencies?: boolean;
}

const DraggableRow: React.FC<DraggableRowProps> = ({
  account,
  index,
  total,
  isDark,
  colors,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragMove,
  onDragEnd,
  isCurrentlyDragging,
  hasMixedCurrencies,
}) => {
  const { mask } = usePrivacy();
  const isFirst = index === 0;
  const isLast = index === total - 1;
  const translateY = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
      onPanResponderGrant: () => {
        onDragStart(index);
        translateY.setValue(0);
      },
      onPanResponderMove: (_, gesture) => {
        translateY.setValue(gesture.dy);
        onDragMove(gesture.dy);
      },
      onPanResponderRelease: () => {
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start(() => {
          onDragEnd();
        });
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start(() => {
          onDragEnd();
        });
      },
    })
  ).current;

  return (
    <Animated.View
      style={[
        styles.rowCard,
        {
          backgroundColor: colors.surfaceAlt,
          borderColor: isCurrentlyDragging || isFirst ? colors.primary : colors.border,
          transform: isCurrentlyDragging ? [{ translateY }] : [],
          zIndex: isCurrentlyDragging ? 999 : 1,
          elevation: isCurrentlyDragging ? 8 : 0,
          shadowOpacity: isCurrentlyDragging ? 0.25 : 0,
        },
      ]}
    >
      {/* Indicador de Posición y Drag Handle */}
      <View
        {...panResponder.panHandlers}
        style={styles.dragHandleBox}
      >
        <Ionicons
          name="reorder-two-outline"
          size={24}
          color={isCurrentlyDragging ? colors.primary : colors.textMuted}
        />
        <View
          style={[
            styles.posBadge,
            { backgroundColor: isFirst ? colors.primary : colors.border },
          ]}
        >
          <Text
            style={[
              styles.posBadgeText,
              { color: isFirst ? colors.onPrimary : colors.textSecondary },
            ]}
          >
            #{index + 1}
          </Text>
        </View>
      </View>

      {/* Ícono de Institución */}
      <View style={[styles.badgeIcon, { backgroundColor: account.color }]}>
        <Ionicons
          name={
            account.type === 'credit'
              ? 'card-outline'
              : account.institution.toLowerCase().includes('paypal')
              ? 'logo-paypal'
              : account.institution.toLowerCase().includes('uber')
              ? 'car-sport-outline'
              : 'wallet-outline'
          }
          size={16}
          color={colors.onPrimary}
        />
      </View>

      {/* Datos de la Cuenta */}
      <View style={{ flex: 1, minWidth: 0, marginRight: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={[styles.accName, { color: colors.text }]} numberOfLines={1} ellipsizeMode="tail">
            {account.name}
          </Text>
          {isFirst && (
            <View style={[styles.primaryPill, { backgroundColor: colors.primary }]}>
              <Ionicons name="star" size={9} color={colors.onPrimary} />
              <Text style={[styles.primaryPillText, { color: colors.onPrimary }]}>Principal</Text>
            </View>
          )}
        </View>
        <Text style={[styles.accSub, { color: colors.textMuted }]} numberOfLines={1}>
          {mask(
            formatMoney(account.balance, account.currency || 'USD', {
              forceDecimals: true,
              withCode: hasMixedCurrencies,
            })
          )}{' '}
          · {account.institution}
        </Text>
      </View>

      {/* Botones de Flecha para Toque Rápido */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <TouchableOpacity
          disabled={isFirst}
          onPress={onMoveUp}
          style={[styles.arrowBtn, { backgroundColor: colors.surface, borderColor: colors.border }, isFirst && { opacity: 0.25 }]}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-up" size={18} color={colors.text} />
        </TouchableOpacity>

        <TouchableOpacity
          disabled={isLast}
          onPress={onMoveDown}
          style={[styles.arrowBtn, { backgroundColor: colors.surface, borderColor: colors.border }, isLast && { opacity: 0.25 }]}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-down" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

export const DraggableAccountList: React.FC<DraggableAccountListProps> = ({
  accounts,
  onCommit,
  colors,
  isDark,
  onClose,
}) => {
  const [items, setItems] = useState<BankAccount[]>(accounts);
  const hasMixedCurrencies = React.useMemo(
    () => new Set(accounts.map((a) => a.currency || 'USD')).size > 1,
    [accounts]
  );
  const [activeDragIndex, setActiveDragIndex] = useState<number | null>(null);
  const dragAccumulator = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    setItems(accounts);
  }, [accounts]);

  const handleDragStart = (idx: number) => {
    setActiveDragIndex(idx);
    dragAccumulator.current = 0;
  };

  const handleDragMove = (dy: number) => {
    if (activeDragIndex === null) return;
    const diff = dy - dragAccumulator.current;
    const threshold = ROW_HEIGHT * 0.6;

    if (diff > threshold && activeDragIndex < itemsRef.current.length - 1) {
      // Mover hacia abajo
      const nextIndex = activeDragIndex + 1;
      const nextItems = [...itemsRef.current];
      const [moved] = nextItems.splice(activeDragIndex, 1);
      nextItems.splice(nextIndex, 0, moved);
      dragAccumulator.current = dy;
      setActiveDragIndex(nextIndex);
      setItems(nextItems);
      onCommit(nextItems.map((a) => a.id));
    } else if (diff < -threshold && activeDragIndex > 0) {
      // Mover hacia arriba
      const nextIndex = activeDragIndex - 1;
      const nextItems = [...itemsRef.current];
      const [moved] = nextItems.splice(activeDragIndex, 1);
      nextItems.splice(nextIndex, 0, moved);
      dragAccumulator.current = dy;
      setActiveDragIndex(nextIndex);
      setItems(nextItems);
      onCommit(nextItems.map((a) => a.id));
    }
  };

  const handleDragEnd = () => {
    setActiveDragIndex(null);
    dragAccumulator.current = 0;
    onCommit(itemsRef.current.map((a) => a.id));
  };

  const swapItems = async (indexA: number, indexB: number) => {
    if (indexB < 0 || indexB >= items.length) return;
    const newItems = [...items];
    const temp = newItems[indexA];
    newItems[indexA] = newItems[indexB];
    newItems[indexB] = temp;
    setItems(newItems);
    await onCommit(newItems.map((a) => a.id));
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        scrollEnabled={activeDragIndex === null}
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 420, marginVertical: 8 }}
      >
        {items.map((acc, index) => (
          <DraggableRow
            key={acc.id}
            account={acc}
            index={index}
            total={items.length}
            isDark={isDark}
            colors={colors}
            onMoveUp={() => swapItems(index, index - 1)}
            onMoveDown={() => swapItems(index, index + 1)}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
            isCurrentlyDragging={activeDragIndex === index}
            hasMixedCurrencies={hasMixedCurrencies}
          />
        ))}
      </ScrollView>

      {onClose && (
        <TouchableOpacity
          style={[styles.commitBtn, { backgroundColor: colors.primary }]}
          onPress={onClose}
          activeOpacity={0.8}
        >
          <Ionicons name="checkmark-circle" size={18} color={colors.onPrimary} />
          <Text style={[styles.commitBtnText, { color: colors.onPrimary }]}>Listo, Guardar Orden</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    minHeight: 56,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1.5,
  },
  dragHandleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 6,
    paddingVertical: 4,
    minHeight: 44,
  },
  posBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posBadgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
  },
  badgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  accName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  accSub: {
    ...MONEY_TEXT_STYLE,
    fontSize: 11,
    marginTop: 2,
  },
  primaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  primaryPillText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 9,
  },
  arrowBtn: {
    width: 36,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  commitBtnText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
});

