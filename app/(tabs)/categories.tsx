import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Alert, Linking, Modal, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  ArrowUpRight,
  Bell,
  Check,
  CircleDollarSign,
  Cloud,
  Edit3,
  FileDown,
  Fingerprint,
  Lock,
  Moon,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
} from 'lucide-react-native';
import { useFinance } from '../../src/context/FinanceContext';
import { Category } from '../../src/types/finance';
import { GENERAL_ICONS, SmartIcon } from '../../src/components/BrandIcon';
import {
  cancelDailyExpenseReminder,
  scheduleDailyExpenseReminder,
} from '../../src/services/notificationService';
import { OnboardingView } from '../../src/components/OnboardingView';
import { ExportCsvSheet } from '../../src/components/ExportCsvSheet';
import { ProfileModal } from '../../src/components/ProfileModal';
import { hapticSuccess } from '../../src/utils/haptics';
import { localDateKey } from '../../src/utils/dates';
import { CurrencyOption, POPULAR_CURRENCIES } from '../../src/constants/currencies';
import { CATEGORY_COLOR_PALETTE } from '../../src/constants/palette';
import { formatTime12h } from '../../src/utils/formatters';
import { useTheme } from '../../src/context/ThemeContext';
import { R, S, T, useUI } from '../../src/ui/theme';
import {
  BannerBox,
  Button,
  Card,
  Chip,
  ChipRow,
  ColorSwatchRow,
  FormInput,
  FormRow,
  IconButton,
  IconTile,
  ListGroup,
  ListRow,
  OptionRow,
  Overline,
  Row,
  Screen,
  ScreenHeader,
  SearchField,
  Section,
  Segmented,
  SettingRow,
  Toggle,
} from '../../src/ui/components';
import { BottomSheet, FormLabel } from '../../src/ui/blocks';
import { AppearanceRow, AppearanceSettings, GameToggleRow } from '../../src/ui/game';
import {
  DriveBackupSection,
  GoogleAccountCard,
  GoogleSignOutRow,
  WelcomeGoogle,
} from '../../src/ui/account';

const RECOMMENDED_REMINDER_HOURS = [
  { label: '9:00 a. m. (Mañana)', hour: 9, minute: 0, text: '09:00' },
  { label: '2:00 p. m. (Almuerzo)', hour: 14, minute: 0, text: '14:00' },
  { label: '8:00 p. m. (Recomendada)', hour: 20, minute: 0, text: '20:00' },
  { label: '10:00 p. m. (Noche)', hour: 22, minute: 0, text: '22:00' },
];

