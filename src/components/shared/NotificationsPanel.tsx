import React, { useEffect, useState, useCallback } from 'react';
import { Bell, X, Check, XCircle, User, Phone, Smartphone, Loader2, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../../firebase';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, arrayUnion, serverTimestamp, getDoc, addDoc, deleteDoc, writeBatch, limit } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { handleFirestoreError, OperationType } from '../../utils/firestoreErrorHandler';
import { sendPushNotification } from '../../services/notificationService';
import { getParticipantPhone } from '../../services/api';
import { format } from 'date-fns';

interface Notification {
  id: string;
  userId: string;
  type: 'ride_join_request' | 'ride_accepted' | 'ride_rejected' | 'system';
  title: string;
  message: string;
  data?: any;
  read: boolean;
  createdAt: any;
}

export const NotificationsPanel: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { user, profile } = useAuth();
  const { initiateCall } = useCall();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  // Track which notification's phone-call button is loading
  const [phoneLoadingId, setPhoneLoadingId] = useState<string | null>(null);

  /**
   * Securely fetch a co-participant's phone number from the server, then
   * immediately open the native dialer. The number is never stored anywhere
   * client-side — it lives in memory only for the duration of the call.
   */
  const callPhoneSecurely = useCallback(async (
    notifId: string,
    rideId: string,
    targetUserId: string,
    targetName: string
  ) => {
    if (phoneLoadingId) return; // prevent double-tap
    setPhoneLoadingId(notifId);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('Not authenticated');
      const token = await currentUser.getIdToken();
      const phone = await getParticipantPhone(rideId, targetUserId, token);
      if (!phone) {
        alert(`${targetName} has not registered a phone number yet.`);
        return;
      }
      // Open native dialer — number is in-memory only
      window.location.href = `tel:${phone}`;
    } catch (err: any) {
      console.error('[PhoneCall]', err.message);
      alert(`Could not get ${targetName}'s number: ${err.message}`);
    } finally {
      setPhoneLoadingId(null);
    }
  }, [phoneLoadingId]);

  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000); // Check every minute
    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Notification[];
      setNotifications(notifs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'notifications');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleAccept = async (notif: Notification) => {
    if (!notif.data?.rideId || !notif.data?.requesterId) return;

    try {
      const rideRef = doc(db, 'rides', notif.data.rideId);
      const rideSnap = await getDoc(rideRef);
      
      if (!rideSnap.exists()) {
        alert('Ride no longer exists');
        return;
      }

      const rideData = rideSnap.data();
      // Guard: treat missing/NaN seats as 0 to avoid accepting into a full ride
      const currentSeats = typeof rideData.availableSeats === 'number' ? rideData.availableSeats : 0;
      if (currentSeats <= 0) {
        alert('No seats available');
        return;
      }

      // 1. Fetch requester display name (no phone needed — calls use UIDs)
      const requesterDoc = await getDoc(doc(db, 'users', notif.data.requesterId));
      const requesterData = requesterDoc.data();
      const requesterName = requesterData?.displayName || notif.data.requesterName || 'Rider';

      // 2. Update ride: add co-rider and decrement seat count
      await updateDoc(rideRef, {
        joinedRiders: arrayUnion(notif.data.requesterId),
        availableSeats: currentSeats - 1
      });

      // 3. Mark original join-request notification as accepted
      await updateDoc(doc(db, 'notifications', notif.id), {
        'data.status': 'accepted',
        'data.requesterName': requesterName,
        read: true
      });

      // 4. Create in-app acceptance notification for the requester (UID-only, no phone)
      await addDoc(collection(db, 'notifications'), {
        userId: notif.data.requesterId,
        type: 'ride_accepted',
        title: 'Ride Request Accepted',
        message: `${user?.displayName || 'The sharer'} has accepted your request to join the ride. Tap the call button to coordinate.`,
        data: {
          rideId: notif.data.rideId,
          sharerId: user?.uid,
          sharerName: user?.displayName || profile?.displayName || 'Sharer',
        },
        read: false,
        createdAt: serverTimestamp()
      });

      // All core Firestore writes done — show success immediately
      alert('Request accepted!');

      // 5. Push notification to requester (non-fatal — FCM token may be missing)
      sendPushNotification(
        notif.data.requesterId,
        'Ride Request Accepted',
        'Your request to join a shared ride has been accepted!',
        { rideId: notif.data.rideId, type: 'ride_accepted' }
      ).catch(() => {});

      // 6. Notify & push to each existing joined rider about the new participant
      const existingJoinedRiders = (rideData.joinedRiders || []) as string[];
      
      for (const existingRiderUid of existingJoinedRiders) {
        if (existingRiderUid === notif.data.requesterId) continue;
        if (existingRiderUid === user?.uid) continue;
        
        // In-app notification (must succeed)
        addDoc(collection(db, 'notifications'), {
          userId: existingRiderUid,
          type: 'ride_accepted',
          title: 'New Rider Joined',
          message: `${requesterName} has joined your shared ride. Tap the call button to coordinate.`,
          data: {
            rideId: notif.data.rideId,
            sharerId: notif.data.requesterId,
            sharerName: requesterName,
          },
          read: false,
          createdAt: serverTimestamp()
        }).catch(() => {});

        // Push notification (non-fatal)
        sendPushNotification(
          existingRiderUid,
          'New Rider Joined',
          `${requesterName} has joined your shared ride.`,
          { rideId: notif.data.rideId, type: 'ride_accepted' }
        ).catch(() => {});
      }

      // 7. Notify the new joiner about each existing joined rider
      for (const existingRiderUid of existingJoinedRiders) {
        if (existingRiderUid === notif.data.requesterId) continue;
        if (existingRiderUid === user?.uid) continue;

        getDoc(doc(db, 'users', existingRiderUid))
          .then(existingRiderDoc => {
            const existingRiderData = existingRiderDoc.data();
            if (!existingRiderData) return;
            const existingRiderName = existingRiderData.displayName || 'Rider';
            return addDoc(collection(db, 'notifications'), {
              userId: notif.data.requesterId,
              type: 'ride_accepted',
              title: 'Co-Rider Info',
              message: `${existingRiderName} is also sharing this ride. Tap call to coordinate.`,
              data: {
                rideId: notif.data.rideId,
                sharerId: existingRiderUid,
                sharerName: existingRiderName,
              },
              read: false,
              createdAt: serverTimestamp()
            });
          })
          .catch(() => {}); // Non-fatal: co-rider info is a nice-to-have
      }

    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'rides');
    }
  };

  const handleReject = async (notif: Notification) => {
    try {
      // 1. Update notification status
      await updateDoc(doc(db, 'notifications', notif.id), {
        'data.status': 'rejected',
        read: true
      });

      // 2. Notify requester
      await addDoc(collection(db, 'notifications'), {
        userId: notif.data.requesterId,
        type: 'ride_rejected',
        title: 'Ride Request Rejected',
        message: `Your request to join the ride has been rejected.`,
        data: {
          rideId: notif.data.rideId
        },
        read: false,
        createdAt: serverTimestamp()
      });

      await sendPushNotification(
        notif.data.requesterId,
        'Ride Request Rejected',
        'Your request to join a shared ride was rejected.',
        { rideId: notif.data.rideId, type: 'ride_rejected' }
      );

      alert('Request rejected');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'notifications');
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const activeNotifications = notifications.filter(n => {
    if ((n as any).status === 'archived') return false;
    if (n.data?.rideCompletedAt) {
      const completedTime = new Date(n.data.rideCompletedAt).getTime();
      if (currentTime - completedTime > 10 * 60 * 1000) {
        return false;
      }
    }
    return true;
  });

  const handleClear = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (error) {
      console.error('Error clearing notification:', error);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to clear all notifications?')) return;
    try {
      const batch = writeBatch(db);
      activeNotifications.forEach(notif => {
        batch.delete(doc(db, 'notifications', notif.id));
      });
      await batch.commit();
    } catch (error) {
      console.error('Error clearing all notifications:', error);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
          />
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-zinc-950 border-l border-white/10 z-[101] shadow-2xl flex flex-col"
          >
            <div className="p-6 pt-[calc(var(--sat,0px)+1.5rem)] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-500/10 rounded-full flex items-center justify-center text-emerald-500">
                  <Bell size={20} />
                </div>
                <h2 className="text-xl font-black text-white uppercase tracking-widest">Notifications</h2>
              </div>
              <div className="flex items-center gap-2">
                {activeNotifications.length > 0 && (
                  <button 
                    onClick={handleClearAll}
                    className="p-2 text-zinc-500 hover:text-red-500 transition-colors flex items-center gap-1 text-xs font-bold uppercase"
                  >
                    <Trash2 size={16} />
                    <span>Clear All</span>
                  </button>
                )}
                <button 
                  onClick={onClose}
                  className="p-2 text-zinc-500 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 pb-32 space-y-4">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-4">
                  <div className="w-10 h-10 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
                  <p className="text-zinc-500 font-bold text-xs uppercase tracking-widest">Loading...</p>
                </div>
              ) : activeNotifications.length === 0 ? (
                <div className="text-center py-20 space-y-4">
                  <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/5">
                    <Bell size={32} className="text-zinc-800" />
                  </div>
                  <p className="text-zinc-500 font-bold text-sm uppercase tracking-widest">No notifications yet</p>
                </div>
              ) : (
                activeNotifications.map((notif) => (
                  <motion.div 
                    key={notif.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-4 rounded-2xl border ${notif.read ? 'bg-zinc-900/30 border-white/5' : 'bg-zinc-900 border-emerald-500/20'} transition-colors`}
                    onClick={() => !notif.read && markAsRead(notif.id)}
                  >
                    <div className="flex gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        notif.type === 'ride_join_request' ? 'bg-blue-500/10 text-blue-500' :
                        notif.type === 'ride_accepted' ? 'bg-emerald-500/10 text-emerald-500' :
                        notif.type === 'ride_rejected' ? 'bg-red-500/10 text-red-500' :
                        'bg-zinc-500/10 text-zinc-500'
                      }`}>
                        {notif.type === 'ride_join_request' ? <User size={18} /> : <Bell size={18} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="text-sm font-black text-white truncate">{notif.title}</h4>
                          <div className="flex items-center gap-2 ml-2 shrink-0">
                            <span className="text-[8px] text-zinc-500 font-bold uppercase whitespace-nowrap">
                              {notif.createdAt ? format(notif.createdAt.toDate(), 'HH:mm') : 'Just now'}
                            </span>
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleClear(notif.id); }}
                              className="text-zinc-500 hover:text-red-500 transition-colors p-1"
                              title="Clear notification"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed mb-3">{notif.message}</p>

                        {notif.type === 'ride_join_request' && notif.data?.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleAccept(notif); }}
                              className="flex-1 py-2 bg-emerald-500 text-black text-[10px] font-black rounded-lg hover:bg-emerald-400 transition-colors flex items-center justify-center gap-1"
                            >
                              <Check size={12} />
                              ACCEPT
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleReject(notif); }}
                              className="flex-1 py-2 bg-zinc-800 text-white text-[10px] font-black rounded-lg hover:bg-zinc-700 transition-colors flex items-center justify-center gap-1"
                            >
                              <X size={12} />
                              REJECT
                            </button>
                          </div>
                        )}

                        {notif.data?.status === 'accepted' && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1 text-emerald-500 text-[10px] font-black uppercase tracking-widest">
                              <Check size={12} />
                              Accepted
                            </div>
                            {/* Dual call row for announcer → requester */}
                            {notif.type === 'ride_join_request' && notif.data?.requesterId && notif.data?.rideId && (
                              <div className="flex gap-2">
                                {/* In-app WebRTC */}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    initiateCall(notif.data.rideId, notif.data.requesterId, notif.data.requesterName || 'Rider');
                                  }}
                                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-emerald-500/10 text-emerald-500 text-[10px] font-black rounded-lg hover:bg-emerald-500/20 transition-colors border border-emerald-500/20"
                                  title="In-app voice call (no phone number shared)"
                                >
                                  <Phone size={11} />
                                  In-App
                                </button>
                                {/* Native phone dialer (secure server lookup) */}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    callPhoneSecurely(notif.id, notif.data.rideId, notif.data.requesterId, notif.data.requesterName || 'Rider');
                                  }}
                                  disabled={phoneLoadingId === notif.id}
                                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-blue-500/10 text-blue-400 text-[10px] font-black rounded-lg hover:bg-blue-500/20 transition-colors border border-blue-500/20 disabled:opacity-50"
                                  title="Call via native phone dialer"
                                >
                                  {phoneLoadingId === notif.id
                                    ? <Loader2 size={11} className="animate-spin" />
                                    : <Smartphone size={11} />}
                                  Phone
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Dual call row on acceptance notification — requester → sharer / co-rider */}
                        {notif.type === 'ride_accepted' && notif.data?.sharerId && notif.data?.rideId && (
                          <div className="flex gap-2 mt-2">
                            {/* In-app WebRTC */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                initiateCall(notif.data.rideId, notif.data.sharerId, notif.data.sharerName || 'Sharer');
                              }}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-emerald-500/10 text-emerald-500 text-[10px] font-black rounded-lg hover:bg-emerald-500/20 transition-colors border border-emerald-500/20"
                              title="In-app voice call (no phone number shared)"
                            >
                              <Phone size={11} />
                              In-App
                            </button>
                            {/* Native phone dialer (secure server lookup) */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                callPhoneSecurely(notif.id, notif.data.rideId, notif.data.sharerId, notif.data.sharerName || 'Sharer');
                              }}
                              disabled={phoneLoadingId === notif.id}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-blue-500/10 text-blue-400 text-[10px] font-black rounded-lg hover:bg-blue-500/20 transition-colors border border-blue-500/20 disabled:opacity-50"
                              title="Call via native phone dialer"
                            >
                              {phoneLoadingId === notif.id
                                ? <Loader2 size={11} className="animate-spin" />
                                : <Smartphone size={11} />}
                              Phone
                            </button>
                          </div>
                        )}

                        {notif.data?.status === 'rejected' && (
                          <div className="flex items-center gap-1 text-red-500 text-[10px] font-black uppercase tracking-widest">
                            <XCircle size={12} />
                            Rejected
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
