import React, { useState, useEffect } from 'react';
import {
  Bell,
  Save,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  Car,
  Shield,
  Phone,
  Users,
  Clock,
  AlertTriangle,
  Megaphone,
  Loader2
} from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../../firebase';
import { useAuth } from '../../../contexts/AuthContext';
import { logSecurityEvent } from '../../../services/auditService';

// ─── Default alert messages (used when no Firestore overrides exist) ────────
const DEFAULT_ALERTS: AlertConfig = {
  // Push Notifications – Rider Side
  rider_rideAccepted_title: 'Ride Accepted!',
  rider_rideAccepted_body: '{driverName} has accepted your ride request and is on the way.',
  rider_driverArrived_title: 'Driver Arrived!',
  rider_driverArrived_body: 'Your driver has arrived at the pickup location.',
  rider_rideStarted_title: 'Ride Started',
  rider_rideStarted_body: 'Your ride has successfully started. Have a safe trip!',
  rider_tripCompleted_title: 'Trip Completed!',
  rider_tripCompleted_body: 'You have reached your destination. Thank you for riding with CampusMobility.',
  rider_rideCancelled_title: 'Ride Cancelled',
  rider_rideCancelled_body: 'Your ride has been cancelled.',
  // Push Notifications – Driver Side
  driver_newRideRequest_title: 'New Ride Request',
  driver_newRideRequest_body: 'New ride request from {riderName}.',
  driver_riderCancelled_title: 'Ride Cancelled',
  driver_riderCancelled_body: 'The rider has cancelled the trip.',
  driver_scheduledReminder_title: 'Upcoming Scheduled Ride',
  driver_scheduledReminder_body: 'Your scheduled ride starts in 20 minutes.',
  // Push Notifications – Shared Rides
  shared_joinRequest_title: 'Ride Join Request',
  shared_joinRequest_body: '{requesterName} wants to join your shared ride.',
  shared_joinAccepted_title: 'Ride Request Accepted',
  shared_joinAccepted_body: '{sharerName} has accepted your request to join the ride.',
  shared_joinRejected_title: 'Ride Request Rejected',
  shared_joinRejected_body: 'Your request to join a shared ride was rejected.',
  shared_newRiderJoined_title: 'New Rider Joined',
  shared_newRiderJoined_body: '{riderName} has joined your shared ride.',
  // System / SOS Alerts
  sos_alertTitle: 'EMERGENCY SOS TRIGGERED',
  sos_adminPush_title: 'EMERGENCY SOS',
  sos_adminPush_body: 'SOS Triggered by {riderName} ({riderPhone})!',
  // Account Alerts
  account_suspended_msg: 'Your account is currently suspended. Please contact support.',
  account_verificationPending: 'Your driver account is currently under review. Our administration team is verifying your documents to ensure platform safety.',
  // Scheduled Ride Alerts
  scheduled_rideConfirmed_title: 'Ride Scheduled Successfully',
  scheduled_rideConfirmed_body: 'Your ride has been successfully scheduled.',
  scheduled_newRequest_title: 'New Scheduled Ride Request',
  scheduled_newRequest_body: 'New scheduled request from {riderName} for {scheduleTime}.',
  scheduled_accepted_title: 'Scheduled Ride Accepted',
  scheduled_accepted_body: '{driverName} has accepted your scheduled ride.',
};

interface AlertConfig {
  [key: string]: string;
}

