/**
 * Perk Wallet — inicio de sesión con Google (opcional).
 *
 * - Usa @react-native-google-signin/google-signin (v17). Instalar con:
 *     npx expo install @react-native-google-signin/google-signin
 * - NO funciona en Expo Go (necesita una app compilada: APK o development build).
 *   En Expo Go, isGoogleAvailable() devuelve false y la app sigue funcionando sin cuenta.
 * - El módulo nativo se carga con require() dentro de try/catch, así nada se rompe si falta.
 * - Pide solo el permiso "drive.appdata": una carpeta oculta de Drive que solo ve esta app.
 *   No da acceso a los demás archivos del usuario.
 *
 * El "Web client ID" va en app.json → expo.extra.googleWebClientId (ver PERKS_GEMINI.md, Parte 6).
 */
import { NativeModules, TurboModuleRegistry } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export type GoogleUser = {
  id: string;
  name: string | null;
  email: string;
  photo: string | null;
};

/* Tipos mínimos del módulo (para no depender de él al compilar). */
type GUser = { user: { id: string; name: string | null; email: string; photo: string | null } };
type GModule = {
  GoogleSignin: {
    configure: (o: { webClientId?: string; scopes?: string[]; offlineAccess?: boolean }) => void;
    hasPlayServices: (o?: { showPlayServicesUpdateDialog?: boolean }) => Promise<boolean>;
    signIn: () => Promise<{ type: 'success'; data: GUser } | { type: 'cancelled'; data: null }>;
    signInSilently: () => Promise<{ type: 'success'; data: GUser } | { type: 'noSavedCredentialFound'; data: null }>;
    getTokens: () => Promise<{ idToken: string; accessToken: string }>;
    clearCachedAccessToken: (token: string) => Promise<null>;
    signOut: () => Promise<null>;
    revokeAccess: () => Promise<null>;
    hasPreviousSignIn: () => boolean;
    getCurrentUser: () => GUser | null;
  };
  statusCodes: { SIGN_IN_CANCELLED: string; IN_PROGRESS: string; PLAY_SERVICES_NOT_AVAILABLE: string; SIGN_IN_REQUIRED: string };
};

let mod: GModule | null | undefined;
let configured = false;

function load(): GModule | null {
  if (mod !== undefined) return mod;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    mod = null; // Expo Go
    return mod;
  }
  // Primero se revisa si la parte nativa existe en esta app instalada.
  // Ojo: en modo desarrollo, Metro muestra la pantalla roja aunque el require esté en try/catch,
  // así que NUNCA se debe hacer el require si la parte nativa no está (Expo Go o un APK viejo).
  if (!hasNativeModule()) {
    mod = null;
    return mod;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@react-native-google-signin/google-signin') as GModule;
  } catch {
    mod = null;
  }
  return mod;
}

function hasNativeModule(): boolean {
  try {
    if (TurboModuleRegistry.get('RNGoogleSignin')) return true;
  } catch {}
  try {
    return Boolean((NativeModules as Record<string, unknown>).RNGoogleSignin);
  } catch {
    return false;
  }
}

function webClientId(): string | undefined {
  const extra = (Constants.expoConfig?.extra ?? {}) as { googleWebClientId?: string };
  return extra.googleWebClientId || undefined;
}

function ensureConfigured(m: GModule): void {
  if (configured) return;
  m.GoogleSignin.configure({ webClientId: webClientId(), scopes: [DRIVE_APPDATA_SCOPE], offlineAccess: false });
  configured = true;
}

/** ¿Se puede mostrar "Continuar con Google"? (false en Expo Go o si falta el módulo). */
export function isGoogleAvailable(): boolean {
  return load() !== null;
}

function toUser(u: GUser): GoogleUser {
  return { id: u.user.id, name: u.user.name, email: u.user.email, photo: u.user.photo };
}

export class GoogleAuthError extends Error {
  constructor(
    message: string,
    public code: 'unavailable' | 'play_services' | 'in_progress' | 'network' | 'config' | 'unknown'
  ) {
    super(message);
  }
}

/** Abre la ventana de Google. Devuelve null si el usuario cancela. */
export async function signInWithGoogle(): Promise<GoogleUser | null> {
  const m = load();
  if (!m) throw new GoogleAuthError('Google no está disponible en esta versión de la app (Expo Go). Usa el APK.', 'unavailable');
  ensureConfigured(m);
  try {
    await m.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await m.GoogleSignin.signIn();
    if (res.type !== 'success') return null;
    const u = toUser(res.data);
    session = Promise.resolve(u);
    return u;
  } catch (e) {
    throw translate(m, e);
  }
}

let session: Promise<GoogleUser | null> | null = null;

/** Al abrir la app: recupera la sesión sin mostrar nada (una sola vez). null si no había sesión. */
export function restoreGoogleSession(): Promise<GoogleUser | null> {
  if (!session) session = restoreSessionNow();
  return session;
}

async function restoreSessionNow(): Promise<GoogleUser | null> {
  const m = load();
  if (!m) return null;
  ensureConfigured(m);
  try {
    if (!m.GoogleSignin.hasPreviousSignIn()) return null;
    const res = await m.GoogleSignin.signInSilently();
    return res.type === 'success' ? toUser(res.data) : null;
  } catch {
    return null;
  }
}

/** Token para llamar a la API de Drive. Lanza error si no hay sesión. */
export async function getGoogleAccessToken(): Promise<string> {
  const m = load();
  if (!m) throw new GoogleAuthError('Google no está disponible en esta versión de la app.', 'unavailable');
  ensureConfigured(m);
  try {
    const { accessToken } = await m.GoogleSignin.getTokens();
    return accessToken;
  } catch (e) {
    throw translate(m, e);
  }
}

/** Si Drive responde 401, se borra el token guardado y se pide uno nuevo. */
export async function refreshGoogleAccessToken(oldToken: string): Promise<string> {
  const m = load();
  if (!m) throw new GoogleAuthError('Google no está disponible.', 'unavailable');
  try {
    await m.GoogleSignin.clearCachedAccessToken(oldToken);
  } catch {}
  return getGoogleAccessToken();
}

/** Cerrar sesión de Google (los datos de la app se quedan en el teléfono). */
export async function signOutGoogle(): Promise<void> {
  session = Promise.resolve(null);
  const m = load();
  if (!m) return;
  try {
    await m.GoogleSignin.signOut();
  } catch {}
}

/** Quitar el permiso por completo (opción "Desconectar Google" en Ajustes). */
export async function disconnectGoogle(): Promise<void> {
  const m = load();
  if (!m) return;
  try {
    await m.GoogleSignin.revokeAccess();
  } catch {}
  await signOutGoogle();
}

function translate(m: GModule, e: unknown): GoogleAuthError {
  const code = (e as { code?: string })?.code;
  const msg = String((e as Error)?.message ?? e);
  if (code === m.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return new GoogleAuthError('Este teléfono necesita Google Play Services actualizado.', 'play_services');
  if (code === m.statusCodes.IN_PROGRESS) return new GoogleAuthError('Ya hay un inicio de sesión en curso.', 'in_progress');
  if (/DEVELOPER_ERROR|10:/.test(msg)) {
    return new GoogleAuthError('Falta configurar Google (SHA-1 o Web client ID). Revisa la Parte 6 de PERKS_GEMINI.md.', 'config');
  }
  if (/network|7:/i.test(msg)) return new GoogleAuthError('Sin conexión. Inténtalo de nuevo.', 'network');
  return new GoogleAuthError('No se pudo iniciar sesión con Google.', 'unknown');
}
