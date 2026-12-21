import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BankAccount, Category } from '../types/finance';
import { useTheme, FONTS } from '../context/ThemeContext';
import { KeyboardSafeModal } from './KeyboardSafeModal';
import { SmartIcon } from './BrandIcon';
import { formatMoney } from '../constants/currencies';
import { usePrivacy } from '../ui/features';

interface AccountSelectorFieldProps {
  label?: string;
  accounts: BankAccount[];
  selectedId: string;
  onSelect: (accountId: string) => void;
  currency?: string;
  placeholder?: string;
  isOtherPersonAccount?: (acc: BankAccount) => boolean;
  isOwnSavingsAccount?: (acc: BankAccount) => boolean;
  allowEmpty?: boolean;
  emptyLabel?: string;
  bare?: boolean;
}

export const AccountSelectorField: React.FC<AccountSelectorFieldProps> = ({
  label,
  accounts,
  selectedId,
  onSelect,
  currency = 'USD',
  placeholder = 'Seleccionar cuenta',
  isOtherPersonAccount,
  isOwnSavingsAccount,
  allowEmpty = false,
  emptyLabel = 'Sin cuenta',
  bare = false,
}) => {
  const { colors } = useTheme();
  const { mask } = usePrivacy();
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');

  const selectedAccount = accounts.find((a) => a.id === selectedId);
  const hasMixedCurrencies = useMemo(
    () => new Set(accounts.map((a) => a.currency || currency)).size > 1,
    [accounts, currency]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.institution.toLowerCase().includes(q) ||
        (a.ownerName && a.ownerName.toLowerCase().includes(q))
    );
  }, [accounts, search]);

  const includedList = useMemo(
    () =>
      filtered.filter(
        (a) =>
          a.includeInTotal &&
          (!isOtherPersonAccount || !isOtherPersonAccount(a)) &&
          (!isOwnSavingsAccount || !isOwnSavingsAccount(a))
      ),
    [filtered, isOtherPersonAccount, isOwnSavingsAccount]
  );

  const excludedOrSavingsList = useMemo(
    () =>
      filtered.filter(
        (a) =>
          (!a.includeInTotal || (isOwnSavingsAccount && isOwnSavingsAccount(a))) &&
          (!isOtherPersonAccount || !isOtherPersonAccount(a))
      ),
    [filtered, isOtherPersonAccount, isOwnSavingsAccount]
  );

  const otherPeopleList = useMemo(
    () => filtered.filter((a) => isOtherPersonAccount && isOtherPersonAccount(a)),
    [filtered, isOtherPersonAccount]
  );

  const renderRow = (acc: BankAccount) => {
    const isSel = acc.id === selectedId;
    return (
      <TouchableOpacity
        key={acc.id}
        style={[
          styles.rowItem,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: isSel ? colors.primary : colors.border,
          },
        ]}
        activeOpacity={0.75}
        onPress={() => {
          onSelect(acc.id);
          setVisible(false);
        }}
      >
        <View style={[styles.iconBadge, { backgroundColor: acc.color }]}>
          <Ionicons
            name={
              acc.type === 'credit'
                ? 'card-outline'
                : acc.institution.toLowerCase().includes('paypal')
                ? 'logo-paypal'
                : 'wallet-outline'
            }
            size={17}
            color={colors.onPrimary}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
          <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
            {acc.name}
            {acc.ownerName ? ` (${acc.ownerName})` : ''}
          </Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>
            {mask(
              formatMoney(acc.balance, acc.currency || currency, {
                forceDecimals: true,
                withCode: hasMixedCurrencies,
              })
            )}{' '}
            · {acc.institution}
          </Text>
        </View>
        <Ionicons
          name={isSel ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={isSel ? colors.primary : colors.textMuted}
        />
      </TouchableOpacity>
    );
  };

  const triggerContent = (
    <>
      {selectedAccount ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <View style={[styles.miniDot, { backgroundColor: selectedAccount.color }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.triggerText, { color: colors.text }]} numberOfLines={1}>
              {selectedAccount.name}
            </Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>
              {mask(
                formatMoney(selectedAccount.balance, selectedAccount.currency || currency, {
                  forceDecimals: true,
                  withCode: hasMixedCurrencies,
                })
              )}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={[styles.triggerText, { color: colors.textMuted, flex: 1 }]} numberOfLines={1}>
          {allowEmpty ? emptyLabel : placeholder}
        </Text>
      )}
      <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
    </>
  );

  return (
    <View style={bare ? undefined : { marginBottom: 4 }}>
      {!bare && label ? (
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text>
      ) : null}
      <TouchableOpacity
        style={
          bare
            ? { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingVertical: 6, gap: 8 }
            : [
                styles.triggerBox,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]
        }
        activeOpacity={0.75}
        onPress={() => {
          setSearch('');
          setVisible(true);
        }}
      >
        {triggerContent}
      </TouchableOpacity>

      <KeyboardSafeModal visible={visible} animationType="slide" onClose={() => setVisible(false)}>
        <View style={styles.modalHeader}>
          <Text style={[styles.modalTitle, { color: colors.text }]}>Seleccionar Billetera / Cuenta</Text>
          <TouchableOpacity style={styles.closeIconBtn} onPress={() => setVisible(false)}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          placeholder="Buscar cuenta o banco..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView style={{ maxHeight: 380 }}>
          {allowEmpty && (
            <TouchableOpacity
              style={[
                styles.rowItem,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: !selectedId ? colors.primary : colors.border,
                },
              ]}
              onPress={() => {
                onSelect('');
                setVisible(false);
              }}
            >
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>{emptyLabel}</Text>
              <Ionicons
                name={!selectedId ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={!selectedId ? colors.primary : colors.textMuted}
              />
            </TouchableOpacity>
          )}

          {includedList.length > 0 && (
            <>
              <Text style={[styles.groupTitle, { color: colors.textMuted }]}>Incluido en el total</Text>
              {includedList.map(renderRow)}
            </>
          )}

          {excludedOrSavingsList.length > 0 && (
            <>
              <Text style={[styles.groupTitle, { color: colors.textMuted }]}>Ahorros / Excluido del total</Text>
              {excludedOrSavingsList.map(renderRow)}
            </>
          )}

          {otherPeopleList.length > 0 && (
            <>
              <Text style={[styles.groupTitle, { color: colors.textMuted }]}>Dinero Ajeno / Terceros</Text>
              {otherPeopleList.map(renderRow)}
            </>
          )}

          {filtered.length === 0 && (
            <Text style={{ color: colors.textMuted, fontFamily: FONTS.body, textAlign: 'center', paddingVertical: 20, fontSize: 13 }}>
              No se encontraron cuentas.
            </Text>
          )}
        </ScrollView>
      </KeyboardSafeModal>
    </View>
  );
};