// Grouping metadata for the UI
const ALERT_GROUPS = [
  {
    id: 'rider_push',
    label: 'Rider Push Notifications',
    icon: Car,
    color: 'blue',
    keys: [
      'rider_rideAccepted_title', 'rider_rideAccepted_body',
      'rider_driverArrived_title', 'rider_driverArrived_body',
      'rider_rideStarted_title', 'rider_rideStarted_body',
      'rider_tripCompleted_title', 'rider_tripCompleted_body',
      'rider_rideCancelled_title', 'rider_rideCancelled_body',
    ],
  },
  {
    id: 'driver_push',
    label: 'Driver Push Notifications',
    icon: Users,
    color: 'emerald',
    keys: [
      'driver_newRideRequest_title', 'driver_newRideRequest_body',
      'driver_riderCancelled_title', 'driver_riderCancelled_body',
      'driver_scheduledReminder_title', 'driver_scheduledReminder_body',
    ],
  },
  {
    id: 'shared',
    label: 'Shared Ride Alerts',
    icon: Users,
    color: 'purple',
    keys: [
      'shared_joinRequest_title', 'shared_joinRequest_body',
      'shared_joinAccepted_title', 'shared_joinAccepted_body',
      'shared_joinRejected_title', 'shared_joinRejected_body',
      'shared_newRiderJoined_title', 'shared_newRiderJoined_body',
    ],
  },
  {
    id: 'sos',
    label: 'SOS / Emergency Alerts',
    icon: Shield,
    color: 'red',
    keys: [
      'sos_alertTitle',
      'sos_adminPush_title', 'sos_adminPush_body',
    ],
  },
  {
    id: 'account',
    label: 'Account Alerts',
    icon: AlertTriangle,
    color: 'yellow',
    keys: [
      'account_suspended_msg',
      'account_verificationPending',
    ],
  },
  {
    id: 'scheduled',
    label: 'Scheduled Ride Alerts',
    icon: Clock,
    color: 'cyan',
    keys: [
      'scheduled_rideConfirmed_title', 'scheduled_rideConfirmed_body',
      'scheduled_newRequest_title', 'scheduled_newRequest_body',
      'scheduled_accepted_title', 'scheduled_accepted_body',
    ],
  },
];

// Human-readable label for a key
function keyToLabel(key: string): string {
  const parts = key.split('_');
  // Remove group prefix (first part) and type suffix
  const meaningful = parts.slice(1);
  return meaningful
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2');
}

const colorMap: Record<string, { bg: string; text: string; border: string; ring: string }> = {
  blue:    { bg: 'bg-blue-500/10',    text: 'text-blue-500',    border: 'border-blue-500/20',    ring: 'ring-blue-500' },
  emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', border: 'border-emerald-500/20', ring: 'ring-emerald-500' },
  purple:  { bg: 'bg-purple-500/10',  text: 'text-purple-500',  border: 'border-purple-500/20',  ring: 'ring-purple-500' },
  red:     { bg: 'bg-red-500/10',     text: 'text-red-500',     border: 'border-red-500/20',     ring: 'ring-red-500' },
  yellow:  { bg: 'bg-yellow-500/10',  text: 'text-yellow-500',  border: 'border-yellow-500/20',  ring: 'ring-yellow-500' },
  cyan:    { bg: 'bg-cyan-500/10',    text: 'text-cyan-500',    border: 'border-cyan-500/20',    ring: 'ring-cyan-500' },
};

