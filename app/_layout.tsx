import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Modal, Text } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { FinanceProvider, useFinance } from '../src/context/FinanceContext';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { UndoProvider } from '../src/context/UndoContext';
import { AppearanceProvider } from '../src/ui/appearance';
import { GameProvider } from '../src/game/GameContext';
import { LevelUpSheet, XpToast } from '../src/ui/game';
import { PrivacyProvider, UnlockScreen } from '../src/ui/features';
import { BottomSheet } from '../src/ui/blocks';
import { Button, FormInput, FormRow, ListGroup } from '../src/ui/components';
import { T, useUI } from '../src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const BACKGROUND_LOCK_MS = 60_000;

function RootNavigation({ fontsReady }: { fontsReady: boolean }) {
  const router = useRouter();
  const { isDark } = useTheme();
  const { c } = useUI();
  const { loading, biometricUnlock, securitySettings, privacyMode, setPrivacyMode } = useFinance();

  const [isLocked, setIsLocked] = useState(false);
  const [bioError, setBioError] = useState<string | undefined>(undefined);
  const [showPinSheet, setShowPinSheet] = useState(false);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const initCheckedRef = useRef(false);
  const backgroundAtRef = useRef<number | null>(null);
  const prevAppStateRef = useRef<AppStateStatus>((AppState.currentState || 'active') as AppStateStatus);
  const authInFlightRef = useRef(false);

  const hasPinLock = Boolean(
    securitySettings.pinEnabled && securitySettings.requirePinOnOpen && securitySettings.pinCode
  );
  const shouldLock = biometricUnlock || hasPinLock;

  const handleBiometricUnlock = useCallback(async () => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setBioError(undefined);
    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Desbloquea Perk Wallet',
        cancelLabel: 'Cancelar',
        fallbackLabel: 'Usar código del teléfono',
      });
      if (res.success) {
        setIsLocked(false);
        setShowPinSheet(false);
        setBioError(undefined);
      } else {
        setBioError(
          res.error === 'user_cancel'
            ? 'Autenticación cancelada. Toca para intentar de nuevo.'
            : 'No se pudo verificar tu huella. Intenta de nuevo.'
        );
      }
    } catch {
      setBioError('No se pudo iniciar la verificación biométrica.');
    } finally {
      authInFlightRef.current = false;
    }
  }, []);

  const handleVerifyPin = () => {
    if (pinAttempt === securitySettings.pinCode) {
      setShowPinSheet(false);
      setIsLocked(false);
      setPinAttempt('');
      setPinError('');
    } else {
      setPinError('PIN incorrecto. Intenta de nuevo.');
    }
  };

  useEffect(() => {
    if (fontsReady && !loading) {
      SplashScreen.hideAsync().catch(() => {});
      if (!initCheckedRef.current) {
        initCheckedRef.current = true;
        if (shouldLock) {
          setIsLocked(true);
          if (biometricUnlock) {
            handleBiometricUnlock();
          } else if (hasPinLock) {
            setShowPinSheet(true);
          }
        }
      }
    }
  }, [fontsReady, loading, shouldLock, biometricUnlock, hasPinLock, handleBiometricUnlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = prevAppStateRef.current;
      prevAppStateRef.current = nextState;

      if (nextState === 'background') {
        backgroundAtRef.current = Date.now();
        return;
      }

      if (prev === 'background' && nextState === 'active') {
        const bgAt = backgroundAtRef.current;
        backgroundAtRef.current = null;
        if (bgAt && Date.now() - bgAt > BACKGROUND_LOCK_MS && shouldLock) {
          setIsLocked(true);
          setBioError(undefined);
          if (biometricUnlock) {
            handleBiometricUnlock();
          } else if (hasPinLock) {
            setShowPinSheet(true);
          }
        }
      }
    });
    return () => sub.remove();
  }, [shouldLock, biometricUnlock, hasPinLock, handleBiometricUnlock]);

  if (loading) {
    return <StatusBar style={isDark ? 'light' : 'dark'} />;
  }

  return (
    <PrivacyProvider initialHidden={privacyMode} onChange={setPrivacyMode}>
      <UndoProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="perks" options={{ headerShown: false }} />
        </Stack>
        <XpToast />
        <LevelUpSheet onOpenPerks={() => router.push('/perks')} />

      <Modal visible={isLocked} animationType="fade" statusBarTranslucent>
        <UnlockScreen
          onUnlock={handleBiometricUnlock}
          onUsePin={
            securitySettings.pinEnabled && securitySettings.pinCode
              ? () => {
                  setPinAttempt('');
                  setPinError('');
                  setShowPinSheet(true);
                }
              : undefined
          }
          error={bioError}
        />

        <BottomSheet
          visible={showPinSheet}
          title="Ingresar PIN"
          onClose={() => setShowPinSheet(false)}
          footer={<Button label="Desbloquear" onPress={handleVerifyPin} />}
        >
          <ListGroup>
            <FormRow label="PIN">
              <FormInput
                placeholder="Ingresa tu PIN"
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                autoFocus
                value={pinAttempt}
                onChangeText={(txt) => {
                  setPinAttempt(txt);
                  if (pinError) setPinError('');
                }}
              />
            </FormRow>
          </ListGroup>
          {pinError ? (
            <Text style={[T.caption, { color: c.danger }]}>{pinError}</Text>
          ) : null}
        </BottomSheet>
      </Modal>
      </UndoProvider>
    </PrivacyProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider>
      <AppearanceProvider>
        <FinanceProvider>
          <GameProvider>
            <RootNavigation fontsReady={fontsLoaded || Boolean(fontError)} />
          </GameProvider>
        </FinanceProvider>
      </AppearanceProvider>
    </ThemeProvider>
  );
}
