import { Capacitor, registerPlugin } from '@capacitor/core';

// ─────────────────────────────────────────────────────────────────────────────
// Plugin definition — mirrors CallOverlayPlugin.java on Android.
// On web/iOS it degrades gracefully (no-ops).
// ─────────────────────────────────────────────────────────────────────────────

export interface CallOverlayPluginInterface {
  getPendingCallAction(): Promise<{
    callId?: string;
    action?: 'accepted' | 'rejected' | 'dismissed';
    callerName?: string;
  }>;
  dismissCallOverlay(): Promise<void>;
  addListener(
    event: 'callOverlayAction',
    handler: (data: { callId: string; action: 'accepted' | 'rejected' | 'dismissed'; callerName?: string }) => void
  ): Promise<{ remove: () => void }>;
  removeAllListeners(): Promise<void>;
}

// Register the native plugin — resolves to the Java class on Android,
// returns a no-op proxy on web / iOS.
const CallOverlayNative = registerPlugin<CallOverlayPluginInterface>('CallOverlay', {
  web: () => Promise.resolve({
    getPendingCallAction: () => Promise.resolve({}),
    dismissCallOverlay: () => Promise.resolve(),
    addListener: () => Promise.resolve({ remove: () => {} }),
    removeAllListeners: () => Promise.resolve(),
  } as any),
});

// ─────────────────────────────────────────────────────────────────────────────
// Public helpers
// ─────────────────────────────────────────────────────────────────────────────

const isAndroid = Capacitor.getPlatform() === 'android';

/**
 * Retrieve any pending call action that was stored by the native
 * IncomingCallService when the user tapped Accept/Reject on the
 * fullscreen call overlay while the app was killed.
 */
export const getPendingCallAction = async () => {
  if (!isAndroid) return {};
  try {
    return await CallOverlayNative.getPendingCallAction();
  } catch {
    return {};
  }
};

/**
 * Programmatically dismiss the native incoming call overlay.
 */
export const dismissCallOverlay = async (): Promise<void> => {
  if (!isAndroid) return;
  try {
    await CallOverlayNative.dismissCallOverlay();
  } catch {
    // Ignore — service may not be running
  }
};

export type CallOverlayActionHandler = (data: {
  callId: string;
  action: 'accepted' | 'rejected' | 'dismissed';
  callerName?: string;
}) => void;

/**
 * Listen for call overlay actions while the app is alive.
 * Returns a cleanup function.
 */
export const addCallOverlayActionListener = (
  handler: CallOverlayActionHandler
): (() => void) => {
  if (!isAndroid) return () => {};

  let listenerHandle: { remove: () => void } | null = null;
  let isRemoved = false;

  CallOverlayNative.addListener('callOverlayAction', handler).then((handle) => {
    if (isRemoved) {
      handle.remove();
    } else {
      listenerHandle = handle;
    }
  });

  return () => {
    isRemoved = true;
    if (listenerHandle) {
      listenerHandle.remove();
    }
  };
};
