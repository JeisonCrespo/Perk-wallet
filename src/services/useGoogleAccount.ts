/**
 * Perk Wallet — todo lo de la cuenta de Google en un solo hook para las pantallas.
 *
 *   const g = useGoogleAccount();
 *   g.available        → false en Expo Go: ocultar los botones de Google
 *   g.signIn()         → abre Google, guarda nombre, correo y foto en el perfil, y activa Drive
 *   g.backupNow()      → sube el respaldo a Drive (incluye tus puntos y niveles)
 *   g.listBackups()    → copias disponibles para restaurar
 *   g.restore(id)      → reemplaza los datos del teléfono por esa copia
 *   g.signOut()        → cierra sesión de Google; los datos se quedan en el teléfono
 *   g.busy / g.error   → para mostrar "Respaldando…" o el mensaje de error
 */
import { useCallback, useEffect, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { awardXp, getCachedXpEvents, importXpEvents } from '../game/engine';
import { todayKey, type XpEvent } from '../game/rules';
import { isGoogleAvailable, restoreGoogleSession, signInWithGoogle, signOutGoogle, type GoogleUser } from './googleAuth';
import { downloadDriveBackup, listDriveBackups, uploadDriveBackup, type DriveBackupInfo } from './googleDrive';

/** Agrega los puntos del juego al JSON del respaldo. */
export function withXp(json: string): string {
  try {
    const data = JSON.parse(json);
    data.xpEvents = getCachedXpEvents();
    return JSON.stringify(data);
  } catch {
    return json;
  }
}

/** Saca los puntos del JSON restaurado (si los trae). */
export async function restoreXpFrom(json: string): Promise<void> {
  try {
    const data = JSON.parse(json) as { xpEvents?: XpEvent[] };
    if (Array.isArray(data.xpEvents)) await importXpEvents(data.xpEvents);
  } catch {}
}

export function useGoogleAccount() {
  const finance = useFinance();
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [busy, setBusy] = useState<null | 'signin' | 'backup' | 'restore' | 'list'>(null);
  const [error, setError] = useState<string | null>(null);
  const available = isGoogleAvailable();

  // Recuperar sesión al abrir
  useEffect(() => {
    if (!available) return;
    restoreGoogleSession().then(setUser);
  }, [available]);

  const run = useCallback(async <T,>(kind: NonNullable<typeof busy>, fn: () => Promise<T>): Promise<T | null> => {
    setBusy(kind);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError((e as Error)?.message ?? 'Algo salió mal.');
      return null;
    } finally {
      setBusy(null);
    }
  }, []);

  const signIn = useCallback(
    () =>
      run('signin', async () => {
        const u = await signInWithGoogle();
        if (!u) return null; // canceló
        setUser(u);
        await finance.updateUserProfile({
          name: finance.userProfile.name?.trim() || u.name || '',
          email: u.email,
          avatarUri: finance.userProfile.avatarUri || u.photo || undefined,
          isLogged: true,
        });
        await finance.connectGoogleDrive(u.email);
        return u;
      }),
    [run, finance]
  );

  const backupNow = useCallback(
    () =>
      run('backup', async () => {
        const at = await uploadDriveBackup(withXp(finance.exportBackupJson()));
        await finance.recordDriveBackupTimestamp();
        void awardXp('backup', todayKey());
        return at;
      }),
    [run, finance]
  );

  const listBackups = useCallback(() => run('list', () => listDriveBackups()), [run]);

  const restore = useCallback(
    (backup: DriveBackupInfo) =>
      run('restore', async () => {
        const json = await downloadDriveBackup(backup.id);
        await finance.importBackupJson(json);
        await restoreXpFrom(json);
        return true;
      }),
    [run, finance]
  );

  const signOut = useCallback(async () => {
    await signOutGoogle();
    setUser(null);
    await finance.disconnectGoogleDrive();
    await finance.logoutUser();
  }, [finance]);

  return { available, user, busy, error, clearError: () => setError(null), signIn, backupNow, listBackups, restore, signOut };
}
