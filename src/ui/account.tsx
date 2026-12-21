/**
 * Perk Wallet — piezas de cuenta de Google y respaldo en Drive (diseños "MezclaBienvenida" y "MezclaAjustes").
 *
 * Bienvenida:  <WelcomeGoogle onDone={() => …}/>   (pantalla completa, antes del onboarding)
 * Ajustes:     <GoogleAccountCard onOpenPerks={…}/> arriba
 *              <DriveBackupSection/>                grupo "RESPALDO EN GOOGLE DRIVE"
 *              <GoogleSignOutRow/>                  al final de SEGURIDAD
 *
 * Todas usan useGoogleAccount(). En Expo Go (sin Google) muestran el aviso de que se necesita el APK
 * o no se muestran.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { Check, Cloud, CloudDownload, CloudUpload, LogOut, ShieldCheck, Smartphone, WifiOff } from 'lucide-react-native';
import { F, R, S, T, useUI } from './theme';
import { Button, Card, ListGroup, Overline, SettingRow, Toggle } from './components';
import { BottomSheet } from './blocks';
import { LevelAvatar } from './game';
import { useGame } from '../game/GameContext';
import { useAppearance } from './appearance';
import { useFinance } from '../context/FinanceContext';
import { useGoogleAccount } from '../services/useGoogleAccount';
import type { DriveBackupInfo } from '../services/googleDrive';
import { formatRelativeBackup } from '../utils/formatters';

/* ───────────── Botón de Google ───────────── */

/** "G" de Google en 4 colores, sin imagen externa. */
function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.72, lineHeight: size * 0.9, color: '#4285F4' }}>G</Text>
    </View>
  );
}

/** Botón blanco "Continuar con Google" (estilo de las guías de Google para Android). */
export function GoogleButton({ onPress, busy, label = 'Continuar con Google' }: { onPress: () => void; busy?: boolean; label?: string }) {
  return (
    <Pressable
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy }}
      style={({ pressed }) => ({
        height: 52,
        borderRadius: R.button,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#DADCE0',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {busy ? <ActivityIndicator color="#1F1F1F" /> : <GoogleG size={20} />}
      <Text style={{ fontFamily: F.semibold, fontSize: 15, color: '#1F1F1F' }}>{busy ? 'Conectando…' : label}</Text>
    </Pressable>
  );
}

/* ───────────── Bienvenida ───────────── */

function Benefit({ icon: Icon, title, text }: { icon: typeof Cloud; title: string; text: string }) {
  const { c } = useUI();
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <View style={{ width: 40, height: 40, borderRadius: R.icon, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={c.primary} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[T.bodyStrong, { color: c.text }]}>{title}</Text>
        <Text style={[T.caption, { color: c.textSecondary }]}>{text}</Text>
      </View>
    </View>
  );
}

/**
 * Pantalla de bienvenida. `onDone` se llama al entrar con Google o al tocar "Usar sin cuenta".
 * Si Google no está disponible (Expo Go), solo muestra "Empezar".
 */
export function WelcomeGoogle({ onDone }: { onDone: () => void }) {
  const { c } = useUI();
  const g = useGoogleAccount();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingHorizontal: S.screenX, paddingTop: 72, paddingBottom: 32, gap: 28 }}>
      <View style={{ gap: 10 }}>
        <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.numBold, fontSize: 28, color: c.onPrimary }}>P</Text>
        </View>
        <Text style={[T.screenTitle, { color: c.text }]}>Tus finanzas, con nivel</Text>
        <Text style={[T.body, { color: c.textSecondary }]}>Controla cuentas, tarjetas y cuotas, y gana perks con buenos hábitos.</Text>
      </View>

      <View style={{ gap: 16 }}>
        <Benefit icon={WifiOff} title="Funciona sin conexión." text="Tus datos viven en tu teléfono." />
        <Benefit icon={Cloud} title="Respaldo en tu Google Drive." text="Si cambias de teléfono, restauras todo." />
      </View>

      <View style={{ flex: 1 }} />

      <View style={{ gap: 10 }}>
        {g.available ? (
          <>
            <GoogleButton
              busy={g.busy === 'signin'}
              onPress={async () => {
                const u = await g.signIn();
                if (u) onDone();
              }}
            />
            <Button label="Usar sin cuenta" variant="secondary" onPress={onDone} />
            {g.error ? <Text style={[T.caption, { color: c.danger, textAlign: 'center' }]}>{g.error}</Text> : null}
            <Text style={[T.caption, { color: c.textMuted, textAlign: 'center' }]}>Puedes conectar Google después desde Ajustes.</Text>
          </>
        ) : (
          <>
            <Button label="Empezar" onPress={onDone} />
            <Text style={[T.caption, { color: c.textMuted, textAlign: 'center' }]}>La conexión con Google está disponible en el APK.</Text>
          </>
        )}
      </View>
    </View>
  );
}

