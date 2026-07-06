import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { logger } from '../utils/logger';

export interface AuditLogEntry {
  id?: string;
  action: string;
  userEmail: string;
  userId?: string;
  ipAddress?: string;
  details?: string;
  timestamp?: any;
}

export const logSecurityEvent = async (entry: AuditLogEntry) => {
  try {
    const logsRef = collection(db, 'audit_logs');
    await addDoc(logsRef, {
      ...entry,
      timestamp: serverTimestamp(),
      ipAddress: entry.ipAddress || 'Client',
    });
    logger.log('Security event logged:', entry.action);
  } catch (error) {
    logger.error('Failed to log security event:', error);
  }
};
