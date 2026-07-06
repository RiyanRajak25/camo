import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';
import { logSecurityEvent } from '../services/auditService';

// Helper function for secure random OTP generation
const generateSecureOTP = () => {
  const array = new Uint32Array(1);
  window.crypto.getRandomValues(array);
  return (1000 + (array[0] % 9000)).toString();
};

export interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAuthReady: boolean;
  needsPhoneNumber: boolean;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAuthReady: false,
  needsPhoneNumber: false,
  logout: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [needsPhoneNumber, setNeedsPhoneNumber] = useState(false);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setUser(firebaseUser);
      setIsAuthReady(true);

      if (firebaseUser) {
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        unsubProfile = onSnapshot(
          userDocRef,
          { includeMetadataChanges: true }, // Detect Android cache-first behaviour
          (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data() as UserProfile;

              // Always update the profile display from cache for a responsive UI
              setProfile(prev => {
                if (JSON.stringify(prev) === JSON.stringify(data)) return prev;
                return data;
              });

              // On Android, Firestore fires immediately with cached data.
              // Defer phone-prompt and write decisions until server data arrives.
              if ((docSnap as any).metadata.fromCache) {
                setLoading(false);
                return;
              }

              // ── Server-confirmed data below ──

              // Generate rideOTP if missing or not 4 digits
              if (!data.rideOTP || data.rideOTP.length !== 4) {
                const newOTP = generateSecureOTP();
                updateDoc(userDocRef, { rideOTP: newOTP }).catch(err => {
                  console.error('Failed to generate rideOTP:', err);
                });
                data.rideOTP = newOTP; // Optimistic update
              }

              // Client-side role upgrades have been removed to prevent authorization bypass.
              // Role upgrades must be handled securely by the backend verification API.
              localStorage.removeItem('desiredRole'); // Clean up any lingering bypass attempts

              // If Google account has a phone number, auto-save it so we never prompt
              if (!data.phoneNumber && firebaseUser.phoneNumber) {
                updateDoc(userDocRef, { phoneNumber: firebaseUser.phoneNumber }).catch(() => {});
              }

              // Check if user has explicitly dismissed the phone prompt before
              const dismissedKey = `phone_prompt_dismissed_${firebaseUser.uid}`;
              const dismissed = localStorage.getItem(dismissedKey) === '1';

              // Only prompt if phone number is genuinely missing AND not dismissed AND not an admin
              const effectivePhone = data.phoneNumber || firebaseUser.phoneNumber;
              setNeedsPhoneNumber(!effectivePhone && !dismissed && data.role !== 'admin');

            } else {
              // On Android cache-first: an empty cache looks like "no document".
              // Only create new profile once we have confirmed server data.
              if ((docSnap as any).metadata.fromCache) {
                // Do NOT setLoading(false) here to avoid premature redirects on cache miss
                return;
              }

              // Brand-new user
              // Role is strictly set to 'rider' by default to prevent client-side authorization bypass.
              // Driver role must be granted via backend API or admin console.
              localStorage.removeItem('desiredRole');

              // Admin role on first sign-up is intentionally NOT bootstrapped
              // client-side. Use the Admin Console to grant admin privileges.
              const newProfile: UserProfile = {
                uid: firebaseUser.uid,
                displayName: firebaseUser.displayName,
                email: firebaseUser.email,
                photoURL: firebaseUser.photoURL,
                role: 'rider',
                createdAt: new Date().toISOString(),
                walletBalance: 0,
                isActive: true,
                rideOTP: generateSecureOTP(),
              };
              setDoc(userDocRef, newProfile).catch(err => {
                handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
              });
              setProfile(newProfile);
              setNeedsPhoneNumber(true); // New users definitely need a phone number
            }
            
            // Secure backend role upgrade using verified session code
            if (sessionStorage.getItem('driverCode')) {
              const code = sessionStorage.getItem('driverCode');
              sessionStorage.removeItem('driverCode');
              const currentRole = docSnap.exists() ? (docSnap.data() as UserProfile).role : 'rider';
              
              if (currentRole !== 'driver') {
                import('../services/api').then(async ({ getApiUrl, nativeFetch }) => {
                  try {
                    const token = await firebaseUser.getIdToken();
                    await nativeFetch(getApiUrl('/api/upgrade-to-driver'), {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                      body: JSON.stringify({ code })
                    });
                  } catch (e) {
                    console.error('Failed to upgrade to driver role:', e);
                  }
                });
              }
            }

            setLoading(false);
          }, (error) => {
            if (auth.currentUser) {
              handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
            }
            setLoading(false);
          }
        );

      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const logout = async () => {
    if (auth.currentUser) {
      await logSecurityEvent({
        action: 'User Logout',
        userEmail: auth.currentUser.email || 'Unknown',
        userId: auth.currentUser.uid,
        details: 'User initiated logout'
      });
    }
    await auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAuthReady, needsPhoneNumber, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
