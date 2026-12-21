/**
 * Perk Wallet — respaldo REAL en Google Drive (carpeta oculta "appDataFolder").
 *
 * - Guarda un archivo "perkwallet-backup.json" que solo esta app puede ver.
 *   No aparece en "Mi unidad" y no ocupa permisos sobre los demás archivos.
 * - Cada respaldo reemplaza al anterior y además guarda una copia por día
 *   (perkwallet-YYYY-MM-DD.json) y deja solo las últimas 7.
 * - Si el usuario borra la app, el respaldo sigue en su cuenta de Google.
 * - Necesita sesión de Google (googleAuth.ts). Todo usa fetch a la API REST v3.
 */
import { getGoogleAccessToken, refreshGoogleAccessToken } from './googleAuth';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const MAIN_FILE = 'perkwallet-backup.json';
const DAILY_PREFIX = 'perkwallet-';
const KEEP_DAILY = 7;

export type DriveBackupInfo = { id: string; name: string; modifiedTime: string; size: number };

export class DriveError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

/** fetch con token; si responde 401 renueva el token una vez. */
async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getGoogleAccessToken();
  const go = (t: string) => fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${t}` } });
  let res = await go(token);
  if (res.status === 401) {
    token = await refreshGoogleAccessToken(token);
    res = await go(token);
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json())?.error?.message ?? '';
    } catch {}
    if (res.status === 403 && /insufficient/i.test(detail)) {
      throw new DriveError('Falta el permiso de Drive. Cierra sesión de Google y vuelve a entrar aceptando el respaldo.', 403);
    }
    throw new DriveError(detail || `Error de Google Drive (${res.status})`, res.status);
  }
  return res;
}

/** Archivos de respaldo en la carpeta oculta, del más nuevo al más viejo. */
export async function listDriveBackups(): Promise<DriveBackupInfo[]> {
  const q = encodeURIComponent(`name contains '${DAILY_PREFIX}' and trashed = false`);
  const url = `${API}/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime desc&pageSize=50&fields=files(id,name,modifiedTime,size)`;
  const res = await driveFetch(url);
  const json = (await res.json()) as { files?: { id: string; name: string; modifiedTime: string; size?: string }[] };
  return (json.files ?? []).map((f) => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime, size: Number(f.size ?? 0) }));
}

function multipartBody(metadata: object, content: string): { body: string; boundary: string } {
  const boundary = `perkwallet${Date.now()}`;
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${content}\r\n` +
    `--${boundary}--`;
  return { body, boundary };
}

async function createFile(name: string, content: string): Promise<string> {
  const { body, boundary } = multipartBody({ name, parents: ['appDataFolder'], mimeType: 'application/json' }, content);
  const res = await driveFetch(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  return ((await res.json()) as { id: string }).id;
}

async function updateFile(id: string, content: string): Promise<void> {
  const { body, boundary } = multipartBody({ mimeType: 'application/json' }, content);
  await driveFetch(`${UPLOAD}/files/${id}?uploadType=multipart&fields=id`, {
    method: 'PATCH',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
}

async function deleteFile(id: string): Promise<void> {
  try {
    await driveFetch(`${API}/files/${id}`, { method: 'DELETE' });
  } catch {}
}

/**
 * Sube el respaldo (el texto JSON de exportBackupJson()).
 * Devuelve la fecha ISO del respaldo para guardarla como "último respaldo".
 */
export async function uploadDriveBackup(json: string): Promise<string> {
  const files = await listDriveBackups();
  const day = new Date().toISOString().slice(0, 10);
  const dailyName = `${DAILY_PREFIX}${day}.json`;

  const main = files.find((f) => f.name === MAIN_FILE);
  if (main) await updateFile(main.id, json);
  else await createFile(MAIN_FILE, json);

  const daily = files.find((f) => f.name === dailyName);
  if (daily) await updateFile(daily.id, json);
  else await createFile(dailyName, json);

  // Dejar solo las últimas copias diarias
  const dailies = files.filter((f) => f.name !== MAIN_FILE && f.name !== dailyName);
  const extra = dailies.slice(Math.max(0, KEEP_DAILY - 1));
  for (const f of extra) await deleteFile(f.id);

  return new Date().toISOString();
}

/** Descarga un respaldo (por id) como texto JSON. */
export async function downloadDriveBackup(id: string): Promise<string> {
  const res = await driveFetch(`${API}/files/${id}?alt=media`);
  return res.text();
}

/** El respaldo principal (el más reciente). null si nunca se ha respaldado en esta cuenta. */
export async function getLatestDriveBackup(): Promise<DriveBackupInfo | null> {
  const files = await listDriveBackups();
  return files.find((f) => f.name === MAIN_FILE) ?? files[0] ?? null;
}

/**
 * Para la copia automática: sube solo si pasaron al menos `minHours` desde el último respaldo.
 * Devuelve la fecha ISO si subió, o null si no tocaba o falló (nunca lanza error).
 */
export async function autoDriveBackupIfDue(json: string, lastBackupAt: string | null, minHours = 12): Promise<string | null> {
  try {
    if (lastBackupAt && Date.now() - new Date(lastBackupAt).getTime() < minHours * 3_600_000) return null;
    return await uploadDriveBackup(json);
  } catch (e) {
    console.log('Respaldo automático en Drive omitido:', e);
    return null;
  }
}