export default function SettingsAndCategoriesScreen() {
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();
  const { c } = useUI();
  const {
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    resetToZero,
    exportBackupJson,
    importBackupJson,
    recordDriveBackupTimestamp,
    setHasCompletedOnboarding,
    welcomeSeen,
    markWelcomeSeen,
    userProfile,
    updateUserProfile,
    securitySettings,
    updateSecuritySettings,
    biometricUnlock,
    setBiometricUnlock,
  } = useFinance();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showDailyReminderModal, setShowDailyReminderModal] = useState(false);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [showExportCsvModal, setShowExportCsvModal] = useState(false);
  const [showRestoreJsonModal, setShowRestoreJsonModal] = useState(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);

  const [currencySearch, setCurrencySearch] = useState('');

  const [pinInput, setPinInput] = useState(securitySettings.pinCode || '');
  const [pinEnabled, setPinEnabled] = useState(securitySettings.pinEnabled);
  const [requirePinOnOpen, setRequirePinOnOpen] = useState(securitySettings.requirePinOnOpen);

  const [tabType, setTabType] = useState<'expense' | 'income'>('expense');
  const [showCatEditModal, setShowCatEditModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);
  const [selectedIcon, setSelectedIcon] = useState(GENERAL_ICONS[0].icon);
  const [iconSearch, setIconSearch] = useState('');

  const [backupJsonInput, setBackupJsonInput] = useState('');

  const [reminderEnabled, setReminderEnabled] = useState(
    userProfile.dailyReminderEnabled ?? false
  );
  const [reminderTime, setReminderTime] = useState(userProfile.dailyReminderTime || '20:00');
  const [customHourInput, setCustomHourInput] = useState(
    userProfile.dailyReminderTime ? userProfile.dailyReminderTime.split(':')[0] : '20'
  );
  const [customMinuteInput, setCustomMinuteInput] = useState(
    userProfile.dailyReminderTime ? userProfile.dailyReminderTime.split(':')[1] : '00'
  );

  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const hasHw = await LocalAuthentication.hasHardwareAsync();
        const enrolled = hasHw ? await LocalAuthentication.isEnrolledAsync() : false;
        if (active) setBiometricAvailable(hasHw && enrolled);
      } catch {
        if (active) setBiometricAvailable(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredCategories = categories.filter((cat) => cat.type === tabType);
  const filteredIcons = GENERAL_ICONS.filter(
    (item) =>
      !iconSearch.trim() ||
      item.label.toLowerCase().includes(iconSearch.toLowerCase()) ||
      item.group.toLowerCase().includes(iconSearch.toLowerCase())
  );
  const filteredCurrencies = POPULAR_CURRENCIES.filter(
    (item) =>
      item.code.toLowerCase().includes(currencySearch.toLowerCase()) ||
      item.name.toLowerCase().includes(currencySearch.toLowerCase())
  );

  const handleOpenEditProfile = () => {
    setShowEditProfileModal(true);
  };

  const handleOpenSecurity = () => {
    setPinInput(securitySettings.pinCode || '');
    setPinEnabled(securitySettings.pinEnabled);
    setRequirePinOnOpen(securitySettings.requirePinOnOpen);
    setShowSecurityModal(true);
  };

  const handleSaveSecurity = async () => {
    if (pinEnabled && pinInput.length < 4) {
      Alert.alert('PIN inválido', 'El PIN debe tener al menos 4 dígitos.');
      return;
    }
    await updateSecuritySettings({
      pinEnabled,
      pinCode: pinEnabled ? pinInput : '',
      requirePinOnOpen: pinEnabled ? requirePinOnOpen : false,
    });
    if (!pinEnabled && biometricUnlock) {
      await setBiometricUnlock(false);
    }
    setShowSecurityModal(false);
    Alert.alert('Seguridad actualizada', 'Tus preferencias de PIN han sido guardadas.');
  };

  const handleOpenCatCreate = () => {
    setEditingCategory(null);
    setCatName('');
    setSelectedColor(CATEGORY_COLOR_PALETTE[0]);
    setSelectedIcon(GENERAL_ICONS[0].icon);
    setIconSearch('');
    setShowCatEditModal(true);
  };

  const handleOpenCatEdit = (cat: Category) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setSelectedColor(cat.color);
    setSelectedIcon(cat.icon);
    setIconSearch('');
    setShowCatEditModal(true);
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) return;
    if (editingCategory) {
      await updateCategory(editingCategory.id, {
        name: catName.trim(),
        color: selectedColor,
        icon: selectedIcon,
      });
      setEditingCategory(null);
    } else {
      await addCategory({
        name: catName.trim(),
        type: tabType,
        color: selectedColor,
        icon: selectedIcon,
      });
    }
    setCatName('');
    setIconSearch('');
    setShowCatEditModal(false);
    hapticSuccess();
  };

  const handleBackupToGoogleDrive = async () => {
    try {
      const json = exportBackupJson();
      const now = new Date();
      const today = localDateKey(now);
      const timeStr = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
      const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;

      if (baseDir) {
        const backupFolder = `${baseDir}PerkWallet_Respaldos/`;
        const folderInfo = await FileSystem.getInfoAsync(backupFolder);
        if (!folderInfo.exists) {
          await FileSystem.makeDirectoryAsync(backupFolder, { intermediates: true });
        }
        const fileUri = `${backupFolder}PerkWallet_Respaldo_${today}_${timeStr}.json`;
        await FileSystem.writeAsStringAsync(fileUri, json, {
          encoding: FileSystem.EncodingType.UTF8,
        });

        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await recordDriveBackupTimestamp();
          await Sharing.shareAsync(fileUri, {
            mimeType: 'application/json',
            dialogTitle: 'Perk Wallet Respaldos · Guardar en Google Drive',
            UTI: 'public.json',
          });
          return;
        }
      }

      await recordDriveBackupTimestamp();
      await Share.share({
        title: `PerkWallet_Respaldo_${today}.json`,
        message: json,
      });
    } catch {
      Alert.alert('Error', 'No se pudo preparar el archivo de respaldo.');
    }
  };

  const handleRestoreBackup = async () => {
    try {
      await importBackupJson(backupJsonInput);
      setBackupJsonInput('');
      setShowRestoreJsonModal(false);
      Alert.alert(
        'Respaldo restaurado',
        'Tus cuentas, movimientos, préstamos, metas y categorías fueron restaurados.'
      );
    } catch {
      Alert.alert('Error', 'El texto JSON pegado no tiene un formato de respaldo válido.');
    }
  };

  const handleToggleDailyReminder = async (enabled: boolean) => {
    setReminderEnabled(enabled);
    if (!enabled) {
      await cancelDailyExpenseReminder();
      await updateUserProfile({ dailyReminderEnabled: false });
    } else {
      const parts = reminderTime.split(':').map(Number);
      const h = parts[0] ?? 20;
      const m = parts[1] ?? 0;
      await scheduleDailyExpenseReminder(h, m);
      await updateUserProfile({ dailyReminderEnabled: true, dailyReminderTime: reminderTime });
    }
  };

  const handleSaveReminderTime = async (h: number, m: number, timeStr: string) => {
    setReminderTime(timeStr);
    setReminderEnabled(true);
    await scheduleDailyExpenseReminder(h, m);
    await updateUserProfile({ dailyReminderEnabled: true, dailyReminderTime: timeStr });
    setShowDailyReminderModal(false);
    Alert.alert('Hora guardada', `Recordatorio diario programado a las ${formatTime12h(timeStr)}.`);
  };

  const handleSaveCustomReminder = async () => {
    const h = parseInt(customHourInput, 10);
    const m = parseInt(customMinuteInput, 10);
    if (isNaN(h) || h < 0 || h > 23 || isNaN(m) || m < 0 || m > 59) {
      Alert.alert('Hora inválida', 'Ingresa una hora entre 00 y 23 y minutos entre 00 y 59.');
      return;
    }
    const formatted = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    await handleSaveReminderTime(h, m, formatted);
  };

  const handleResetZero = () => {
    Alert.alert(
      'Borrar todos mis datos',
      '¿Seguro que deseas borrar todas tus cuentas, préstamos, metas, presupuestos y movimientos? La app volverá a $0.00.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirmación final',
              'Esta acción eliminará permanentemente todos tus datos locales y mostrará la pantalla de bienvenida. ¿Confirmas?',
              [
                { text: 'No, conservar datos', style: 'cancel' },
                {
                  text: 'Sí, borrar todo',
                  style: 'destructive',
                  onPress: async () => {
                    await resetToZero();
                    await setHasCompletedOnboarding(false);
                    setShowOnboardingModal(true);
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  const handleOpenPrivacyPolicy = async () => {
    const url = 'https://jeisoncrespo.github.io/Perk-wallet/privacidad.html';
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
        return;
      }
    } catch {}
    Alert.alert(
      'Política de privacidad',
      'Perk Wallet guarda todos tus datos localmente en SQLite dentro de tu teléfono. El respaldo en Google Drive es opcional y solo se activa si tú lo autorizas. No vendemos ni compartimos tu información.'
    );
  };

  const currencySummary = [
    userProfile.currency || 'USD',
    ...(userProfile.secondaryCurrencies || []),
  ].join(' · ');

  return (
    <>
      <Screen scrollRef={scrollRef}>
        <ScreenHeader title="Ajustes" />

        <GoogleAccountCard
          onOpenPerks={() => router.push('/perks')}
          onEditProfile={handleOpenEditProfile}
        />

        <Section header={<Overline>Preferencias</Overline>}>
          <ListGroup>
            <SettingRow
              icon={Moon}
              title="Modo oscuro"
              right={
                <Toggle value={isDark} onChange={() => toggleTheme()} label="Modo oscuro" />
              }
            />
            <AppearanceRow onPress={() => setShowAppearance(true)} />
            <GameToggleRow />
            <SettingRow
              icon={CircleDollarSign}
              title="Monedas"
              value={currencySummary}
              chevron
              onPress={() => setShowCurrencyModal(true)}
            />
            <SettingRow
              icon={Bell}
              title="Recordatorio diario"
              subtitle={
                reminderEnabled
                  ? `Todos los días a las ${formatTime12h(reminderTime)}`
                  : 'Desactivado · toca para configurar'
              }
              right={
                <Toggle
                  value={reminderEnabled}
                  onChange={handleToggleDailyReminder}
                  label="Recordatorio diario"
                />
              }
              onPress={() => setShowDailyReminderModal(true)}
            />
            <SettingRow
              icon={Tag}
              title="Categorías"
              value={String(categories.length)}
              chevron
              onPress={() => setShowCategoriesModal(true)}
            />
          </ListGroup>
        </Section>

        <DriveBackupSection />

        <Section header={<Overline>Respaldo en archivo</Overline>}>
          <ListGroup>
            <SettingRow
              icon={Cloud}
              tone="info"
              title="Exportar respaldo"
              subtitle="Archivo JSON local para guardar o compartir"
              chevron
              onPress={handleBackupToGoogleDrive}
            />
            <SettingRow
              icon={RotateCcw}
              title="Importar respaldo"
              subtitle="Restaurar datos desde texto o archivo JSON"
              chevron
              onPress={() => setShowRestoreJsonModal(true)}
            />
            <SettingRow
              icon={FileDown}
              title="Exportar movimientos"
              subtitle="Archivo CSV para Excel"
              chevron
              onPress={() => setShowExportCsvModal(true)}
            />
          </ListGroup>
        </Section>

        <Section header={<Overline>Seguridad</Overline>}>
          <ListGroup>
            <SettingRow
              icon={Lock}
              title="Bloqueo con PIN"
              subtitle={securitySettings.pinEnabled ? 'Activo al abrir la app' : 'Sin PIN'}
              right={
                <Toggle
                  value={securitySettings.pinEnabled}
                  onChange={() => handleOpenSecurity()}
                  label="Bloqueo con PIN"
                />
              }
              onPress={handleOpenSecurity}
            />
            {biometricAvailable ? (
              <View style={{ opacity: securitySettings.pinEnabled ? 1 : 0.5 }}>
                <SettingRow
                  icon={Fingerprint}
                  title="Desbloquear con huella"
                  subtitle={
                    securitySettings.pinEnabled
                      ? 'Si falla, se pide el PIN'
                      : 'Primero activa el PIN'
                  }
                  right={
                    <Toggle
                      value={securitySettings.pinEnabled ? biometricUnlock : false}
                      onChange={(val) => {
                        if (!securitySettings.pinEnabled) return;
                        setBiometricUnlock(val);
                      }}
                      label="Desbloquear con huella"
                    />
                  }
                />
              </View>
            ) : null}
            <GoogleSignOutRow />
          </ListGroup>
        </Section>

        <Section header={<Overline>Privacidad</Overline>}>
          <ListGroup>
            <SettingRow
              title="Política de privacidad"
              right={<ArrowUpRight size={18} color={c.textMuted} strokeWidth={1.8} />}
              onPress={handleOpenPrivacyPolicy}
            />
            <SettingRow title="Borrar todos mis datos" danger onPress={handleResetZero} />
          </ListGroup>
        </Section>

        {__DEV__ ? (
          <Section header={<Overline>Desarrollo</Overline>}>
            <ListGroup>
              <SettingRow
                title="Ver diseño de referencia"
                chevron
                onPress={() => router.push('/diseno')}
              />
            </ListGroup>
          </Section>
        ) : null}

        <Text style={[T.caption, { color: c.textMuted, textAlign: 'center', marginTop: 4 }]}>
          Tus datos se guardan solo en este teléfono.{'\n'}Perk Wallet · versión 1.1.0
        </Text>
      </Screen>

      {/* Hoja inferior: Editar Perfil */}
      <ProfileModal
        visible={showEditProfileModal}
        onClose={() => setShowEditProfileModal(false)}
      />

      {/* Hoja inferior: Monedas */}
      {showCurrencyModal ? (
        <BottomSheet
          visible={showCurrencyModal}
          title="Moneda principal y secundarias"
          onClose={() => setShowCurrencyModal(false)}
        >
          <SearchField
            placeholder="Buscar país o divisa (USD, COP, EUR...)"
            value={currencySearch}
            onChangeText={setCurrencySearch}
          />
          {filteredCurrencies.map((item: CurrencyOption) => {
            const isSelected = (userProfile.currency || 'USD') === item.code;
            const secondaryList = userProfile.secondaryCurrencies || [];
            const isSecondary = secondaryList.includes(item.code);
            return (
              <OptionRow
                key={item.code}
                title={`${item.code} (${item.symbol})`}
                subtitle={item.name}
                selected={isSelected}
                right={
                  isSelected ? (
                    <Check size={18} color={c.primary} />
                  ) : (
                    <Chip
                      label={isSecondary ? 'Secundaria' : '+ Secundaria'}
                      active={isSecondary}
                      onPress={async () => {
                        const nextSec = isSecondary
                          ? secondaryList.filter((x) => x !== item.code)
                          : [...secondaryList, item.code];
                        await updateUserProfile({ secondaryCurrencies: nextSec });
                      }}
                    />
                  )
                }
                onPress={async () => {
                  const nextSec = secondaryList.filter((x) => x !== item.code);
                  await updateUserProfile({ currency: item.code, secondaryCurrencies: nextSec });
                  setShowCurrencyModal(false);
                }}
              />
            );
          })}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Recordatorio Diario */}
      {showDailyReminderModal ? (
        <BottomSheet
          visible={showDailyReminderModal}
          title="Recordatorio diario"
          onClose={() => setShowDailyReminderModal(false)}
          footer={<Button label="Guardar hora" onPress={handleSaveCustomReminder} />}
        >
          <ListGroup>
            <SettingRow
              title="Activar recordatorio diario"
              right={
                <Toggle
                  value={reminderEnabled}
                  onChange={handleToggleDailyReminder}
                  label="Activar recordatorio"
                />
              }
            />
            <FormRow label="Hora">
              <FormInput
                keyboardType="number-pad"
                maxLength={2}
                placeholder="20"
                value={customHourInput}
                onChangeText={setCustomHourInput}
              />
            </FormRow>
            <FormRow label="Minuto">
              <FormInput
                keyboardType="number-pad"
                maxLength={2}
                placeholder="00"
                value={customMinuteInput}
                onChangeText={setCustomMinuteInput}
              />
            </FormRow>
          </ListGroup>
          <FormLabel>Horarios recomendados</FormLabel>
          {RECOMMENDED_REMINDER_HOURS.map((rec) => (
            <OptionRow
              key={rec.text}
              title={rec.label}
              selected={reminderEnabled && reminderTime === rec.text}
              right={
                reminderEnabled && reminderTime === rec.text ? (
                  <Check size={18} color={c.primary} />
                ) : undefined
              }
              onPress={() => handleSaveReminderTime(rec.hour, rec.minute, rec.text)}
            />
          ))}
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Seguridad PIN */}
      {showSecurityModal ? (
        <BottomSheet
          visible={showSecurityModal}
          title="Seguridad y PIN"
          onClose={() => setShowSecurityModal(false)}
          footer={<Button label="Guardar seguridad" onPress={handleSaveSecurity} />}
        >
          <ListGroup>
            <SettingRow
              title="Activar PIN de seguridad"
              right={
                <Toggle value={pinEnabled} onChange={setPinEnabled} label="Activar PIN" />
              }
            />
            {pinEnabled ? (
              <>
                <FormRow label="PIN">
                  <FormInput
                    placeholder="4 a 6 dígitos"
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    value={pinInput}
                    onChangeText={setPinInput}
                  />
                </FormRow>
                <SettingRow
                  title="Pedir al abrir la app"
                  right={
                    <Toggle
                      value={requirePinOnOpen}
                      onChange={setRequirePinOnOpen}
                      label="Pedir PIN al abrir"
                    />
                  }
                />
              </>
            ) : null}
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Restaurar JSON */}
      {showRestoreJsonModal ? (
        <BottomSheet
          visible={showRestoreJsonModal}
          title="Restaurar copia JSON"
          onClose={() => setShowRestoreJsonModal(false)}
          footer={<Button label="Restaurar datos" onPress={handleRestoreBackup} />}
        >
          <Card>
            <FormInput
              multiline
              placeholder="Pega aquí el contenido del respaldo JSON..."
              value={backupJsonInput}
              onChangeText={setBackupJsonInput}
            />
          </Card>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Gestor de Categorías */}
      {showCategoriesModal ? (
        <BottomSheet
          visible={showCategoriesModal}
          title="Categorías"
          onClose={() => setShowCategoriesModal(false)}
          footer={
            <Button label="Nueva categoría" icon={Plus} onPress={handleOpenCatCreate} />
          }
        >
          <Segmented
            options={[
              { key: 'expense', label: 'Gastos' },
              { key: 'income', label: 'Ingresos' },
            ]}
            value={tabType}
            onChange={setTabType}
          />
          <ListGroup>
            {filteredCategories.map((cat) => (
              <ListRow
                key={cat.id}
                left={<SmartIcon iconName={cat.icon} color={cat.color} />}
                title={cat.name}
                subtitle={cat.isCustom ? 'Personalizada' : 'Base'}
                right={
                  <Row gap={S.tileGap}>
                    <IconButton
                      icon={Edit3}
                      label="Editar categoría"
                      variant="alt"
                      onPress={() => handleOpenCatEdit(cat)}
                    />
                    {cat.isCustom ? (
                      <IconButton
                        icon={Trash2}
                        label="Eliminar categoría"
                        variant="alt"
                        onPress={() => deleteCategory(cat.id)}
                      />
                    ) : null}
                  </Row>
                }
              />
            ))}
          </ListGroup>
        </BottomSheet>
      ) : null}

      {/* Hoja inferior: Crear / Editar Categoría */}
      {showCatEditModal ? (
        <BottomSheet
          visible={showCatEditModal}
          title={editingCategory ? 'Editar categoría' : 'Nueva categoría'}
          onClose={() => setShowCatEditModal(false)}
          footer={<Button label="Guardar categoría" onPress={handleSaveCategory} />}
        >
          <ListGroup>
            <FormRow label="Nombre">
              <FormInput
                placeholder="Ej. Gaming, Mascotas..."
                value={catName}
                onChangeText={setCatName}
              />
            </FormRow>
          </ListGroup>
          <FormLabel>Color</FormLabel>
          <ColorSwatchRow
            colors={CATEGORY_COLOR_PALETTE}
            selected={selectedColor}
            onSelect={setSelectedColor}
          />
          <SearchField
            placeholder="Buscar ícono (Netflix, café, auto...)"
            value={iconSearch}
            onChangeText={setIconSearch}
          />
          <ChipRow>
            {filteredIcons.slice(0, 24).map((item) => (
              <Pressable
                key={item.icon}
                onPress={() => setSelectedIcon(item.icon)}
                accessibilityRole="button"
              >
                <IconTile
                  tone={selectedIcon === item.icon ? 'primary' : 'neutral'}
                  node={
                    <Ionicons
                      name={(item.icon.startsWith('mci:') ? 'pricetag-outline' : item.icon) as any}
                      size={18}
                      color={selectedIcon === item.icon ? c.primary : c.text}
                    />
                  }
                />
              </Pressable>
            ))}
          </ChipRow>
        </BottomSheet>
      ) : null}

      {showAppearance ? (
        <BottomSheet visible={showAppearance} title="Tema y colores" onClose={() => setShowAppearance(false)}>
          <AppearanceSettings />
        </BottomSheet>
      ) : null}

      <ExportCsvSheet
        visible={showExportCsvModal}
        onClose={() => setShowExportCsvModal(false)}
      />

      {showOnboardingModal && !welcomeSeen ? (
        <Modal visible animationType="fade" statusBarTranslucent>
          <WelcomeGoogle onDone={() => { void markWelcomeSeen(); }} />
        </Modal>
      ) : null}

      <OnboardingView
        visible={showOnboardingModal && welcomeSeen}
        onFinish={() => setShowOnboardingModal(false)}
      />
    </>
  );
}
