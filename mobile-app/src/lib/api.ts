const configuredBase = process.env.EXPO_PUBLIC_API_URL;

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  token?: string | null;
  body?: unknown;
}

/** A picked image, sent as a multipart file. */
export interface UploadFile {
  uri: string;
  name: string;
  type: string;
}

export function getApiBaseUrl(): string {
  return (configuredBase || '').replace(/\/+$/, '');
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new ApiError('Adresse de l’API non configurée. Renseignez EXPO_PUBLIC_API_URL puis relancez l’application.', 0, 'api_not_configured');
  }

  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = 'Bearer ' + options.token;

  let response: Response;
  try {
    response = await fetch(base + path, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError('Connexion impossible. Vérifiez l’adresse du serveur et votre réseau.', 0, 'network_error');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const validationMessage = payload.errors ? Object.values(payload.errors).flat()[0] : null;
    throw new ApiError(
      String(validationMessage || payload.message || 'Une erreur est survenue. Réessayez.'),
      response.status,
      payload.code,
      payload.data,
    );
  }

  return payload as T;
}

export function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const query = Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(String(value)))
    .join('&');
  return query ? '?' + query : '';
}

/** Multipart body: text fields plus optional picked images (React Native accepts {uri, name, type} parts). */
export function formBody(fields: Record<string, string | number | boolean | null | undefined>, files: Record<string, UploadFile | null | undefined> = {}): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined || value === '') continue;
    form.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  for (const [key, file] of Object.entries(files)) {
    if (file) form.append(key, file as unknown as Blob);
  }
  return form;
}