/* ───────────── Ajustes ───────────── */

/** Tarjeta de perfil arriba de Ajustes: foto con nivel, nombre, correo, estado de Google y "Ver perks". */
export function GoogleAccountCard({ onOpenPerks, onEditProfile }: { onOpenPerks?: () => void; onEditProfile?: () => void }) {
  const { c } = useUI();
  const { userProfile, isDriveConnected } = useFinance();
  const { enabled, level } = useGame();
  const { appearance } = useAppearance();
  const g = useGoogleAccount();
  const name = userProfile.name?.trim() || 'Tu perfil';
  const connected = !!g.user || (isDriveConnected && userProfile.isLogged);

  return (
    <Card padding={16} radius={R.cardLg}>
      <Pressable onPress={onEditProfile} accessibilityRole="button" accessibilityLabel="Editar perfil" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <LevelAvatar uri={userProfile.avatarUri} initial={name.charAt(0).toUpperCase()} size={56} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: c.text }}>{name}</Text>
          {userProfile.email ? <Text numberOfLines={1} style={[T.caption, { color: c.textSecondary }]}>{userProfile.email}</Text> : null}
          {connected ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Check size={13} color={c.primary} strokeWidth={3} />
              <Text style={[T.captionStrong, { color: c.primary }]}>Conectado con Google</Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      {enabled ? (
        <Pressable
          onPress={onOpenPerks}
          accessibilityRole="button"
          accessibilityLabel="Ver perks"
          style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTopWidth: 1, borderTopColor: c.divider }}
        >
          <Text style={[T.label, { fontFamily: F.semibold, color: c.text }]}>
            Nivel {level.level} · <Text style={{ fontFamily: F.medium, color: c.textSecondary }}>{appearance.title ?? level.title}</Text>
          </Text>
          <Text style={[T.link, { color: c.primary }]}>Ver perks</Text>
        </Pressable>
      ) : null}

      {!connected ? (
        <View style={{ marginTop: 14, gap: 8 }}>
          {g.available ? (
            <GoogleButton label="Conectar con Google" busy={g.busy === 'signin'} onPress={() => void g.signIn()} />
          ) : (
            <Text style={[T.caption, { color: c.textMuted }]}>Conectar con Google funciona en el APK, no en Expo Go.</Text>
          )}
          {g.error ? <Text style={[T.caption, { color: c.danger }]}>{g.error}</Text> : null}
        </View>
      ) : null}
    </Card>
  );
}

