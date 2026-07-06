import React, { useState, useEffect } from 'react';
import { 
  Lock, 
  Shield, 
  Database, 
  AlertTriangle,
  Languages,
  Plus,
  X,
  ExternalLink,
  Clock,
  User as UserIcon
} from 'lucide-react';
import {
  doc,
  onSnapshot,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  where,
  getDocs,
  updateDoc
} from 'firebase/firestore';
import { db } from '../../../firebase';
import { useAuth } from '../../../contexts/AuthContext';
import { logSecurityEvent, AuditLogEntry } from '../../../services/auditService';

interface SystemSettings {
  maintenanceMode: boolean;
  adminEmails: string[];
  supportedLanguages: string[];
  lastUpdated?: any;
}

const SystemConfig: React.FC = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SystemSettings>({
    maintenanceMode: false,
    adminEmails: ['25bcscs017@student.rru.ac.in'],
    supportedLanguages: ['en', 'hi', 'gu']
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [allLogs, setAllLogs] = useState<AuditLogEntry[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [showFullLogs, setShowFullLogs] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);

  useEffect(() => {
    const unsubConfig = onSnapshot(doc(db, 'system', 'config'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as SystemSettings;
        setSettings(data);
      }
      setLoading(false);
    });

    const logsQuery = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(10));
    const unsubLogs = onSnapshot(logsQuery, (snap) => {
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLogEntry));
      setAuditLogs(logs);
    });

    return () => {
      unsubConfig();
      unsubLogs();
    };
  }, []);

  const handleUpdate = async (updates: Partial<SystemSettings>, actionDescription: string) => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'system', 'config'), {
        ...settings,
        ...updates,
        lastUpdated: new Date().toISOString()
      }, { merge: true });

      if (user) {
        await logSecurityEvent({
          action: actionDescription,
          userEmail: user.email || 'Unknown',
          userId: user.uid,
          details: JSON.stringify(updates)
        });
      }
    } catch (err) {
      console.error('Failed to update system settings:', err);
      alert('Failed to update settings: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  /** Grant admin role to a user document in /users by email */
  const grantAdminRole = async (email: string) => {
    try {
      const q = query(collection(db, 'users'), where('email', '==', email));
      const snap = await getDocs(q);
      if (snap.empty) {
        console.warn(`No user found with email ${email} — role not updated.`);
        return;
      }
      const userDoc = snap.docs[0];
      await updateDoc(doc(db, 'users', userDoc.id), { role: 'admin' });
    } catch (err) {
      console.error('Failed to grant admin role:', err);
    }
  };

  /** Revert admin role back to rider for a user document in /users by email */
  const revokeAdminRole = async (email: string) => {
    try {
      const q = query(collection(db, 'users'), where('email', '==', email));
      const snap = await getDocs(q);
      if (snap.empty) return;
      const userDoc = snap.docs[0];
      await updateDoc(doc(db, 'users', userDoc.id), { role: 'rider' });
    } catch (err) {
      console.error('Failed to revoke admin role:', err);
    }
  };

  const handleAddAdmin = async () => {
    if (!newAdminEmail || !newAdminEmail.includes('@')) {
      alert('Please enter a valid email address.');
      return;
    }
    if (settings.adminEmails.includes(newAdminEmail)) {
      alert('This email is already an administrator.');
      return;
    }
    const updatedEmails = [...settings.adminEmails, newAdminEmail];
    await handleUpdate({ adminEmails: updatedEmails }, `Added Administrator: ${newAdminEmail}`);
    // Also update the Firestore user document so access gates work immediately
    await grantAdminRole(newAdminEmail);
    setNewAdminEmail('');
    setIsAddingAdmin(false);
  };

  const handleRemoveAdmin = async (emailToRemove: string) => {
    if (emailToRemove === '25bcscs017@student.rru.ac.in') {
      alert('Cannot remove the primary administrator.');
      return;
    }
    if (window.confirm(`Are you sure you want to remove ${emailToRemove} from administrators?`)) {
      const updatedEmails = settings.adminEmails.filter(e => e !== emailToRemove);
      await handleUpdate({ adminEmails: updatedEmails }, `Removed Administrator: ${emailToRemove}`);
      // Revoke admin role in user document
      await revokeAdminRole(emailToRemove);
    }
  };

  const handleViewFullLogs = async () => {
    setShowFullLogs(true);
    setLogsLoading(true);
    try {
      const q = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(200));
      const snap = await getDocs(q);
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLogEntry));
      setAllLogs(logs);
    } catch (err) {
      console.error('Failed to fetch full logs:', err);
    } finally {
      setLogsLoading(false);
    }
  };

  const formatTimestamp = (ts: any): string => {
    try {
      if (ts?.toDate) return ts.toDate().toLocaleString();
      if (ts instanceof Date) return ts.toLocaleString();
      if (typeof ts === 'string') return new Date(ts).toLocaleString();
      return 'Just now';
    } catch {
      return 'Unknown time';
    }
  };

  if (loading) return <div className="p-8 text-center text-zinc-500">Loading configuration...</div>;

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">System Configuration</h2>
          <p className="text-zinc-500 text-sm">Manage global application settings and security controls.</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-600 uppercase tracking-widest bg-zinc-900 px-3 py-1 rounded-full border border-zinc-800">
          <Database className="w-3 h-3" />
          <span>Cluster: asia-southeast1</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Maintenance Mode */}
        <div className={`p-6 rounded-2xl border transition-all ${settings.maintenanceMode ? 'bg-red-500/5 border-red-500/20' : 'bg-zinc-900 border-zinc-800'}`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${settings.maintenanceMode ? 'bg-red-500/20 text-red-500' : 'bg-zinc-800 text-zinc-400'}`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white">Maintenance Mode</h3>
                <p className="text-xs text-zinc-500">Disable all client operations</p>
              </div>
            </div>
            <button
              onClick={() => handleUpdate({ maintenanceMode: !settings.maintenanceMode }, `Toggled Maintenance Mode to ${!settings.maintenanceMode}`)}
              disabled={saving}
              className={`w-12 h-6 rounded-full relative transition-colors ${settings.maintenanceMode ? 'bg-red-500' : 'bg-zinc-700'}`}
            >
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.maintenanceMode ? 'left-7' : 'left-1'}`} />
            </button>
          </div>
          <p className="text-xs text-zinc-500 leading-relaxed">
            When active, users will see a maintenance screen and will not be able to book rides or log in. Drivers will also be restricted.
          </p>
        </div>

        {/* Admin Access */}
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-500">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white">Admin Access</h3>
              <p className="text-xs text-zinc-500">Authorized email addresses</p>
            </div>
          </div>
          <div className="space-y-2">
            {settings.adminEmails.map((email, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs group">
                <span className="text-zinc-300">{email}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Verified</span>
                  {email !== '25bcscs017@student.rru.ac.in' && (
                    <button
                      onClick={() => handleRemoveAdmin(email)}
                      className="text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-red-500/10 rounded"
                      title="Remove admin"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {isAddingAdmin ? (
            <div className="mt-4 space-y-2">
              <input
                type="email"
                placeholder="Admin Email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddAdmin()}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleAddAdmin}
                  disabled={saving}
                  className="flex-1 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button
                  onClick={() => { setIsAddingAdmin(false); setNewAdminEmail(''); }}
                  className="flex-1 py-2 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setIsAddingAdmin(true)}
              className="w-full mt-4 py-2 border border-dashed border-zinc-700 rounded-lg text-xs text-zinc-500 hover:text-white hover:border-zinc-500 transition-all flex items-center justify-center gap-2"
            >
              <Plus className="w-3 h-3" /> Add Administrator
            </button>
          )}
        </div>

        {/* Language Support */}
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-purple-500/20 text-purple-500">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white">Localization</h3>
              <p className="text-xs text-zinc-500">Supported languages</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {['English', 'हिन्दी', 'ગુજરાતી'].map((lang, idx) => (
              <div key={idx} className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                {lang}
              </div>
            ))}
          </div>
          <p className="text-[10px] text-zinc-600 mt-6">
            System currently supports 3 languages. Translation files are managed in the core repository.
          </p>
        </div>
      </div>

      {/* Security Logs */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-zinc-500" />
            <h3 className="font-bold text-white">Security Audit Logs</h3>
            <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full font-mono">
              Last {auditLogs.length} events
            </span>
          </div>
          <button
            onClick={handleViewFullLogs}
            className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors font-medium"
          >
            View Full Logs
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-3">
          {auditLogs.length > 0 ? auditLogs.map((log, idx) => (
            <div key={log.id || idx} className="flex items-start justify-between text-xs py-2.5 px-3 bg-zinc-900/60 rounded-xl border border-zinc-800/60">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 p-1 bg-blue-500/10 rounded-lg">
                  <UserIcon className="w-3 h-3 text-blue-400" />
                </div>
                <div>
                  <p className="text-zinc-200 font-medium">{log.action}</p>
                  <p className="text-zinc-500 mt-0.5">{log.userEmail}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-600 shrink-0 ml-4">
                <Clock className="w-3 h-3" />
                <span>{formatTimestamp(log.timestamp)}</span>
              </div>
            </div>
          )) : (
            <div className="text-xs text-zinc-500 text-center py-8">No audit logs found.</div>
          )}
        </div>
      </div>

      {/* Full Logs Modal */}
      {showFullLogs && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowFullLogs(false)}>
          <div
            className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-zinc-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-lg">Full Security Audit Log</h3>
                  <p className="text-xs text-zinc-500">Last 200 security events</p>
                </div>
              </div>
              <button
                onClick={() => setShowFullLogs(false)}
                className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1 p-6 space-y-2">
              {logsLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <p className="text-zinc-500 text-sm">Fetching logs from Firestore…</p>
                </div>
              ) : allLogs.length === 0 ? (
                <div className="text-center py-16 text-zinc-500 text-sm">No audit logs found in the database.</div>
              ) : (
                allLogs.map((log, idx) => (
                  <div key={log.id || idx} className="flex items-start justify-between text-xs py-3 px-4 bg-zinc-900 rounded-xl border border-zinc-800 hover:border-zinc-700 transition-colors">
                    <div className="flex items-start gap-3">
                      <span className="text-zinc-600 font-mono mt-0.5 shrink-0">#{String(idx + 1).padStart(3, '0')}</span>
                      <div>
                        <p className="text-zinc-200 font-medium">{log.action}</p>
                        <p className="text-zinc-500 mt-0.5">{log.userEmail}</p>
                        {log.details && (
                          <p className="text-zinc-600 mt-1 font-mono text-[10px] break-all">{log.details}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0 ml-4">
                      <span className="text-zinc-500 whitespace-nowrap">{formatTimestamp(log.timestamp)}</span>
                      {log.ipAddress && (
                        <span className="text-zinc-700 font-mono text-[10px]">{log.ipAddress}</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-zinc-800 shrink-0 flex justify-between items-center">
              <span className="text-xs text-zinc-600">
                {logsLoading ? 'Loading…' : `${allLogs.length} events shown`}
              </span>
              <button
                onClick={() => setShowFullLogs(false)}
                className="px-4 py-2 text-sm font-bold text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemConfig;