const AlertManager: React.FC = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<AlertConfig>({ ...DEFAULT_ALERTS });
  const [savedAlerts, setSavedAlerts] = useState<AlertConfig>({ ...DEFAULT_ALERTS });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['rider_push']));

  // Real-time sync with Firestore
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'system', 'alerts'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as AlertConfig;
        // Merge with defaults so any new keys are always present
        const merged = { ...DEFAULT_ALERTS, ...data };
        setAlerts(merged);
        setSavedAlerts(merged);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const hasChanges = JSON.stringify(alerts) !== JSON.stringify(savedAlerts);

  const handleSave = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'system', 'alerts'), {
        ...alerts,
        lastUpdated: new Date().toISOString(),
      }, { merge: true });

      if (user) {
        await logSecurityEvent({
          action: 'Update Alert Messages',
          userEmail: user.email || 'Unknown',
          userId: user.uid,
          details: 'Updated on-screen alert messages configuration',
        });
      }
      setSavedAlerts({ ...alerts });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Failed to save alert config:', err);
      alert('Failed to save: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset all alerts to factory defaults? This will discard unsaved changes.')) {
      setAlerts({ ...DEFAULT_ALERTS });
    }
  };

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
        <span className="ml-3 text-zinc-500 text-sm">Loading alert configuration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Alert Manager</h2>
          <p className="text-zinc-500 text-sm">
            Customize all on-screen alerts, push notifications, and system messages.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-bold text-zinc-300 hover:bg-zinc-700 hover:text-white transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-all ${
              saved
                ? 'bg-emerald-600 text-white'
                : hasChanges
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-600/20'
                  : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
            }`}
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : saved ? (
              <CheckCircle className="w-3.5 h-3.5" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {saved ? 'Saved!' : saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Variable reference */}
      <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
        <div className="flex items-center gap-2 mb-2">
          <Megaphone className="w-4 h-4 text-blue-500" />
          <span className="text-xs font-bold text-white uppercase tracking-widest">Dynamic Variables</span>
        </div>
        <p className="text-[11px] text-zinc-500 leading-relaxed">
          Use these placeholders in your messages and they will be replaced automatically:&nbsp;
          <code className="text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{'{driverName}'}</code>&nbsp;
          <code className="text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{'{riderName}'}</code>&nbsp;
          <code className="text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{'{riderPhone}'}</code>&nbsp;
          <code className="text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{'{scheduleTime}'}</code>&nbsp;
          <code className="text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{'{sharerName}'}</code>&nbsp;
          <code className="text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{'{requesterName}'}</code>
        </p>
      </div>

      {/* Alert Groups */}
      <div className="space-y-4">
        {ALERT_GROUPS.map(group => {
          const c = colorMap[group.color] || colorMap.blue;
          const isExpanded = expandedGroups.has(group.id);
          const GroupIcon = group.icon;
          const changedKeysCount = group.keys.filter(k => alerts[k] !== savedAlerts[k]).length;

          return (
            <div
              key={group.id}
              className={`rounded-2xl border transition-all ${
                isExpanded ? `bg-zinc-900 ${c.border}` : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              {/* Group header */}
              <button
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between p-5"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${c.bg} ${c.text}`}>
                    <GroupIcon className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-bold text-white text-sm">{group.label}</h3>
                    <p className="text-[10px] text-zinc-600 uppercase tracking-widest">
                      {group.keys.length} alert{group.keys.length > 1 ? 's' : ''}
                      {changedKeysCount > 0 && (
                        <span className="ml-2 text-yellow-500">• {changedKeysCount} unsaved</span>
                      )}
                    </p>
                  </div>
                </div>
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-zinc-500" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-500" />
                )}
              </button>

              {/* Group body */}
              {isExpanded && (
                <div className="px-5 pb-5 space-y-4 border-t border-zinc-800/50 pt-4">
                  {group.keys.map(key => {
                    const isTitle = key.endsWith('_title');
                    const isModified = alerts[key] !== savedAlerts[key];

                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                            {keyToLabel(key)}
                          </label>
                          {isModified && (
                            <span className="text-[8px] font-black text-yellow-500 uppercase tracking-widest px-2 py-0.5 bg-yellow-500/10 rounded-full">
                              Modified
                            </span>
                          )}
                        </div>
                        {isTitle || key.endsWith('_msg') || key === 'sos_alertTitle' ? (
                          <input
                            type="text"
                            value={alerts[key] || ''}
                            onChange={(e) => setAlerts(prev => ({ ...prev, [key]: e.target.value }))}
                            className={`w-full bg-zinc-950 border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 transition-all ${
                              isModified
                                ? 'border-yellow-500/30 focus:ring-yellow-500'
                                : 'border-zinc-800 focus:ring-blue-500'
                            }`}
                          />
                        ) : (
                          <textarea
                            value={alerts[key] || ''}
                            onChange={(e) => setAlerts(prev => ({ ...prev, [key]: e.target.value }))}
                            rows={2}
                            className={`w-full bg-zinc-950 border rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 transition-all resize-none ${
                              isModified
                                ? 'border-yellow-500/30 focus:ring-yellow-500'
                                : 'border-zinc-800 focus:ring-blue-500'
                            }`}
                          />
                        )}
                        {/* Show default as hint */}
                        {isModified && (
                          <p className="text-[9px] text-zinc-600">
                            Default: <span className="text-zinc-500">{DEFAULT_ALERTS[key]}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sticky save bar when changes exist */}
      {hasChanges && (
        <div className="sticky bottom-4 z-30 p-4 bg-zinc-900/95 backdrop-blur-xl border border-yellow-500/20 rounded-2xl flex items-center justify-between shadow-2xl shadow-black/50">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
            <span className="text-sm font-bold text-white">You have unsaved changes</span>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setAlerts({ ...savedAlerts })}
              className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold hover:bg-zinc-700 transition-colors"
            >
              Discard
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlertManager;
