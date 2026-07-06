/**
 * logger.ts — Production-safe logger utility
 *
 * In PRODUCTION builds (import.meta.env.PROD === true), all log/warn/debug
 * output is silenced so sensitive data never leaks through the browser console.
 * Errors are always preserved so real runtime problems are still visible.
 *
 * Usage:
 *   import { logger } from '../utils/logger';
 *   logger.log('User connected');       // silent in production
 *   logger.warn('Retry attempt');       // silent in production
 *   logger.error('Failed to save');     // always shown
 *   logger.debug('Raw payload', data);  // silent in production
 */

const isProd = import.meta.env.PROD;

const noop = () => {};

export const logger = {
  /** Informational — suppressed in production */
  log: isProd ? noop : console.log.bind(console),

  /** Warnings — suppressed in production */
  warn: isProd ? noop : console.warn.bind(console),

  /** Debug-level verbose — always suppressed in production */
  debug: isProd ? noop : console.debug.bind(console),

  /** Errors — always visible in all environments */
  error: console.error.bind(console),
};

export default logger;
