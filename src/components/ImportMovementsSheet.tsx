import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Check, ImagePlus } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { formatMoney } from '../constants/currencies';
import { hapticSuccess } from '../utils/haptics';
import { parseMoneyInput } from '../utils/money';
import { matchAccountForAlert, type ParsedBankMovement } from '../services/bankAutoImportService';
import {
  isScreenshotImportAvailable,
  parseScreenshotMovements,
  readScreenshot,
} from '../services/screenshotImport';
import { AccountSelectorField, CategorySelectorField } from './PickerModal';
import { DateField } from './DatePickerModal';
import { BottomSheet } from '../ui/blocks';
import {
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  FormInput,
  FormRow,
  ListGroup,
  Row,
  Segmented,
} from '../ui/components';
import { F, R, T, useUI } from '../ui/theme';

interface ReviewMovementItem {
  key: string;
  description: string;
  amountText: string;
  type: 'expense' | 'income';
  date: string;
  categoryId: string;
  checked: boolean;
  isDuplicate: boolean;
  editingField: 'none' | 'description' | 'amount';
}

interface ImportMovementsSheetProps {
  visible: boolean;
  onClose: () => void;
  defaultAccountId?: string;
}

export function ImportMovementsSheet({
  visible,
  onClose,
  defaultAccountId = '',
}: ImportMovementsSheetProps) {
  const { c } = useUI();
  const {
    accounts,
    categories,
    transactions,
    userProfile,
    isOtherPersonAccount,
    isOwnSavingsAccount,
    importBankMovementsText,
    addTransaction,
  } = useFinance();

  const cur = userProfile.currency || 'USD';
  const screenshotSupported = isScreenshotImportAvailable();

  const [mode, setMode] = useState<'text' | 'screenshot'>('text');
  const [rawText, setRawText] = useState('');
  const [selectedAccId, setSelectedAccId] = useState(defaultAccountId || accounts[0]?.id || '');

  // Estado de captura / revisión
  const [readingImage, setReadingImage] = useState(false);
  const [hasScannedImage, setHasScannedImage] = useState(false);
  const [ocrText, setOcrText] = useState('');
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [reviewItems, setReviewItems] = useState<ReviewMovementItem[]>([]);
  const [savingBatch, setSavingBatch] = useState(false);

  useEffect(() => {
    if (visible) {
      setMode('text');
      setRawText('');
      setSelectedAccId(defaultAccountId || accounts[0]?.id || '');
      setReadingImage(false);
      setHasScannedImage(false);
      setOcrText('');
      setShowRawOcr(false);
      setReviewItems([]);
      setSavingBatch(false);
    }
  }, [visible, defaultAccountId, accounts]);

  const checkIsDuplicate = (accId: string, date: string, amount: number): boolean => {
    if (!accId || !date || amount <= 0) return false;
    return transactions.some(
      (tx) => tx.accountId === accId && tx.date === date && Math.abs(tx.amount - amount) < 0.01
    );
  };

  const buildReviewItems = (parsed: ParsedBankMovement[], accId: string): ReviewMovementItem[] =>
    parsed.map((item, idx) => {
      const dup = checkIsDuplicate(accId, item.date, item.amount);
      return {
        key: `ocr-${Date.now()}-${idx}`,
        description: item.description,
        amountText: String(item.amount),
        type: item.type,
        date: item.date,
        categoryId: item.categoryId,
        checked: !dup,
        isDuplicate: dup,
        editingField: 'none',
      };
    });

  // Recalcular duplicados si el usuario cambia de cuenta
  const handleSelectReviewAccount = (nextAccId: string) => {
    setSelectedAccId(nextAccId);
    const accCur = accounts.find((a) => a.id === nextAccId)?.currency || cur;
    setReviewItems((prev) =>
      prev.map((item) => {
        const amt = parseMoneyInput(item.amountText, accCur);
        const dup = checkIsDuplicate(nextAccId, item.date, amt);
        return {
          ...item,
          isDuplicate: dup,
          checked: dup ? false : item.isDuplicate ? true : item.checked,
        };
      })
    );
  };

  const handlePickScreenshot = async () => {
    if (!screenshotSupported) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permiso requerido',
          'Permite el acceso a tus fotos para leer la captura de tu banco.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const uri = result.assets[0].uri;
      setMode('screenshot');
      setReadingImage(true);
      setHasScannedImage(false);
      setShowRawOcr(false);
      setReviewItems([]);

      const recognized = await readScreenshot(uri);
      setOcrText(recognized);

      const parsed = parseScreenshotMovements(recognized);
      const hint = parsed.find((p) => p.detectedBankHint)?.detectedBankHint;
      const proposedAccId = matchAccountForAlert(
        accounts,
        hint,
        selectedAccId || accounts[0]?.id
      );
      setSelectedAccId(proposedAccId);
      setReviewItems(buildReviewItems(parsed, proposedAccId));
      setHasScannedImage(true);
    } catch {
      Alert.alert(
        'No se pudo leer la captura',
        'Intenta con otra imagen más clara o pega los mensajes manualmente.'
      );
    } finally {
      setReadingImage(false);
    }
  };

  const updateItem = (key: string, patch: Partial<ReviewMovementItem>) => {
    const accCur = accounts.find((a) => a.id === selectedAccId)?.currency || cur;
    setReviewItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...patch };
        if (patch.date !== undefined || patch.amountText !== undefined) {
          const amt = parseMoneyInput(next.amountText, accCur);
          next.isDuplicate = checkIsDuplicate(selectedAccId, next.date, amt);
        }
        return next;
      })
    );
  };

  const selectedCount = useMemo(
    () => reviewItems.filter((i) => i.checked).length,
    [reviewItems]
  );

  const selectedAccCurrency = accounts.find((a) => a.id === selectedAccId)?.currency || cur;

  const handleConfirmBatch = async () => {
    const toAdd = reviewItems.filter((i) => i.checked);
    if (toAdd.length === 0) return;
    if (!selectedAccId) {
      Alert.alert('Falta la cuenta', 'Selecciona una cuenta antes de agregar los movimientos.');
      return;
    }

    setSavingBatch(true);
    try {
      let added = 0;
      for (const item of toAdd) {
        const amt = parseMoneyInput(item.amountText, selectedAccCurrency);
        if (!amt || amt <= 0) continue;
        await addTransaction({
          accountId: selectedAccId,
          categoryId:
            item.categoryId ||
            categories.find((cat) => cat.type === item.type)?.id ||
            (item.type === 'income' ? 'cat-salary' : 'cat-shopping'),
          type: item.type,
          amount: amt,
          fee: 0,
          description: item.description.trim() || 'Movimiento importado',
          date: item.date,
        });
        added++;
      }

      if (added > 0) {
        hapticSuccess();
        onClose();
        Alert.alert(
          'Movimientos agregados',
          `Se registraron ${added} movimiento(s) en tu cuenta.`
        );
      } else {
        Alert.alert('Montos inválidos', 'Revisa que los movimientos marcados tengan monto mayor a 0.');
      }
    } finally {
      setSavingBatch(false);
    }
  };

  const handleImportText = async () => {
    const imported = await importBankMovementsText(
      rawText,
      selectedAccId || accounts[0]?.id
    );
    if (imported > 0) {
      setRawText('');
      onClose();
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
  };

  const showScreenshotFooter = mode === 'screenshot' && reviewItems.length > 0;

  return (
    <BottomSheet
      visible={visible}
      title="Importar movimientos"
      onClose={onClose}
      footer={
        showScreenshotFooter ? (
          <Button
            label={
              savingBatch
                ? 'Agregando…'
                : `Agregar ${selectedCount} ${selectedCount === 1 ? 'movimiento' : 'movimientos'}`
            }
            disabled={savingBatch || selectedCount === 0}
            onPress={handleConfirmBatch}
          />
        ) : mode === 'text' ? (
          <Button label="Importar movimientos" onPress={handleImportText} />
        ) : undefined
      }
    >
      <Segmented
        options={[
          { key: 'text', label: 'Pegar mensajes / CSV' },
          { key: 'screenshot', label: 'Subir captura' },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === 'text' ? (
        <>
          <AccountSelectorField
            label="Cuenta por defecto"
            accounts={accounts}
            selectedId={selectedAccId}
            onSelect={setSelectedAccId}
            currency={cur}
            isOtherPersonAccount={isOtherPersonAccount}
            isOwnSavingsAccount={isOwnSavingsAccount}
          />
          <Button
            label="Poner ejemplo"
            variant="secondary"
            onPress={() =>
              setRawText(
                'Wells Fargo: Purchase of $42.50 at Walmart with card ending 3319\nChase: You made a $19.99 transaction with STEAM GAMES on card 4829\nPayPal: You sent $35.00 to Uber Eats'
              )
            }
          />
          <Card>
            <FormInput
              multiline
              placeholder="Pega tus alertas SMS o líneas CSV aquí..."
              value={rawText}
              onChangeText={setRawText}
            />
          </Card>
          {screenshotSupported ? (
            <Button
              label="Subir captura"
              icon={ImagePlus}
              variant="secondary"
              onPress={handlePickScreenshot}
            />
          ) : (
            <Text style={[T.caption, { color: c.textMuted, textAlign: 'center' }]}>
              Subir captura: disponible en el APK.
            </Text>
          )}
        </>
      ) : (
        <>
          {!screenshotSupported ? (
            <Card alt style={{ gap: 8 }}>
              <Text style={[T.bodyStrong, { color: c.text }]}>Disponible en el APK</Text>
              <Text style={[T.caption, { color: c.textSecondary }]}>
                La lectura de capturas dentro del teléfono usa ML Kit nativo y no está disponible en Expo Go. En el APK funciona sin conexión.
              </Text>
            </Card>
          ) : (
            <>
              <Button
                label={hasScannedImage ? 'Elegir otra captura' : 'Subir captura'}
                icon={ImagePlus}
                variant={reviewItems.length > 0 ? 'secondary' : 'primary'}
                disabled={readingImage}
                onPress={handlePickScreenshot}
              />

              {readingImage ? (
                <Card alt style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <ActivityIndicator color={c.primary} />
                  <Text style={[T.body, { color: c.text }]}>Leyendo captura…</Text>
                </Card>
              ) : null}

              {hasScannedImage && !readingImage && reviewItems.length === 0 ? (
                <Card alt style={{ gap: 12 }}>
                  <Text style={[T.body, { color: c.text }]}>
                    No encontré movimientos en esta captura. Prueba con una imagen más clara o pega el texto.
                  </Text>
                  <Row gap={8}>
                    <Button
                      label={showRawOcr ? 'Ocultar texto' : 'Ver texto leído'}
                      variant="secondary"
                      flex
                      onPress={() => setShowRawOcr((v) => !v)}
                    />
                  </Row>
                  {showRawOcr ? (
                    <View style={{ gap: 10 }}>
                      <Card>
                        <FormInput
                          multiline
                          value={ocrText || '(No se detectó texto en la imagen)'}
                          editable={false}
                        />
                      </Card>
                      {ocrText.trim() ? (
                        <Row gap={8}>
                          <Button
                            label="Pegar en mensajes"
                            variant="secondary"
                            flex
                            onPress={() => {
                              setRawText(ocrText);
                              setMode('text');
                            }}
                          />
                          <Button
                            label="Compartir / Copiar"
                            variant="secondary"
                            flex
                            onPress={() => {
                              void Share.share({ message: ocrText });
                            }}
                          />
                        </Row>
                      ) : null}
                    </View>
                  ) : null}
                </Card>
              ) : null}

              {reviewItems.length > 0 && !readingImage ? (
                <>
                  <AccountSelectorField
                    label="Cuenta"
                    accounts={accounts}
                    selectedId={selectedAccId}
                    onSelect={handleSelectReviewAccount}
                    currency={cur}
                    isOtherPersonAccount={isOtherPersonAccount}
                    isOwnSavingsAccount={isOwnSavingsAccount}
                  />

                  <View style={{ gap: 12 }}>
                    {reviewItems.map((item) => {
                      const amtNum = parseMoneyInput(item.amountText, selectedAccCurrency);
                      const typeCategories = categories.filter((cat) => cat.type === item.type);
                      return (
                        <Card key={item.key} style={{ gap: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                            <Pressable
                              onPress={() => updateItem(item.key, { checked: !item.checked })}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: item.checked }}
                              accessibilityLabel={`Seleccionar ${item.description}`}
                              hitSlop={8}
                              style={{
                                width: 44,
                                height: 44,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <View
                                style={{
                                  width: 24,
                                  height: 24,
                                  borderRadius: 7,
                                  borderWidth: 2,
                                  borderColor: item.checked ? c.primary : c.border,
                                  backgroundColor: item.checked ? c.primary : 'transparent',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {item.checked ? (
                                  <Check size={15} color={c.onPrimary} strokeWidth={2.8} />
                                ) : null}
                              </View>
                            </Pressable>

                            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                              {item.editingField === 'description' ? (
                                <FormInput
                                  autoFocus
                                  value={item.description}
                                  onChangeText={(txt) =>
                                    updateItem(item.key, { description: txt })
                                  }
                                  onBlur={() =>
                                    updateItem(item.key, { editingField: 'none' })
                                  }
                                />
                              ) : (
                                <Pressable
                                  onPress={() =>
                                    updateItem(item.key, { editingField: 'description' })
                                  }
                                >
                                  <Text style={[T.rowTitle, { color: c.text }]} numberOfLines={2}>
                                    {item.description}
                                  </Text>
                                </Pressable>
                              )}

                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <DateField
                                  bare
                                  value={item.date}
                                  onChange={(nextDate) => updateItem(item.key, { date: nextDate })}
                                  title="Fecha del movimiento"
                                />
                                {item.isDuplicate ? (
                                  <Badge label="Ya registrado" tone="warning" />
                                ) : null}
                              </View>
                            </View>

                            {item.editingField === 'amount' ? (
                              <View style={{ width: 92 }}>
                                <FormInput
                                  autoFocus
                                  keyboardType="decimal-pad"
                                  value={item.amountText}
                                  onChangeText={(txt) =>
                                    updateItem(item.key, { amountText: txt })
                                  }
                                  onBlur={() =>
                                    updateItem(item.key, { editingField: 'none' })
                                  }
                                  style={{
                                    textAlign: 'right',
                                    fontFamily: F.num,
                                    color: item.type === 'income' ? c.primary : c.danger,
                                  }}
                                />
                              </View>
                            ) : (
                              <Pressable
                                onPress={() =>
                                  updateItem(item.key, { editingField: 'amount' })
                                }
                                hitSlop={8}
                                style={{ minHeight: 44, justifyContent: 'center' }}
                              >
                                <Text
                                  style={[
                                    T.amountRow,
                                    {
                                      color: item.type === 'income' ? c.primary : c.danger,
                                    },
                                  ]}
                                >
                                  {item.type === 'income' ? '+' : '−'}
                                  {formatMoney(amtNum, selectedAccCurrency)}
                                </Text>
                              </Pressable>
                            )}
                          </View>

                          <ChipRow>
                            <Chip
                              label="Gasto"
                              active={item.type === 'expense'}
                              onPress={() => {
                                const fallbackCat =
                                  categories.find((cat) => cat.type === 'expense')?.id || 'cat-shopping';
                                updateItem(item.key, {
                                  type: 'expense',
                                  categoryId:
                                    categories.find(
                                      (cat) => cat.id === item.categoryId && cat.type === 'expense'
                                    )?.id || fallbackCat,
                                });
                              }}
                            />
                            <Chip
                              label="Ingreso"
                              active={item.type === 'income'}
                              onPress={() => {
                                const fallbackCat =
                                  categories.find((cat) => cat.type === 'income')?.id || 'cat-salary';
                                updateItem(item.key, {
                                  type: 'income',
                                  categoryId:
                                    categories.find(
                                      (cat) => cat.id === item.categoryId && cat.type === 'income'
                                    )?.id || fallbackCat,
                                });
                              }}
                            />
                          </ChipRow>

                          <CategorySelectorField
                            label="Categoría"
                            categories={typeCategories}
                            selectedId={item.categoryId}
                            onSelect={(catId) => updateItem(item.key, { categoryId: catId })}
                          />
                        </Card>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </>
          )}
        </>
      )}
    </BottomSheet>
  );
}
