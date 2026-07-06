/**
 * useSystemConfig.ts — System Configuration Hook (Optimized)
 *
 * BEFORE: Used onSnapshot (real-time listener) — consumed reads continuously.
 * AFTER:  Uses getDoc (one-time fetch) + localStorage cache with 5-min TTL.
 *
 * The config (maintenanceMode, baseFareMultiplier, etc.) changes extremely
 * rarely. A 5-minute cache eliminates thousands of unnecessary reads per day.
 *
 * CRITICAL FIX: Always resolves loading to false within 3 seconds, even if
 * Firebase is down. This prevents the app from being stuck on splash screen
 * when the driver's quota is exceeded or network is offline.
 */

import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface SystemConfig {
  maintenanceMode: boolean;
  baseFareMultiplier: number;
  adminEmails: string[];
  supportedLanguages: string[];
}

const CACHE_KEY = 'campus_system_config';
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const DEFAULT_CONFIG: SystemConfig = {
  maintenanceMode: false,
  baseFareMultiplier: 1.0,
  adminEmails: ['25bcscs017@student.rru.ac.in'],
  supportedLanguages: ['en', 'hi', 'gu']
};

function getCachedConfig(): { config: SystemConfig; isValid: boolean } {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const { data, timestamp } = JSON.parse(raw);
      const isValid = Date.now() - timestamp < CACHE_TTL;
      return { config: data as SystemConfig, isValid };
    }
  } catch {
    // Corrupted cache — ignore
  }
  return { config: DEFAULT_CONFIG, isValid: false };
}

function setCachedConfig(config: SystemConfig) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      data: config,
      timestamp: Date.now()
    }));
  } catch {
    // localStorage full or unavailable — ignore
  }
}

export function useSystemConfig() {
  const { config: cachedConfig, isValid: cacheIsValid } = getCachedConfig();
  const [config, setConfig] = useState<SystemConfig>(cachedConfig);
  // Never block initial render or splash screens: use cached/default config immediately,
  // and load new config from Firestore in the background to update the cache.
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If cache is still valid, no need to fetch
    if (cacheIsValid) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    // Safety timeout: ALWAYS resolve loading within 3 seconds
    // This fixes the "driver UI won't open" issue when Firebase is down
    const safetyTimer = setTimeout(() => {
      if (!cancelled) {
        console.warn('[SystemConfig] Safety timeout — using cached/default config');
        setLoading(false);
      }
    }, 3000);

    const fetchConfig = async () => {
      try {
        const snap = await getDoc(doc(db, 'system', 'config'));
        if (!cancelled) {
          if (snap.exists()) {
            const data = snap.data() as SystemConfig;
            setConfig(data);
            setCachedConfig(data);
          } else {
            // No config doc exists — use defaults and cache them
            setCachedConfig(DEFAULT_CONFIG);
          }
          setLoading(false);
        }
      } catch (error) {
        console.error('[SystemConfig] Fetch failed, using cached/default:', error);
        if (!cancelled) {
          // Use whatever we have (cached or default) — don't block the app
          setLoading(false);
        }
      }
    };

    fetchConfig();

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { config, loading };
}
