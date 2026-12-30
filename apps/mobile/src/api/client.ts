import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  'http://10.0.2.2:5173';

const KEY_ACCESS_TOKEN = 'mk_access_token';
const KEY_REFRESH_TOKEN = 'mk_refresh_token';
const KEY_API_URL = 'mk_api_url';
const KEY_USER_PHONE = 'mk_user_phone';

let cachedBaseUrl = DEFAULT_API_URL;

export async function loadSavedBaseUrl(): Promise<string> {
  try {
    const saved = await SecureStore.getItemAsync(KEY_API_URL);
    if (saved) cachedBaseUrl = saved;
  } catch {
    // Fallback to default on web/unsupported stores
  }
  return cachedBaseUrl;
}

export async function setSavedBaseUrl(url: string): Promise<void> {
  const clean = url.trim().replace(/\/+$/, '');
  cachedBaseUrl = clean || DEFAULT_API_URL;
  await SecureStore.setItemAsync(KEY_API_URL, cachedBaseUrl).catch(() => {});
}

export function getBaseUrl(): string {
  return cachedBaseUrl;
}

export async function getStoredTokens() {
  const [accessToken, refreshToken, mobile] = await Promise.all([
    SecureStore.getItemAsync(KEY_ACCESS_TOKEN).catch(() => null),
    SecureStore.getItemAsync(KEY_REFRESH_TOKEN).catch(() => null),
    SecureStore.getItemAsync(KEY_USER_PHONE).catch(() => null),
  ]);
  return { accessToken, refreshToken, mobile };
}

export async function storeTokens(accessToken: string, refreshToken: string, mobile: string) {
  await Promise.all([
    SecureStore.setItemAsync(KEY_ACCESS_TOKEN, accessToken).catch(() => {}),
    SecureStore.setItemAsync(KEY_REFRESH_TOKEN, refreshToken).catch(() => {}),
    SecureStore.setItemAsync(KEY_USER_PHONE, mobile).catch(() => {}),
  ]);
}

export async function clearStoredTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(KEY_ACCESS_TOKEN).catch(() => {}),
    SecureStore.deleteItemAsync(KEY_REFRESH_TOKEN).catch(() => {}),
    SecureStore.deleteItemAsync(KEY_USER_PHONE).catch(() => {}),
  ]);
}

export class MobileApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function mobileFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, ...init } = options;
  const isFormData = init.body instanceof FormData;
  const url = `${cachedBaseUrl}${path}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as { status?: string; message?: string } & T;
  if (!res.ok || data.status === 'error') {
    throw new MobileApiError(data.message || `Request failed (${res.status})`, res.status);
  }
  return data;
}
