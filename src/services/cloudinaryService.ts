import axios from 'axios';
import { auth } from '../firebase';
import { getApiUrl, isNative, nativeFetch } from './api';

let cachedCloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
let cachedUploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

/**
 * Converts a File to a base64 Data URL string.
 */
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    // FileReader.onerror receives a ProgressEvent (a DOM Event), NOT an Error.
    // Rejecting with the raw event causes downstream catch blocks to display
    // "{isTrusted: true}" instead of a useful message.
    reader.onerror = () => reject(new Error(
      reader.error?.message ?? 'Failed to read file. The file may be corrupt or unreadable.'
    ));
  });

/**
 * Upload via the backend proxy (/api/upload/cloudinary).
 * Uses nativeFetch (CapacitorHttp) so it bypasses WebView CORS on Android.
 * Requires an authenticated Firebase user.
 */
const uploadViaProxy = async (base64File: string): Promise<string> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('User is not authenticated.');

  const idToken = await currentUser.getIdToken();
  const proxyUrl = getApiUrl('/api/upload/cloudinary');

  const response = await nativeFetch(proxyUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`,
    },
    body: JSON.stringify({ file: base64File }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Proxy upload failed (${response.status}): ${errorBody}`);
  }

  const data = await response.json() as any;
  if (!data.secure_url) throw new Error('Proxy returned no secure_url.');
  return data.secure_url;
};

/**
 * Upload directly to Cloudinary (web only).
 */
const uploadDirect = async (
  fileContent: string | File,
  cloudName: string,
  uploadPreset: string
): Promise<string> => {
  const formData = new FormData();
  formData.append('file', fileContent);
  formData.append('upload_preset', uploadPreset);

  const response = await axios.post(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    formData
  );
  return response.data.secure_url;
};

export const uploadToCloudinary = async (file: File | string): Promise<string> => {
  // ── Android: always use the authenticated backend proxy ──────────────────
  // axios / XHR inside the Capacitor WebView cannot reliably POST large
  // base64 payloads to api.cloudinary.com (CORS + network security config).
  // nativeFetch uses CapacitorHttp which bypasses the WebView entirely.
  if (isNative) {
    try {
      const base64 = file instanceof File ? await fileToBase64(file) : file;
      console.log('[Cloudinary] Android: uploading via backend proxy...');
      const url = await uploadViaProxy(base64);
      console.log('[Cloudinary] Android proxy upload success:', url);
      return url;
    } catch (error) {
      console.error('[Cloudinary] Android proxy upload failed:', error);
      throw error; // Propagate so the UI shows the real error message
    }
  }

  // ── Web: use Cloudinary config + direct upload ───────────────────────────
  if (!cachedCloudName || !cachedUploadPreset) {
    try {
      const response = await axios.get(getApiUrl('/api/config/cloudinary'));
      if (response.data?.cloudName && response.data?.uploadPreset) {
        cachedCloudName = response.data.cloudName;
        cachedUploadPreset = response.data.uploadPreset;
      }
    } catch (error) {
      console.warn('[Cloudinary] Could not fetch config from server:', error);
    }
  }

  if (
    !cachedCloudName ||
    !cachedUploadPreset ||
    cachedCloudName === 'undefined' ||
    cachedUploadPreset === 'undefined'
  ) {
    console.warn('[Cloudinary] Config missing — returning mock URL.');
    return 'https://via.placeholder.com/150?text=Mock+Image';
  }

  // Convert File → base64 for consistency
  const fileContent: string | File =
    file instanceof File ? await fileToBase64(file) : file;

  try {
    return await uploadDirect(fileContent, cachedCloudName, cachedUploadPreset);
  } catch (error) {
    console.error('[Cloudinary] Direct upload failed:', error);
    throw error; // Propagate so the UI shows the real error message
  }
};
