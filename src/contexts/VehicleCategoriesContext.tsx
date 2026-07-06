/**
 * VehicleCategoriesContext.tsx — Shared Vehicle Categories Provider
 *
 * Single `onSnapshot` listener for the `vehicle_categories` collection,
 * shared across the entire app. Replaces 5 duplicate listeners that were
 * previously opened independently by:
 *   - RiderHome.tsx
 *   - DriverDashboard.tsx
 *   - DriverOnboarding.tsx
 *   - SecureManagementConsole.tsx
 *   - PricingManager.tsx
 *
 * This reduces Firestore reads by ~80% for this collection.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export interface VehicleCategory {
  id: string;
  name: string;
  baseFare?: number;
  perKmRate?: number;
  icon?: string;
  isActive?: boolean;
  [key: string]: any; // Allow additional fields
}

interface VehicleCategoriesContextType {
  categories: VehicleCategory[];
  loading: boolean;
}

const VehicleCategoriesContext = createContext<VehicleCategoriesContextType>({
  categories: [],
  loading: true,
});

export const useVehicleCategories = () => useContext(VehicleCategoriesContext);

export const VehicleCategoriesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<VehicleCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'vehicle_categories'),
      (snap) => {
        setCategories(snap.docs.map(doc => ({ ...doc.data(), id: doc.id } as VehicleCategory)));
        setLoading(false);
      },
      (error) => {
        console.error('[VehicleCategories] Listener error:', error);
        setLoading(false);
      }
    );
    return unsub;
  }, []);

  return (
    <VehicleCategoriesContext.Provider value={{ categories, loading }}>
      {children}
    </VehicleCategoriesContext.Provider>
  );
};
