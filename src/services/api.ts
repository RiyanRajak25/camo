import { Capacitor } from '@capacitor/core';

// The production backend URL. Used as a fallback when VITE_API_URL is not set,
// e.g. in native Android builds where window.location.origin is `capacitor://localhost`.
const PRODUCTION_BACKEND_URL = 'https://campus-efdm.onrender.com';

// For native apps, we need a full URL to the backend.
// In the web preview, we can use the current origin.
const getBaseUrl = () => {
  // Highest priority: explicit env var baked in at build time
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;

  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    // If we're on a real domain (not localhost or capacitor), use it as the base
    if (origin && !origin.includes('localhost') && !origin.includes('capacitor://')) {
      return origin;
    }
  }

  // On Android (Capacitor) the origin is `capacitor://localhost` which is useless
  // for backend API calls. Fall back to the production server so that routing,
  // autosuggest, SOS, and all other API calls work in the APK.
  console.log('[API] Falling back to backend URL:', PRODUCTION_BACKEND_URL);
  return PRODUCTION_BACKEND_URL;
};

const BACKEND_URL = getBaseUrl();
const isNative = Capacitor.isNativePlatform();

export { isNative };

export const getApiUrl = (path: string) => {
  const baseUrl = BACKEND_URL;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  if (isNative) {
    console.log(`[API] Native → ${baseUrl}${cleanPath}`);
  }

  return `${baseUrl}${cleanPath}`;
};

/**
 * Performs an HTTP request that bypasses WebView CORS restrictions on Android
 * by using the CapacitorHttp plugin explicitly (not globally).
 *
 * Falls back to normal fetch() on web.
 *
 * USE THIS for all custom backend API calls (map, SOS, etc.).
 * DO NOT use this for Firebase/Firestore calls — Firebase has its own native channel.
 */
export async function nativeFetch(url: string, options: RequestInit = {}): Promise<Response> {
  if (isNative) {
    // Dynamically import CapacitorHttp to avoid bundling issues on web
    const { CapacitorHttp } = await import('@capacitor/core');

    const method = (options.method || 'GET').toUpperCase();
    const headers = (options.headers as Record<string, string>) || {};
    let data: any = undefined;

    // Parse the body for CapacitorHttp
    if (options.body) {
      const contentType = headers['Content-Type'] || headers['content-type'] || '';
      if (contentType.includes('application/json')) {
        try {
          data = JSON.parse(options.body as string);
        } catch {
          data = options.body;
        }
      } else {
        data = options.body;
      }
    }

    const response = await CapacitorHttp.request({
      method,
      url,
      headers,
      data,
      responseType: 'json',
    });

    // Wrap in a Response-compatible object
    const body = typeof response.data === 'string'
      ? response.data
      : JSON.stringify(response.data);

    return new Response(body, {
      status: response.status,
      headers: response.headers as HeadersInit,
    });
  }

  // Web: plain fetch
  return fetch(url, options);
}

/**
 * Securely fetches a co-participant's phone number via the server-side
 * /api/get-participant-phone endpoint. The server verifies that both the
 * caller and the target are participants of the same ride before returning
 * the phone number. Nothing is stored in Firestore.
 *
 * Returns the phone string, or null if the user has no number registered.
 * Throws on network/auth errors.
 */
export async function getParticipantPhone(
  rideId: string,
  targetUserId: string,
  idToken: string
): Promise<string | null> {
  const url = getApiUrl('/api/get-participant-phone');
  const res = await nativeFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ rideId, targetUserId }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText })) as any;
    throw new Error(err.error || `Server returned ${res.status}`);
  }

  const data = await res.json() as any;
  return data.phone ?? null;
}