function sizeLabel(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/** Grupo "RESPALDO EN GOOGLE DRIVE": copia automática, respaldar ahora y restaurar. Solo se muestra con Google conectado. */
export function DriveBackupSection() {
  const { c } = useUI();
  const finance = useFinance();
  const g = useGoogleAccount();
  const [picker, setPicker] = useState(false);
  const [list, setList] = useState<DriveBackupInfo[] | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!g.available || !finance.isDriveConnected) return null;

  const last = finance.lastDriveBackupAt ? `Último: ${formatRelativeBackup(finance.lastDriveBackupAt)}` : 'Aún no hay copias en Drive';

  const openRestore = async () => {
    setPicker(true);
    setList(null);
    const items = await g.listBackups();
    setList(items ?? []);
  };

  const confirmRestore = (b: DriveBackupInfo) => {
    Alert.alert(
      'Restaurar esta copia',
      `Se reemplazarán los datos de este teléfono por la copia del ${formatRelativeBackup(b.modifiedTime)}. Esto no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            const ok = await g.restore(b);
            if (ok) {
              setPicker(false);
              setDoneMsg('Datos restaurados');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ gap: S.headerGap }}>
      <Overline>RESPALDO EN GOOGLE DRIVE</Overline>
      <ListGroup>
        <SettingRow
          icon={Cloud}
          tone="info"
          title="Copia automática"
          subtitle="Al abrir y al salir de la app, máximo 2 veces al día"
          right={<Toggle label="Copia automática" value={finance.autoDriveBackupEnabled} onChange={(v) => void finance.toggleAutoDriveBackup(v)} />}
        />
        <SettingRow
          icon={CloudUpload}
          tone="primary"
          title={g.busy === 'backup' ? 'Respaldando…' : 'Respaldar ahora'}
          subtitle={doneMsg ?? last}
          subtitleColor={doneMsg ? c.primary : undefined}
          right={g.busy === 'backup' ? <ActivityIndicator color={c.primary} /> : undefined}
          onPress={
            g.busy
              ? undefined
              : async () => {
                  setDoneMsg(null);
                  const at = await g.backupNow();
                  if (at) setDoneMsg('Listo · respaldo guardado en Drive');
                }
          }
        />
        <SettingRow
          icon={CloudDownload}
          tone="warning"
          title="Restaurar desde Drive"
          subtitle="Elige una copia y reemplaza los datos de este teléfono"
          chevron
          onPress={g.busy ? undefined : openRestore}
        />
      </ListGroup>
      {g.error ? <Text style={[T.caption, { color: c.danger }]}>{g.error}</Text> : null}

      <BottomSheet visible={picker} title="Restaurar desde Drive" onClose={() => setPicker(false)}>
        {list === null ? (
          <ActivityIndicator color={c.primary} />
        ) : list.length === 0 ? (
          <Text style={[T.body, { color: c.textSecondary }]}>No hay copias en esta cuenta de Google todavía.</Text>
        ) : (
          <ListGroup>
            {list.map((b) => (
              <SettingRow
                key={b.id}
                icon={b.name === 'perkwallet-backup.json' ? ShieldCheck : Smartphone}
                tone={b.name === 'perkwallet-backup.json' ? 'primary' : 'neutral'}
                title={b.name === 'perkwallet-backup.json' ? 'Copia más reciente' : `Copia del ${b.name.replace('perkwallet-', '').replace('.json', '')}`}
                subtitle={`${formatRelativeBackup(b.modifiedTime)} · ${sizeLabel(b.size)}`}
                chevron
                onPress={g.busy ? undefined : () => confirmRestore(b)}
              />
            ))}
          </ListGroup>
        )}
        {g.busy === 'restore' ? <Text style={[T.caption, { color: c.textSecondary }]}>Restaurando…</Text> : null}
      </BottomSheet>
    </View>
  );
}

/** Fila "Cerrar sesión de Google" (va dentro de un ListGroup). Solo aparece con Google conectado. */
export function GoogleSignOutRow() {
  const { isDriveConnected } = useFinance();
  const g = useGoogleAccount();
  if (!g.available || (!g.user && !isDriveConnected)) return null;
  return (
    <SettingRow
      icon={LogOut}
      tone="danger"
      danger
      title="Cerrar sesión de Google"
      subtitle="Tus datos se quedan en el teléfono"
      onPress={() =>
        Alert.alert('Cerrar sesión de Google', 'Se apagará el respaldo en Drive. Tus datos siguen en este teléfono.', [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Cerrar sesión', style: 'destructive', onPress: () => void g.signOut() },
        ])
      }
    />
  );
}
