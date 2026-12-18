import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { POPULAR_CURRENCIES } from '../constants/currencies';
import { hapticSuccess } from '../utils/haptics';
import { T, useUI } from '../ui/theme';
import {
  Button,
  FormInput,
  FormRow,
  ListGroup,
  OptionRow,
  Screen,
  SearchField,
} from '../ui/components';
import { BottomSheet } from '../ui/blocks';
import { WelcomeScreen } from '../ui/features';

interface OnboardingViewProps {
  visible: boolean;
  onFinish: () => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({ visible, onFinish }) => {
  const { c } = useUI();
  const { userProfile, updateUserProfile, setHasCompletedOnboarding } = useFinance();

  const [step, setStep] = useState<'welcome' | 'setup'>('welcome');
  const [inputName, setInputName] = useState('');
  const [inputEmail, setInputEmail] = useState('');
  const [inputCurrency, setInputCurrency] = useState(userProfile.currency || 'USD');
  const [showCurrencySheet, setShowCurrencySheet] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');

  useEffect(() => {
    if (visible) {
      setStep('welcome');
      setInputName(userProfile.name || '');
      setInputEmail(userProfile.email || '');
      setInputCurrency(userProfile.currency || 'USD');
      setShowCurrencySheet(false);
      setCurrencySearch('');
    }
  }, [visible, userProfile.name, userProfile.email, userProfile.currency]);

  const handleCompleteSetup = async () => {
    const finalName = inputName.trim();
    const finalEmail = inputEmail.trim();
    await updateUserProfile({
      name: finalName,
      email: finalEmail,
      currency: inputCurrency,
      isLogged: Boolean(finalName || finalEmail),
    });
    await setHasCompletedOnboarding(true);
    hapticSuccess();
    onFinish();
  };

  const handleSkipOrGuest = async () => {
    await updateUserProfile({
      name: '',
      email: '',
      isLogged: false,
    });
    await setHasCompletedOnboarding(true);
    onFinish();
  };

  if (!visible) return null;

  const selectedCurObj =
    POPULAR_CURRENCIES.find((item) => item.code === inputCurrency) || POPULAR_CURRENCIES[0];

  const filteredCurrencies = POPULAR_CURRENCIES.filter((item) => {
    const q = currencySearch.trim().toLowerCase();
    if (!q) return true;
    return item.code.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
  });

  return (
    <Modal visible={visible} animationType="fade" transparent={false} statusBarTranslucent>
      {step === 'welcome' ? (
        <WelcomeScreen onStart={() => setStep('setup')} onSkip={handleSkipOrGuest} />
      ) : (
        <View style={{ flex: 1, backgroundColor: c.background }}>
          <Screen>
            <View style={{ gap: 8, marginTop: 24 }}>
              <Text style={[T.screenTitle, { color: c.text }]}>¿Cómo te llamas?</Text>
              <Text style={[T.body, { color: c.textSecondary }]}>
                Solo se usa para saludarte. Todo se queda en este teléfono.
              </Text>
            </View>

            <ListGroup>
              <FormRow label="Nombre">
                <FormInput
                  placeholder="Tu nombre"
                  autoFocus
                  value={inputName}
                  onChangeText={setInputName}
                />
              </FormRow>
              <FormRow label="Correo">
                <FormInput
                  placeholder="Opcional"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={inputEmail}
                  onChangeText={setInputEmail}
                />
              </FormRow>
              <FormRow label="Moneda">
                <Pressable
                  onPress={() => setShowCurrencySheet(true)}
                  accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}
                >
                  <Text style={[T.rowTitle, { flex: 1, color: c.text }]} numberOfLines={1}>
                    {selectedCurObj.code} · {selectedCurObj.name}
                  </Text>
                  <ChevronDown size={18} color={c.textMuted} strokeWidth={1.8} />
                </Pressable>
              </FormRow>
            </ListGroup>

            <Button label="Guardar y entrar" height={56} onPress={handleCompleteSetup} />
          </Screen>

          {showCurrencySheet ? (
            <BottomSheet
              visible={showCurrencySheet}
              title="Moneda principal"
              onClose={() => setShowCurrencySheet(false)}
            >
              <SearchField
                placeholder="Buscar divisa (USD, COP, EUR...)"
                value={currencySearch}
                onChangeText={setCurrencySearch}
              />
              {filteredCurrencies.map((item) => {
                const isSel = item.code === inputCurrency;
                return (
                  <OptionRow
                    key={item.code}
                    title={`${item.code} (${item.symbol})`}
                    subtitle={item.name}
                    selected={isSel}
                    right={isSel ? <Check size={18} color={c.primary} /> : undefined}
                    onPress={() => {
                      setInputCurrency(item.code);
                      setShowCurrencySheet(false);
                    }}
                  />
                );
              })}
            </BottomSheet>
          ) : null}
        </View>
      )}
    </Modal>
  );
};