interface CategorySelectorFieldProps {
  label: string;
  categories: Category[];
  selectedId: string;
  onSelect: (categoryId: string) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
}

export const CategorySelectorField: React.FC<CategorySelectorFieldProps> = ({
  label,
  categories,
  selectedId,
  onSelect,
  placeholder = 'Selecciona categoría...',
  allowEmpty = false,
  emptyLabel = 'Sin categoría vinculada',
}) => {
  const { colors } = useTheme();
  const { mask } = usePrivacy();
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');

  const selectedCat = categories.find((c) => c.id === selectedId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, search]);

  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text>
      <TouchableOpacity
        style={[
          styles.triggerBox,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: colors.border,
          },
        ]}
        activeOpacity={0.75}
        onPress={() => {
          setSearch('');
          setVisible(true);
        }}
      >
        {selectedCat ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
            <SmartIcon iconName={selectedCat.icon} color={selectedCat.color} size={14} boxSize={26} />
            <Text style={[styles.triggerText, { color: colors.text }]} numberOfLines={1}>
              {selectedCat.name}
            </Text>
          </View>
        ) : (
          <Text style={[styles.triggerText, { color: colors.textMuted }]} numberOfLines={1}>
            {allowEmpty ? emptyLabel : placeholder}
          </Text>
        )}
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      <KeyboardSafeModal visible={visible} animationType="slide" onClose={() => setVisible(false)}>
        <View style={styles.modalHeader}>
          <Text style={[styles.modalTitle, { color: colors.text }]}>Selecciona Categoría</Text>
          <TouchableOpacity style={styles.closeIconBtn} onPress={() => setVisible(false)}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          placeholder="Buscar categoría..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView style={{ maxHeight: 380 }}>
          {allowEmpty && (
            <TouchableOpacity
              style={[
                styles.rowItem,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: !selectedId ? colors.primary : colors.border,
                },
              ]}
              onPress={() => {
                onSelect('');
                setVisible(false);
              }}
            >
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>{emptyLabel}</Text>
              <Ionicons
                name={!selectedId ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={!selectedId ? colors.primary : colors.textMuted}
              />
            </TouchableOpacity>
          )}

          {filtered.map((cat) => {
            const isSel = cat.id === selectedId;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.rowItem,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: isSel ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.75}
                onPress={() => {
                  onSelect(cat.id);
                  setVisible(false);
                }}
              >
                <View style={{ marginRight: 10 }}>
                  <SmartIcon iconName={cat.icon} color={cat.color} size={18} boxSize={36} />
                </View>
                <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                  {cat.name}
                </Text>
                <Ionicons
                  name={isSel ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={isSel ? colors.primary : colors.textMuted}
                />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </KeyboardSafeModal>
    </View>
  );
};

const styles = StyleSheet.create({
  fieldLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
    marginTop: 10,
    marginBottom: 4,
  },
  triggerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 46,
  },
  triggerText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
    flex: 1,
  },
  miniDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 17,
  },
  closeIconBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    fontFamily: FONTS.body,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 44,
    marginBottom: 10,
  },
  groupTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: 6,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rowTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  rowSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 1,
  },
});
