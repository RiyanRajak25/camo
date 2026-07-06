// CampusMobility Backend
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import axios from "axios";
import http from "http";
import https from "https";
import dotenv from "dotenv";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";
import cors from "cors";
import twilio from "twilio";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { cacheGetOrSet, invalidateCache } from "./src/lib/redis.js";
import crypto from "crypto";
import Razorpay from "razorpay";
// Ensure all outbound requests use IPv4 by default (fixes GCP IPv6 timeout issues)
// and set a valid User-Agent to prevent blocking by OSRM/OSM public endpoints.
const axiosIPv4Instance = axios.create({
  httpAgent: new http.Agent({ family: 4 }),
  httpsAgent: new https.Agent({ family: 4 }),
  headers: {
    'User-Agent': 'CampusMobilityApp/1.0 (Contact:campusmobilityindia@gmail.com)',
    'Origin': 'https://campusmobility.live',
    'Referer': 'https://campusmobility.live/'
  }
});

const defaultHeaders = {
  'User-Agent': 'CampusMobilityApp/1.0 (Contact: campusmobilityindia@gmail.com)',
  'Origin': 'https://campusmobility.live',
  'Referer': 'https://campusmobility.live/'
};

// A smart fetcher for Ola Maps that attempts default (IPv6 capable) connection first,
// and gracefully falls back to forced IPv4 if GCP networking drops the packet.
async function smartMapFetch(url: string, config: any) {
  // Ensure default axios requests also have the correct origin headers
  const mergedConfig = {
    ...config,
    headers: { ...defaultHeaders, ...(config?.headers || {}) }
  };
  try {
    return await axios.get(url, mergedConfig);
  } catch (error: any) {
    const isNetworkError = error.code === 'ENETUNREACH' || error.code === 'ETIMEDOUT' || error.code === 'ECONNREFUSED' || error.message?.includes('timeout') || error.code === 'EAI_AGAIN' || error.code === 'ECONNRESET';
    if (isNetworkError) {
      slog.warn(`[smartMapFetch] Default network error for ${url}, falling back to IPv4: ${error.message}`);
      // Reduce the timeout for the fallback so we don't wait forever twice
      const fallbackConfig = { ...mergedConfig, timeout: 2000 };
      return await axiosIPv4Instance.get(url, fallbackConfig);
    }
    throw error;
  }
}

dotenv.config({ path: '.env.local' });
dotenv.config(); // also load .env as fallback

// ── Production-safe server logger ────────────────────────────────────────────
// In production, suppress verbose logs that could leak internals.
// console.error is always kept so real failures surface in Render logs.
const IS_PROD = process.env.NODE_ENV === 'production';
const slog = {
  log: IS_PROD ? () => { } : console.log.bind(console),
  warn: IS_PROD ? () => { } : console.warn.bind(console),
  info: IS_PROD ? () => { } : console.info.bind(console),
  error: console.error.bind(console), // always on
};


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin
let firebaseConfig = { projectId: "", firestoreDatabaseId: "" };
const firebaseConfigPath = path.join(__dirname, "firebase-applet-config.json");

if (fs.existsSync(firebaseConfigPath)) {
  firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf8"));
} else {
  // Fallback to environment variables if config file is missing
  firebaseConfig = {
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || "(default)"
  };
}

try {
  if (admin.apps.length === 0) {
    // Priority 1: Read from firebase-service-account.json file (recommended, avoids dotenv escaping issues)
    const saFilePath = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), 'firebase-service-account.json');
    let serviceAccount: any = null;

    if (fs.existsSync(saFilePath)) {
      try {
        serviceAccount = JSON.parse(fs.readFileSync(saFilePath, 'utf8'));
        slog.log(`Firebase service account loaded from file: ${saFilePath}`);
      } catch (e) {
        slog.error(`Failed to parse firebase-service-account.json: ${(e as Error).message}`);
      }
    }

    // Priority 2: Fall back to FIREBASE_SERVICE_ACCOUNT env var
    if (!serviceAccount) {
      const serviceAccountStr = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (serviceAccountStr) {
        try {
          // dotenv mangles JSON with escaped quotes and newlines; try multiple parse strategies
          let raw = serviceAccountStr;
          // Strip outer quotes if present
          if (raw.startsWith('"') && raw.endsWith('"')) raw = raw.slice(1, -1);
          // Unescape \" -> "
          raw = raw.replace(/\\"/g, '"');
          // Replace literal backslash+newline with \\n (for PEM key)
          raw = raw.replace(/\\\n/g, '\\n');

          serviceAccount = JSON.parse(raw);
          // Ensure private_key has real newlines
          if (serviceAccount.private_key) {
            serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
          }
          slog.log('Firebase service account loaded from FIREBASE_SERVICE_ACCOUNT env var');
        } catch (e) {
          slog.error("CRITICAL: FIREBASE_SERVICE_ACCOUNT env var is not valid JSON!");
          slog.error("Parse error:", (e as Error).message);
        }
      }
    }

    // Initialize Firebase Admin
    if (serviceAccount) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      slog.log(`Firebase Admin initialized for project: ${serviceAccount.project_id || firebaseConfig.projectId}`);
    } else {
      // Last resort: Application Default Credentials (works in GCP environments)
      try {
        admin.initializeApp({ projectId: firebaseConfig.projectId });
      } catch {
        admin.initializeApp();
      }
      slog.log("Firebase Admin initialized with Default Credentials (no service account found)");
    }
  }
} catch (error) {
  console.error("Firebase Admin initialization error:", error);
}

// Initialize Firestore with the correct database ID and project ID
const db = admin.apps.length > 0
  ? getFirestore(admin.app())
  : null;
const messaging = admin.apps.length > 0 ? admin.messaging() : null;
const authAdmin = admin.apps.length > 0 ? admin.auth() : null;

// Middleware to verify Firebase ID Token
const authenticateFirebaseUser = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: "Unauthorized: Missing or invalid Authorization header" });
  }

  if (!authAdmin) {
    console.error("Firebase Admin Auth is not initialized");
    return res.status(503).json({ error: "Authentication service unavailable" });
  }

  const idToken = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await authAdmin.verifyIdToken(idToken);
    (req as any).user = decodedToken;
    next();
  } catch (error: any) {
    slog.error("Error verifying ID token:", error.message);
    res.status(403).json({ error: "Forbidden: Failed to verify token" });
  }
};

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Essential for Render/Nginx to pass real client IP to rate limiter
  app.set("trust proxy", 1);

  // Security Headers
  app.use(helmet({
    crossOriginEmbedderPolicy: false, // critical for Firebase Google Login popup
    crossOriginOpenerPolicy: false, // critical for Google Login popup and Razorpay redirect
    contentSecurityPolicy: false, // disabled to allow Razorpay, Firebase, Vite HMR, and inline scripts
  }));

  // Prevent console warnings from Razorpay's fraud prevention scripts probing sensors
  app.use((req, res, next) => {
    res.setHeader("Permissions-Policy", "accelerometer=*, gyroscope=*, magnetometer=*, camera=*, microphone=*, geolocation=*, payment=*");
    next();
  });

  // Critical-3 Fix: Restrict CORS to known origins only.
  // Wildcard cors() allows ANY website to call your backend APIs.
  const allowedOrigins = [
    'https://campusmobility.live',
    'http://localhost',      // Android Capacitor legacy
    'https://localhost',     // Android Capacitor modern default
    'http://localhost:5173',
    'http://localhost:3000',
    'capacitor://localhost', // iOS Capacitor
    'ionic://localhost',
    'https://campusmobility-1.onrender.com',
    'https://campus-efdm.onrender.com'
  ];
  app.use(cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, mobile apps, Postman)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: Origin '${origin}' is not allowed`));
      }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }));
  
  // Reduced payload limits to prevent DOS
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ limit: '2mb', extended: true }));

  // Rate limiters
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // Limit each IP to 200 requests per window
    message: "Too many requests from this IP, please try again later."
  });

  const sosLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 3, // Max 3 SOS requests per minute per IP
    message: { error: "Too many SOS requests. Rate limit exceeded." }
  });

  const notificationLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 15,
    message: { error: "Too many notifications sent. Rate limit exceeded." }
  });

  // Apply general limiter to map routes
  app.use("/api/map/", apiLimiter);

  // ── Razorpay Integration ──
  const razorpay = new Razorpay({
    key_id: process.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T4vhRczd7jXTbC',
    key_secret: process.env.RAZORPAY_KEY_SECRET || '9bsi3NHBxmufmY0Xe5IkfEV8',
  });

  // ── Auto Refund Cron Job ──
  setInterval(async () => {
    if (!db || !razorpay) return;
    try {
      const tenMinsAgo = Date.now() - 10 * 60 * 1000;
      // Fetch all searching rides
      const snapshot = await db.collection("rides")
        .where("status", "==", "searching")
        .get();

      const batch = db.batch();
      let processed = 0;

      for (const doc of snapshot.docs) {
        const data = doc.data();
        const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().getTime() : 0;
        
        if (createdAt > 0 && createdAt < tenMinsAgo) {
          const uid = data.riderId;
          const depositPaymentId = data.depositPaymentId;
          const depositAmount = data.depositAmount;

          if (!depositPaymentId || !depositAmount) {
            // Cancel without refund
            batch.update(doc.ref, {
              status: "cancelled",
              cancelledBy: "system_timeout",
              cancelledAt: admin.firestore.FieldValue.serverTimestamp()
            });
            processed++;
            continue;
          }

          // Check user refund limit
          const userRef = db.collection("users").doc(uid);
          const userDoc = await userRef.get();
          const userData = userDoc.data();
          const weeklyRefundCount = userData?.weeklyRefundCount || 0;
          const lastRefundReset = userData?.lastRefundReset?.toDate ? userData.lastRefundReset.toDate().getTime() : 0;
          
          let currentCount = weeklyRefundCount;
          // Reset weekly count if > 7 days
          if (Date.now() - lastRefundReset > 7 * 24 * 60 * 60 * 1000) {
            currentCount = 0;
            batch.update(userRef, { lastRefundReset: admin.firestore.FieldValue.serverTimestamp(), weeklyRefundCount: 0 });
          }

          if (currentCount >= 3) {
            // Flag for manual review
            batch.update(doc.ref, {
              status: "cancelled",
              cancelledBy: "system_timeout",
              manualRefundPending: true,
              cancelledAt: admin.firestore.FieldValue.serverTimestamp()
            });
            processed++;
            continue;
          }

          // Auto refund via Razorpay
          try {
            await razorpay.payments.refund(depositPaymentId, {
              amount: Math.round(depositAmount * 100),
              notes: { reason: "timeout_no_driver", rideId: doc.id }
            });
            batch.update(doc.ref, {
              status: "cancelled",
              cancelledBy: "system_timeout",
              depositRefunded: true,
              cancelledAt: admin.firestore.FieldValue.serverTimestamp()
            });
            batch.update(userRef, {
              weeklyRefundCount: admin.firestore.FieldValue.increment(1)
            });
            processed++;
          } catch (refundErr) {
            slog.error(`Auto-refund failed for ${doc.id}:`, refundErr);
            // Flag for manual review if API call fails
            batch.update(doc.ref, {
              status: "cancelled",
              cancelledBy: "system_timeout",
              manualRefundPending: true,
              cancelledAt: admin.firestore.FieldValue.serverTimestamp()
            });
            processed++;
          }
        }
      }

      if (processed > 0) {
        await batch.commit();
        slog.log(`[Auto-Refund] Processed ${processed} timeout rides`);
      }
    } catch (e) {
      slog.error("Cron auto-refund error:", e);
    }
  }, 60000); // Check every 1 minute

  app.post("/api/payment/create-order", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const { amount, receipt, notes } = req.body;
      const options = {
        amount: Math.round(amount * 100), // amount in the smallest currency unit (paise)
        currency: "INR",
        receipt: receipt || `rcpt_${Date.now()}`,
        notes: notes || {}
      };
      const order = await razorpay.orders.create(options);
      res.json(order);
    } catch (error: any) {
      slog.error("Razorpay order creation failed:", error);
      res.status(500).json({ error: "Could not create payment order" });
    }
  });

  app.post("/api/payment/verify", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
      const secret = process.env.RAZORPAY_KEY_SECRET || '9bsi3NHBxmufmY0Xe5IkfEV8';
      
      const generated_signature = crypto
        .createHmac("sha256", secret)
        .update(razorpay_order_id + "|" + razorpay_payment_id)
        .digest("hex");

      if (generated_signature === razorpay_signature) {
        res.json({ success: true, message: "Payment verified successfully" });
      } else {
        res.status(400).json({ success: false, error: "Invalid signature" });
      }
    } catch (error: any) {
      slog.error("Razorpay verification failed:", error);
      res.status(500).json({ error: "Verification failed" });
    }
  });

  app.post("/api/ride/cancel", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const { rideId } = req.body;
      if (!db) return res.status(503).json({ error: "Database not ready" });
      
      const rideRef = db.collection("rides").doc(rideId);
      const rideDoc = await rideRef.get();
      if (!rideDoc.exists) return res.status(404).json({ error: "Ride not found" });
      
      const rideData = rideDoc.data();
      const uid = (req as any).user.uid;
      if (rideData?.riderId !== uid) {
        return res.status(403).json({ error: "Unauthorized" });
      }

      const status = rideData?.status;
      let cancellationFee = 0;
      let refundAmount = 0;
      const depositAmount = rideData?.depositAmount || 0;
      const depositPaymentId = rideData?.depositPaymentId || null;

      // ── Fee calculation ──
      // searching = free cancel, refund deposit if paid
      // accepted / arrived = cancellation fee applies, deposit forfeited
      // in_progress = cannot cancel
      if (status === 'in_progress') {
        return res.status(400).json({ error: "Cannot cancel a ride that is in progress" });
      }

      const rideType = rideData?.rideType || rideData?.vehicleCategory || 'cab';
      const isAuto = rideType === 'auto';
      
      if (status === 'scheduled' || status === 'scheduled_accepted') {
        if (rideData?.scheduledAt) {
          const scheduledTime = new Date(rideData.scheduledAt).getTime();
          const timeUntilRide = scheduledTime - Date.now();
          const fortyFiveMinsMs = 45 * 60 * 1000;
          
          if (timeUntilRide <= fortyFiveMinsMs) {
            cancellationFee = isAuto ? 30 : 50;
            refundAmount = 0; // Deposit forfeited
          } else {
            cancellationFee = 0;
            refundAmount = depositAmount; // Free cancel
          }
        } else {
          // Fallback if scheduledAt is missing
          cancellationFee = 0;
          refundAmount = depositAmount;
        }
      } else if (status === 'accepted' || status === 'arrived') {
        // Fetch global cancellation fee from admin config
        let feeAuto = 30;
        let feeOther = 50;
        try {
          const configDoc = await db.collection("appConfig").doc("pricing").get();
          if (configDoc.exists) {
            feeAuto = configDoc.data()?.cancellationFeeAuto ?? 30;
            feeOther = configDoc.data()?.cancellationFeeOther ?? 50;
          }
        } catch (e) {
          slog.error("[Cancel] Error fetching pricing config:", e);
        }
        cancellationFee = isAuto ? feeAuto : feeOther;

        // Deposit is forfeited (not refunded) when cancellation fee applies
        refundAmount = 0;
      } else {
        // searching — free cancel, refund deposit
        cancellationFee = 0;
        refundAmount = depositAmount;
      }

      // Process refund if applicable
      if (refundAmount > 0 && depositPaymentId) {
        try {
          await razorpay.payments.refund(depositPaymentId, {
            amount: Math.round(refundAmount * 100), // paise
            notes: { reason: "ride_cancelled_by_rider_no_driver", rideId }
          });
          slog.log(`[Cancel] Refunded ₹${refundAmount} for ride ${rideId}`);
        } catch (refundErr: any) {
          slog.error(`[Cancel] Refund failed for ride ${rideId}:`, refundErr);
          // Continue with cancellation even if refund fails — can be retried
        }
      }

      // Update ride document
      const updateData: any = {
        status: "cancelled",
        cancelledBy: "rider",
        cancelledAt: admin.firestore.FieldValue.serverTimestamp(),
        cancellationFee,
        depositRefunded: refundAmount > 0,
      };

      // If cancellation fee > 0 and no deposit to cover it, mark user with pending dues
      if (cancellationFee > 0) {
        const userRef = db.collection("users").doc(uid);
        await userRef.update({
          hasPendingDues: true,
          pendingDueAmount: admin.firestore.FieldValue.increment(cancellationFee),
          lastCancellationAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      await rideRef.update(updateData);

      // Notify the driver about cancellation
      if (rideData?.driverId) {
        try {
          await db.collection("notifications").add({
            userId: rideData.driverId,
            type: "ride_cancelled",
            title: "Ride Cancelled",
            message: `The rider has cancelled the ride.`,
            data: { rideId },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        } catch (notifErr) {
          slog.error("[Cancel] Failed to notify driver:", notifErr);
        }
      }

      res.json({
        success: true,
        cancellationFee,
        refundAmount,
        hasPendingDues: cancellationFee > 0,
      });
    } catch (error: any) {
      slog.error("Ride cancellation failed:", error);
      res.status(500).json({ error: "Failed to cancel ride" });
    }
  });

  // ── Pay Pending Dues (cancellation fees) ──
  app.post("/api/payment/pay-dues", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const uid = (req as any).user.uid;
      if (!db) return res.status(503).json({ error: "Database not ready" });

      const userRef = db.collection("users").doc(uid);
      const userDoc = await userRef.get();
      if (!userDoc.exists) return res.status(404).json({ error: "User not found" });

      const userData = userDoc.data();
      const dueAmount = userData?.pendingDueAmount || 0;

      if (dueAmount <= 0) {
        return res.json({ success: true, message: "No pending dues" });
      }

      // Create a Razorpay order for the due amount
      const order = await razorpay.orders.create({
        amount: Math.round(dueAmount * 100),
        currency: "INR",
        receipt: `dues_${uid}_${Date.now()}`,
        notes: { type: "cancellation_dues", userId: uid },
      });

      res.json({ orderId: order.id, amount: dueAmount, currency: "INR" });
    } catch (error: any) {
      slog.error("Pay dues failed:", error);
      res.status(500).json({ error: "Failed to create dues order" });
    }
  });

  // ── Confirm Dues Payment ──
  app.post("/api/payment/confirm-dues", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
      const uid = (req as any).user.uid;
      if (!db) return res.status(503).json({ error: "Database not ready" });

      const secret = process.env.RAZORPAY_KEY_SECRET || '9bsi3NHBxmufmY0Xe5IkfEV8';
      const generated_signature = crypto
        .createHmac("sha256", secret)
        .update(razorpay_order_id + "|" + razorpay_payment_id)
        .digest("hex");

      if (generated_signature !== razorpay_signature) {
        return res.status(400).json({ success: false, error: "Invalid signature" });
      }

      // Clear pending dues
      const userRef = db.collection("users").doc(uid);
      await userRef.update({
        hasPendingDues: false,
        pendingDueAmount: 0,
        duesClearedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastDuesPaymentId: razorpay_payment_id,
      });

      res.json({ success: true, message: "Dues cleared successfully" });
    } catch (error: any) {
      slog.error("Confirm dues failed:", error);
      res.status(500).json({ error: "Failed to confirm dues payment" });
    }
  });


  // ── Driver Access Code Verification ────────────────────────────────────────
  // Critical-2 Fix: The code is stored in an env var (DRIVER_ACCESS_CODE),
  // never in the browser bundle. No auth required here — the user hasn't
  // logged in yet when they enter the code.
  const driverCodeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 attempts per IP per window
    message: { error: 'Too many attempts. Please try again later.' }
  });
  app.post('/api/verify-driver-code', driverCodeLimiter, (req, res) => {
    const { code } = req.body;
    const validCode = process.env.DRIVER_ACCESS_CODE;
    if (!validCode) {
      console.error('[DriverCode] DRIVER_ACCESS_CODE env var is not set!');
      return res.status(503).json({ error: 'Driver verification unavailable' });
    }
    if (typeof code !== 'string' || code.trim().toUpperCase() !== validCode.toUpperCase()) {
      return res.status(403).json({ valid: false, error: 'Invalid driver access code' });
    }
    return res.json({ valid: true });
  });

  // H5 Fix: Strip internal infrastructure details from the public health check.
  // The health endpoint is intentionally unauthenticated (used by Render/uptime monitors)
  // but must NOT expose Firebase project IDs, database IDs, or sender IDs.
  app.get("/api/health", async (req, res) => {
    let firestoreStatus = "unknown";
    try {
      if (db) {
        await db.collection("health").doc("check").get();
        firestoreStatus = "ok";
      } else {
        firestoreStatus = "not initialized";
      }
    } catch (error: any) {
      slog.error("Firestore health check failed:");
      firestoreStatus = "error";
    }
    // Only expose operational status — never internal project/config details
    res.json({
      status: "ok",
      service: "CampusMobility API",
      firestore: firestoreStatus,
      messaging: !!messaging ? "ok" : "not initialized",
    });
  });

  // Twilio SOS Call Endpoint
  app.post("/api/sos-call", authenticateFirebaseUser, sosLimiter, async (req, res) => {
    const { userId, location, rideId, userName, phone } = req.body;
    const authUser = (req as any).user;

    slog.log(`[SOS] Received request from user: ${userId}`);

    let isAdmin = authUser.role === 'admin';
    if (!isAdmin && db) {
      try {
        const userDoc = await db.collection("users").doc(authUser.uid).get();
        if (userDoc.exists && userDoc.data()?.role === 'admin') isAdmin = true;
      } catch (e) {
        slog.error("[SOS] Error checking admin role:", e);
      }
    }

    if (userId !== authUser.uid && !isAdmin) {
      slog.warn(`[SOS] Forbidden: userId mismatch`);
      return res.status(403).json({ error: "Forbidden: You can only trigger SOS for your own account" });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromPhone = process.env.TWILIO_FROM_PHONE;
    const toPhone = process.env.TWILIO_TO_PHONE;

    if (!accountSid || !authToken) {
      slog.error("[SOS] Twilio credentials missing.");
      return res.status(503).json({
        error: "Twilio client not initialized",
        details: "Administrator has not configured Twilio credentials."
      });
    }

    if (!fromPhone || !toPhone) {
      slog.error("[SOS] Twilio phone numbers missing.");
      return res.status(500).json({
        error: "Twilio phone numbers not configured",
        details: "Administrator has not configured Twilio phone numbers."
      });
    }

    try {
      slog.log(`[SOS] Initiating Twilio call...`);
      const twilioClient = twilio(accountSid, authToken);
      const VoiceResponse = twilio.twiml.VoiceResponse;
      const twimlResponse = new VoiceResponse();
      twimlResponse.say(`SOS Alert. Emergency triggered by user ${userName || userId}. Location coordinates: ${location?.lat || 'unknown'}, ${location?.lng || 'unknown'}. Ride ID: ${rideId || 'none'}. Please check the admin dashboard immediately.`);

      const call = await twilioClient.calls.create({
        twiml: twimlResponse.toString(),
        to: toPhone,
        from: fromPhone,
      });

      slog.log(`[SOS] Call initiated. SID: ${call.sid}`);
      res.json({ success: true, callSid: call.sid });
    } catch (error: any) {
      slog.error("[SOS] Error initiating Twilio call:", error.message);
      res.status(500).json({
        error: "Failed to initiate SOS call via Twilio",
        details: error.message,
        code: error.code
      });
    }
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Helper to translate address based on driver's language preference
  // ─────────────────────────────────────────────────────────────────────────
  const translateText = async (text: string, lang: string): Promise<string> => {
    if (!text || lang === 'en') return text;

    const addressMap: Record<string, { hi: string, gu: string }> = {
      'Rashtriya Raksha University': { hi: 'राष्ट्रीय रक्षा विश्वविद्यालय', gu: 'રાષ્ટ્રીય રક્ષા યુનિવર્સિટી' },
      'Lavad, Dahegam, Gandhinagar, Gujarat 382305': { hi: 'लवाड, दहेगाम, गांधीनगर, गुजरात 382305', gu: 'લવાડ, દહેગામ, ગાંધીનગર, ગુજરાત 382305' },
      'RRU(Gate-1)': { hi: 'आरआरयू (गेट-1)', gu: 'આરઆરયુ (ગેટ-1)' },
      'Main Entrance, RRU Campus': { hi: 'मुख्य प्रवेश द्वार, आरआरयू कैंपस', gu: 'મુખ્ય પ્રવેશ દ્વાર, આરઆરયુ કેમ્પસ' },
      'RRU(Gate-2)': { hi: 'आरआरयू (गेट-2)', gu: 'આરઆરયુ (ગેટ-2)' },
      'Secondary Entrance, RRU Campus': { hi: 'द्वितीयक प्रवेश द्वार, आरआरयू कैंपस', gu: 'ગૌણ પ્રવેશ દ્વાર, આરઆરયુ કેમ્પસ' },
      'Dahegam Bus Stand': { hi: 'दहेगाम बस स्टैंड', gu: 'દહેગામ બસ સ્ટેન્ડ' },
      'Dahegam, Gandhinagar, Gujarat': { hi: 'दहेगाम, गांधीनगर, गुजरात', gu: 'દહેગામ, ગાંધીનગર, ગુજરાત' },
      'Current Location': { hi: 'वर्तमान स्थान', gu: 'વર્તમાન સ્થાન' },
      'Scheduled Ride': { hi: 'अनुसूचित सवारी', gu: 'નિર્ધારિત સવારી' },
      'Ride': { hi: 'सवारी', gu: 'સવારી' }
    };

    if (addressMap[text]) {
      return (addressMap[text] as any)[lang] || text;
    }

    let translated = text;
    let foundStaticMatch = false;
    for (const [enStr, trans] of Object.entries(addressMap)) {
      if (translated.includes(enStr)) {
        translated = translated.replace(enStr, (trans as any)[lang]);
        foundStaticMatch = true;
      }
    }

    // Handle cross-translation fallback (if rider sends Hindi but driver wants Gujarati)
    if (lang === 'gu') {
      for (const trans of Object.values(addressMap)) {
        if (translated.includes(trans.hi)) { translated = translated.replace(trans.hi, trans.gu); foundStaticMatch = true; }
      }
    } else if (lang === 'hi') {
      for (const trans of Object.values(addressMap)) {
        if (translated.includes(trans.gu)) { translated = translated.replace(trans.gu, trans.hi); foundStaticMatch = true; }
      }
    }

    // If it was statically matched in part, or if no API is available, we return it.
    // However, for arbitrary map addresses, we want to try the Free Google Translate API.
    if (!foundStaticMatch) {
      try {
        const response = await axiosIPv4Instance.get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`);
        if (response.data && response.data[0]) {
          let apiTranslated = '';
          for (const segment of response.data[0]) {
            if (segment[0]) apiTranslated += segment[0];
          }
          if (apiTranslated) return apiTranslated;
        }
      } catch (error) {
        slog.error('[Translate API fallback error]', error);
      }
    }

    return translated;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Ride-Request Overlay Endpoint
  // Sends a HIGH-PRIORITY DATA-ONLY FCM message to the driver's device so
  // the app (via push-notification listener / background handler) can launch
  // OverlayService and display the floating ride card over other apps.
  // ─────────────────────────────────────────────────────────────────────────
  app.post("/api/send-ride-request-overlay", authenticateFirebaseUser, notificationLimiter, async (req, res) => {
    const { driverUserId, rideId, pickup, dropoff, fare, rideType, distance } = req.body;

    if (!driverUserId || !rideId) {
      return res.status(400).json({ error: "Missing required fields: driverUserId, rideId" });
    }

    try {
      if (!db || !messaging) {
        return res.status(503).json({ error: "Firebase Admin is not initialized" });
      }

      // Fetch driver details (FCM token and language preference)
      const driverDoc = await db!.collection("users").doc(driverUserId).get();
      if (!driverDoc.exists) {
        return res.status(200).json({ success: false, error: "Driver profile not found" });
      }

      const driverData = driverDoc.data();
      const driverToken = driverData?.fcmToken;
      const driverLanguage = driverData?.language || 'en';

      if (!driverToken) {
        return res.status(200).json({ success: false, error: "Driver has no FCM token registered" });
      }

      // Translate texts before sending payload
      const [translatedPickup, translatedDropoff, translatedRideType] = await Promise.all([
        translateText(pickup ?? "", driverLanguage),
        translateText(dropoff ?? "", driverLanguage),
        translateText(rideType ?? "Ride", driverLanguage)
      ]);

      // Data-only message — no 'notification' block so Android won't show
      // a system tray notification; the app handles the UI via OverlayService.
      const message: admin.messaging.Message = {
        token: driverToken,
        data: {
          type: "ride_request_overlay",
          rideId: String(rideId),
          pickup: String(translatedPickup),
          dropoff: String(translatedDropoff),
          fare: String(fare ?? "0"),
          rideType: String(translatedRideType),
          distance: String(distance ?? ""),
        },
        android: {
          priority: "high",
          ttl: 30_000, // 30 s — matches overlay auto-dismiss timeout
          collapseKey: "ride_request",
        },
      };

      const response = await messaging.send(message);
      slog.log(`[Overlay FCM] Message sent to driver. ID: ${response}`);
      res.json({ success: true, messageId: response });
    } catch (error: any) {
      slog.error("[Overlay FCM] Error:", error.message);
      if (error.code === 'messaging/registration-token-not-registered') {
        // Remove dead token to prevent future failures
        await db.collection("users").doc(driverUserId).update({ fcmToken: admin.firestore.FieldValue.delete() }).catch(() => { });
        return res.status(200).json({ success: false, error: "Device unregistered" });
      }
      res.status(500).json({ error: "Failed to send overlay data message", details: error.message });
    }
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Call-Request Overlay Endpoint
  // Sends a HIGH-PRIORITY DATA-ONLY FCM message to the receiver's device
  // so the app can launch a FullScreenIntent and show the Call Overlay.
  // ─────────────────────────────────────────────────────────────────────────
  app.post("/api/send-call-overlay", authenticateFirebaseUser, notificationLimiter, async (req, res) => {
    const { receiverId, callId, callerName } = req.body;

    if (!receiverId || !callId) {
      return res.status(400).json({ error: "Missing required fields: receiverId, callId" });
    }

    try {
      if (!db || !messaging) {
        return res.status(503).json({ error: "Firebase Admin is not initialized" });
      }

      const receiverDoc = await db.collection("users").doc(receiverId).get();
      if (!receiverDoc.exists) {
        return res.status(200).json({ success: false, error: "Receiver profile not found" });
      }

      const receiverData = receiverDoc.data();
      const receiverToken = receiverData?.fcmToken;

      if (!receiverToken) {
        return res.status(200).json({ success: false, error: "Receiver has no FCM token registered" });
      }

      // Data-only message so Android doesn't show default notification
      // and we can intercept it in RideRequestMessagingService
      const message: admin.messaging.Message = {
        token: receiverToken,
        data: {
          type: "incoming_call",
          callId: String(callId),
          callerName: String(callerName ?? "Someone"),
        },
        android: {
          priority: "high",
          ttl: 45_000, // 45s matches call service timeout
        },
      };

      const response = await messaging.send(message);
      slog.log(`[Call FCM] Message sent to receiver. ID: ${response}`);
      res.json({ success: true, messageId: response });
    } catch (error: any) {
      slog.error("[Call FCM] Error:", error.message);
      if (error.code === 'messaging/registration-token-not-registered') {
        await db.collection("users").doc(receiverId).update({ fcmToken: admin.firestore.FieldValue.delete() }).catch(() => { });
        return res.status(200).json({ success: false, error: "Device unregistered" });
      }
      res.status(500).json({ error: "Failed to send call data message", details: error.message });
    }
  });

  // Push Notification Endpoint
  app.post("/api/send-notification", authenticateFirebaseUser, notificationLimiter, async (req, res) => {
    const { recipientId, title, body, data } = req.body;

    if (!recipientId || !title || !body) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    try {
      if (!db || !messaging) {
        console.error("Firebase Admin is not initialized. db:", !!db, "messaging:", !!messaging);
        return res.status(503).json({ error: "Firebase Admin is not initialized" });
      }

      const stringifiedData: Record<string, string> = {};
      if (data && typeof data === 'object') {
        for (const [key, value] of Object.entries(data)) {
          stringifiedData[key] = typeof value === 'string' ? value : JSON.stringify(value);
        }
      }

      const createMessage = (token: string): admin.messaging.Message => ({
        notification: { title, body },
        data: stringifiedData,
        token,
        android: {
          priority: 'high',
          ttl: 3600 * 1000,
          notification: {
            title,
            body,
            channelId: 'high_importance_channel',
            sound: 'default',
            defaultSound: true,
            defaultVibrateTimings: true,
            sticky: true,
            visibility: 'public',
            priority: 'high',
            notificationCount: 1,
          }
        },
        webpush: {
          headers: { Urgency: 'high' },
          notification: {
            title,
            body,
            icon: '/icon.svg',
            badge: '/icon.svg',
            vibrate: [200, 100, 200],
            requireInteraction: true,
            renotify: true,
            tag: 'ride-request',
            actions: [{ action: 'open', title: 'Open App' }]
          },
          fcmOptions: { link: '/' }
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
              'content-available': 1,
              alert: { title, body }
            }
          }
        }
      });

      // Special case for admin notifications
      if (recipientId === 'admin_sos') {
        slog.log("Broadcasting SOS to all admins...");
        const adminDocs = await db.collection("users").where("role", "==", "admin").get();

        if (adminDocs.empty) {
          slog.warn("No admin users found in Firestore.");
          return res.status(404).json({ error: "No admin users found to notify" });
        }

        const tokens = adminDocs.docs
          .map(doc => doc.data().fcmToken)
          .filter(token => !!token);

        if (tokens.length === 0) {
          slog.warn("Admins found but none have registered FCM tokens.");
          return res.status(404).json({ error: "Admins have not registered for notifications (FCM tokens missing)" });
        }

        const multicastMessage: admin.messaging.MulticastMessage = {
          notification: { title, body },
          data: stringifiedData,
          tokens: tokens,
        };

        const response = await messaging.sendMulticast(multicastMessage);
        slog.log(`SOS broadcasted to ${tokens.length} admins.`);
        return res.json({
          success: true,
          message: `SOS broadcasted to ${response.successCount} admins`,
          successCount: response.successCount,
          failureCount: response.failureCount
        });
      }

      slog.log(`Sending notification to recipient: ${recipientId}`);

      // Fetch user details for notification
      const userDoc = await db!.collection("users").doc(recipientId).get();
      const fcmToken = userDoc.exists ? userDoc.data()?.fcmToken : null;

      if (!fcmToken) {
        slog.warn(`FCM token not found for user: ${recipientId}`);
        return res.status(200).json({
          success: false,
          error: "User has not registered for notifications (FCM token missing)",
          recipientId
        });
      }

      slog.log(`FCM Token found, sending notification...`);
      const message = createMessage(fcmToken);
      const response = await messaging.send(message);
      slog.log(`Notification sent successfully.`);
      res.json({ success: true, messageId: response });
    } catch (error: any) {
      slog.error("Error sending notification:", error.message);
      if (error.code === 'messaging/registration-token-not-registered') {
        // Remove dead token from both Firestore and Redis cache
        await db!.collection("users").doc(recipientId).update({ fcmToken: admin.firestore.FieldValue.delete() }).catch(() => { });
        await invalidateCache(`fcm:${recipientId}`);
        return res.status(200).json({ success: false, error: "Device unregistered" });
      }
      res.status(500).json({ error: "Failed to send notification", details: error.message, code: error.code });
    }
  });

  // Stripe Payment Intent (Mock for now, requires STRIPE_SECRET_KEY)
  app.post("/api/create-payment-intent", authenticateFirebaseUser, async (req, res) => {
    const { amount, currency } = req.body;
    // In a real app:
    // const paymentIntent = await stripe.paymentIntents.create({ amount, currency });
    // res.json({ clientSecret: paymentIntent.client_secret });
    res.json({ clientSecret: "mock_secret_" + Math.random().toString(36).substring(7) });
  });

  // ── Metered TURN Server Credentials Proxy ──────────────────────────────────
  // Returns dynamic ICE servers (STUN + TURN) from Metered.ca
  // Keeps the API key server-side. Cached in Redis for 12 hours.
  const STUN_FALLBACK = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ];

  app.get("/api/turn-credentials", authenticateFirebaseUser, async (req, res) => {
    const meteredDomain = process.env.METERED_DOMAIN || "campusmobility.metered.live";
    const meteredApiKey = process.env.METERED_SECRET_KEY;

    if (!meteredApiKey) {
      console.error("[TURN] METERED_SECRET_KEY is not configured.");
      return res.json(STUN_FALLBACK);
    }

    try {
      const data = await cacheGetOrSet(
        'turn:credentials',
        43200, // 12 hours in seconds
        async () => {
          const response = await axiosIPv4Instance.get(
            `https://${meteredDomain}/api/v1/turn/credentials?apiKey=${meteredApiKey}`,
            { timeout: 8000 }
          );
          slog.log(`[TURN] Fetched ${response.data.length} ICE servers from Metered`);
          return response.data;
        }
      );
      res.json(data);
    } catch (error: any) {
      console.error("[TURN] Failed to fetch Metered credentials:", error.message);
      res.json(STUN_FALLBACK);
    }
  });

  // Cloudinary Config Proxy
  // H6 Fix: This endpoint is now authentication-protected.
  // Cloudinary credentials must only be returned to verified app users.
  app.get("/api/config/cloudinary", authenticateFirebaseUser, (req, res) => {
    const cloudName = process.env.VITE_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.VITE_CLOUDINARY_UPLOAD_PRESET || process.env.CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      return res.status(404).json({ error: "Cloudinary keys not configured on server" });
    }

    res.json({ cloudName, uploadPreset });
  });

  // Cloudinary Upload Proxy
  // Allows authenticated users to securely upload to Cloudinary via the backend.
  app.post("/api/upload/cloudinary", authenticateFirebaseUser, async (req, res) => {
    const cloudName = process.env.VITE_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.VITE_CLOUDINARY_UPLOAD_PRESET || process.env.CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      return res.status(500).json({ error: "Cloudinary keys not configured on server" });
    }

    const { file } = req.body;
    if (!file) {
      return res.status(400).json({ error: "No file provided" });
    }

    try {
      // Validate that the file is a base64 Data URL (data:image/...;base64,...)
      // or a plain base64 string. Cloudinary accepts both.
      slog.log(`[Cloudinary] Upload request received. File size: ${file.length} chars, starts with: ${file.substring(0, 30)}`);

      // Use native FormData + fetch (Node 18+) — most reliable for large images.
      // URLSearchParams and JSON both fail with large base64 payloads from Android cameras.
      const form = new FormData();
      form.append('file', file);           // base64 Data URL e.g. data:image/jpeg;base64,...
      form.append('upload_preset', uploadPreset);

      const cloudinaryRes = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        { method: 'POST', body: form }
      );

      const cloudinaryData = await cloudinaryRes.json() as any;
      slog.log(`[Cloudinary] Response status: ${cloudinaryRes.status}`);

      if (!cloudinaryRes.ok) {
        slog.error('[Cloudinary] Upload failed:', cloudinaryData);
        return res.status(cloudinaryRes.status).json({
          error: 'Failed to upload to Cloudinary',
          details: cloudinaryData
        });
      }

      if (!cloudinaryData.secure_url) {
        slog.error('[Cloudinary] No secure_url in response:', cloudinaryData);
        return res.status(500).json({ error: 'Cloudinary returned no secure_url', details: cloudinaryData });
      }

      res.json({ secure_url: cloudinaryData.secure_url });
    } catch (error: any) {
      slog.error("Cloudinary backend proxy upload error:", error.message);
      res.status(500).json({ error: "Failed to upload to Cloudinary", details: error.message });
    }
  });

  // H7 Fix: All map proxy endpoints are now authentication-protected.
  // Without auth, anyone on the internet could freely exhaust your Ola Maps quota.
  // Ola Krutrim Autocomplete API Proxy — results cached in Redis for 2 minutes
  app.get("/api/map/autosuggest", authenticateFirebaseUser, async (req, res) => {
    const { query } = req.query;

    const apiKey = process.env.OLA_MAPS_API_KEY;

    const originalQuery = ((query as string) || '').trim();
    if (!originalQuery) {
      return res.json({ suggestedLocations: [] });
    }

    const cacheKey = `suggest:${originalQuery.toLowerCase()}`;

    // Append "Gujarat" to the input to bias the Ola Maps API results
    let searchInput = originalQuery;
    if (!searchInput.toLowerCase().includes('gujarat')) {
      searchInput = `${searchInput} Gujarat`;
    }

    try {
      const suggestions = await cacheGetOrSet(cacheKey, 120, async () => {
        if (apiKey) {
          try {
            const response = await smartMapFetch(`https://api.olamaps.io/places/v1/autocomplete`, {
              params: {
                input: searchInput,
                api_key: apiKey
              },
              headers: {
                'X-Request-Id': Math.random().toString(36).substring(7)
              },
              timeout: 5000
            });

            let mapped = (response.data.predictions || []).map((item: any) => ({
              id: item.place_id || Math.random().toString(),
              placeName: item.structured_formatting?.main_text || item.description?.split(',')[0] || item.reference || 'Location',
              placeAddress: item.description || '',
              center: item.geometry?.location ? [item.geometry.location.lng, item.geometry.location.lat] : [0, 0],
              type: item.types?.[0] || 'place'
            }));

            // Restrict strictly to Gujarat locations
            mapped = mapped.filter((item: any) => {
              const [lng, lat] = item.center;
              const addressLower = item.placeAddress.toLowerCase();

              if (lat !== 0 || lng !== 0) {
                if (lat >= 20.0 && lat <= 25.0 && lng >= 68.0 && lng <= 75.0) return true;
                if (addressLower.includes('gujarat')) return true;
                return false;
              }
              return true;
            });

            if (mapped.length > 0) return mapped;
          } catch (e: any) {
            console.error(`Ola Autocomplete Error: ${e.message}`);
          }
        }

        // ── Nominatim Fallback ──
        try {
          const osmRes = await axiosIPv4Instance.get(`https://nominatim.openstreetmap.org/search`, {
            params: { q: searchInput, format: 'json', limit: 5, countrycodes: 'in' },
            timeout: 2500
          });

          if (osmRes.data && Array.isArray(osmRes.data)) {
            return osmRes.data.map((item: any) => ({
              id: item.place_id || Math.random().toString(),
              placeName: item.name || 'Location',
              placeAddress: item.display_name || '',
              center: [parseFloat(item.lon), parseFloat(item.lat)],
              type: 'place'
            }));
          }
        } catch (osmError: any) {
          console.error(`OSM Autocomplete Fallback Error: ${osmError.message}`);
        }

        return [];
      });

      // Filter out the old Rashtriya Raksha University location in Meghaninagar, Ahmedabad
      let filteredSuggestions = suggestions;
      if (Array.isArray(suggestions)) {
        filteredSuggestions = suggestions.filter((item: any) => {
          const nameLower = (item.placeName || '').toLowerCase();
          const addressLower = (item.placeAddress || '').toLowerCase();
          
          const isOldRRU = 
            addressLower.includes('meghaninagar') || 
            addressLower.includes('nioh') ||
            (addressLower.includes('camp rd') && (nameLower.includes('raksha') || addressLower.includes('raksha'))) ||
            (addressLower.includes('ahmedabad') && (nameLower.includes('raksha') || nameLower.includes('rru')));
            
          return !isOldRRU;
        });
      }

      // ── Hardcoded RRU Fallback ──
      const searchLower = originalQuery.toLowerCase();
      if (searchLower.includes('rru') || searchLower.includes('rashtriya') || searchLower.includes('raksha') || searchLower.includes('university') || searchLower.includes('lavad')) {
        const hasRRU = filteredSuggestions.some((s: any) => 
          s.placeName.toLowerCase().includes('rashtriya raksha') || 
          s.placeAddress.toLowerCase().includes('rashtriya raksha') ||
          s.placeName.toLowerCase().includes('rru')
        );

        if (!hasRRU) {
          filteredSuggestions.unshift({
            id: 'rru_hardcoded_1',
            placeName: 'Rashtriya Raksha University (RRU)',
            placeAddress: 'Lavad, Dahegam, Gandhinagar, Gujarat 382305',
            center: [72.884999, 23.1544554],
            type: 'university'
          });
        }
      }

      res.json({ suggestedLocations: filteredSuggestions });
    } catch (error: any) {
      console.error(`Autosuggest Error for query "${query}":`, error.message);
      res.json({ suggestedLocations: [] });
    }
  });

  // Function to decode polyline natively
  const decodePolyline = (encoded: string) => {
    let points = [];
    let index = 0, lat = 0, lng = 0;
    while (index < encoded.length) {
      let b, shift = 0, result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      let dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lat += dlat;
      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      let dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lng += dlng;
      points.push([lng / 1e5, lat / 1e5]); // [lng, lat] for geojson format mapping
    }
    return points;
  };

  // Route cache — now powered by Redis (falls back to direct fetch if Redis unavailable)
  // TTL: 5 minutes. Shared across all server instances and restarts.
  app.get("/api/map/route", authenticateFirebaseUser, async (req, res) => {
    const { start, end } = req.query;
    if (!start || !end) return res.status(400).json({ error: "Missing parameters" });

    const startStr = (start as string).split(',').reverse().join(',');
    const endStr = (end as string).split(',').reverse().join(',');
    const cacheKey = `route:${startStr}:${endStr}`;
    const apiKey = process.env.OLA_MAPS_API_KEY;

    try {
      const data = await cacheGetOrSet(cacheKey, 300, async () => {
        // ── Try Ola Maps first ──
        if (apiKey) {
          try {
            const response = await smartMapFetch(`https://api.olamaps.io/routing/v1/directions`, {
              params: { origin: startStr, destination: endStr, api_key: apiKey },
              timeout: 5000
            });
            if (response.data?.routes?.length > 0) {
              const r = response.data.routes[0];
              const leg = r.legs?.[0] || { distance: 0, duration: 0, steps: [] };
              const polylineStr = r.overview_polyline;
              return {
                routes: [{
                  distance: leg.distance || 0,
                  duration: leg.duration || 0,
                  geometry: { coordinates: polylineStr ? decodePolyline(polylineStr) : [] },
                  legs: [{
                    steps: (leg.steps || []).map((s: any) => ({
                      distance: s.distance,
                      duration: s.duration,
                      name: s.instructions || 'road'
                    }))
                  }]
                }]
              };
            }
          } catch (olaErr: any) {
            console.warn(`[Route] Ola Maps failed (${olaErr.response?.status}), trying OSRM...`);
          }
        }

        // ── Fallback to OSRM for rural/unmapped areas ──
        const roundCoord = (coordStr: string) => coordStr.split(',').map(n => parseFloat(n).toFixed(4)).join(',');
        const roundedStart = roundCoord(start as string);
        const roundedEnd = roundCoord(end as string);
        const osrmServers = [
          'https://router.project-osrm.org/route/v1/driving',
          'https://routing.openstreetmap.de/routed-car/route/v1/driving'
        ];
        for (const baseUrl of osrmServers) {
          try {
            const osrmRes = await axiosIPv4Instance.get(`${baseUrl}/${roundedStart};${roundedEnd}`, {
              params: { overview: 'full', geometries: 'geojson', steps: true },
              timeout: 5000
            });
            if (osrmRes.data?.routes?.length > 0) return osrmRes.data;
          } catch (_) { /* try next */ }
        }
        throw new Error('All routing sources failed');
      });

      return res.json(data);
    } catch (error: any) {
      res.status(503).json({ error: "Routing server failed", fallback: true });
    }
  });

  app.get("/api/map/distance_matrix", authenticateFirebaseUser, async (req, res) => {
    const { start, end } = req.query;
    if (!start || !end) return res.status(400).json({ error: "Missing coordinates" });

    const startStr = (start as string).split(',').reverse().join(',');
    const endStr = (end as string).split(',').reverse().join(',');
    const apiKey = process.env.OLA_MAPS_API_KEY;

    try {
      if (apiKey) {
        try {
          const response = await smartMapFetch(`https://api.olamaps.io/routing/v1/distanceMatrix`, {
            params: {
              origins: startStr,
              destinations: endStr,
              api_key: apiKey
            },
            timeout: 5000
          });

          if (response.data && response.data.rows && response.data.rows[0].elements[0].status === "OK") {
            const el = response.data.rows[0].elements[0];
            return res.json({
              distances: [[0, el.distance.value || el.distance || 0]],
              durations: [[0, el.duration.value || el.duration || 0]]
            });
          }
        } catch (e: any) {
          console.error(`Ola Matrix Error: ${e.message}`);
        }
      }

      // ── OSRM Fallback via /route endpoint ──
      const roundCoordStr = (coordStr: string) => {
        const [lat, lng] = coordStr.split(',').map(n => parseFloat(n).toFixed(6));
        return `${lng},${lat}`;
      };

      const roundedStart = roundCoordStr(start as string);
      const roundedEnd = roundCoordStr(end as string);

      const osrmServers = [
        'https://router.project-osrm.org/route/v1/driving',
        'https://routing.openstreetmap.de/routed-car/route/v1/driving'
      ];

      for (const baseUrl of osrmServers) {
        try {
          const osrmRes = await axiosIPv4Instance.get(`${baseUrl}/${roundedStart};${roundedEnd}`, {
            params: { overview: 'false' },
            timeout: 5000
          });
          if (osrmRes.data && osrmRes.data.routes && osrmRes.data.routes[0]) {
            const route = osrmRes.data.routes[0];
            return res.json({
              distances: [[0, route.distance]],
              durations: [[0, route.duration]]
            });
          }
        } catch (e: any) {
          console.error(`OSRM Fallback Error: ${e.message}`);
          continue;
        }
      }
    } catch (error: any) {
      console.error(`Distance matrix error: ${error.message}`);
    }

    res.status(503).json({ error: "Distance matrix failed" });
  });

  // ── Secure Participant Phone Lookup ─────────────────────────────────────────
  // Returns a co-participant's phone number ONLY after verifying both parties
  // belong to the same ride. Phone numbers are never stored in Firestore —
  // they live exclusively in /users/{uid} and are served only to verified
  // ride participants via this endpoint.
  //
  // Security guarantees:
  //   1. Requester must be authenticated (Firebase ID token)
  //   2. Requester must be a participant of rideId (riderId / driverId / joinedRiders / passengers)
  //   3. Target must also be a participant of the same ride
  //   4. Rate-limited (uses apiLimiter — 200 req / 15 min per IP)
  // ───────────────────────────────────────────────────────────────────────────
  const phoneLookupLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 20,             // Max 20 phone lookups per minute per IP
    message: { error: 'Too many phone lookup requests. Please slow down.' }
  });

  app.post('/api/get-participant-phone', authenticateFirebaseUser, phoneLookupLimiter, async (req, res) => {
    if (!db) return res.status(503).json({ error: 'Database unavailable' });

    const requesterId: string = (req as any).user.uid;
    const { rideId, targetUserId } = req.body;

    // Input validation
    if (!rideId || typeof rideId !== 'string' || rideId.length > 128) {
      return res.status(400).json({ error: 'Invalid rideId' });
    }
    if (!targetUserId || typeof targetUserId !== 'string' || targetUserId.length > 128) {
      return res.status(400).json({ error: 'Invalid targetUserId' });
    }
    if (requesterId === targetUserId) {
      return res.status(400).json({ error: 'Cannot look up your own phone number' });
    }

    try {
      // 1. Fetch the ride document
      const rideDoc = await db.collection('rides').doc(rideId).get();
      if (!rideDoc.exists) {
        return res.status(404).json({ error: 'Ride not found' });
      }

      const ride = rideDoc.data()!;

      // 2. Build the set of all valid participants for this ride
      const participants: Set<string> = new Set();
      if (ride.riderId) participants.add(ride.riderId);
      if (ride.driverId) participants.add(ride.driverId);
      if (Array.isArray(ride.joinedRiders)) ride.joinedRiders.forEach((uid: string) => participants.add(uid));
      if (Array.isArray(ride.passengers)) ride.passengers.forEach((uid: string) => participants.add(uid));

      // 3. Verify requester is a participant
      if (!participants.has(requesterId)) {
        slog.warn(`[PhoneLookup] Requester ${requesterId} is not a participant of ride ${rideId}`);
        return res.status(403).json({ error: 'You are not a participant of this ride' });
      }

      // 4. Verify target is also a participant of the SAME ride
      if (!participants.has(targetUserId)) {
        slog.warn(`[PhoneLookup] Target ${targetUserId} is not a participant of ride ${rideId}`);
        return res.status(403).json({ error: 'Target user is not a participant of this ride' });
      }

      // 5. Only expose the phone number — nothing else from the user doc
      const targetDoc = await db.collection('users').doc(targetUserId).get();
      if (!targetDoc.exists) {
        return res.status(404).json({ error: 'Target user not found' });
      }

      const targetData = targetDoc.data()!;
      const phone: string = targetData.phoneNumber || targetData.phone || '';

      if (!phone) {
        return res.status(200).json({ phone: null, message: 'User has not registered a phone number' });
      }

      slog.log(`[PhoneLookup] Requester ${requesterId} fetched phone for ${targetUserId} in ride ${rideId}`);
      return res.json({ phone });

    } catch (err: any) {
      slog.error('[PhoneLookup] Error:', err.message);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ── Secure Driver Onboarding Endpoints ──
  app.post("/api/verify-driver-code", apiLimiter, async (req, res) => {
    try {
      const { code } = req.body;
      const expectedCode = process.env.DRIVER_ACCESS_CODE || '1234';
      if (code === expectedCode) {
        res.json({ valid: true });
      } else {
        res.status(400).json({ valid: false, error: "Invalid driver access code" });
      }
    } catch (error: any) {
      slog.error("Driver code verification failed:", error);
      res.status(500).json({ error: "Verification failed" });
    }
  });

  app.post("/api/upgrade-to-driver", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const { code } = req.body;
      const expectedCode = process.env.DRIVER_ACCESS_CODE || '1234';
      if (code !== expectedCode) {
        return res.status(400).json({ error: "Invalid driver access code" });
      }
      
      const uid = (req as any).user.uid;
      if (!uid || !db) return res.status(503).json({ error: "Database not ready" });

      await db.collection("users").doc(uid).set({
        role: 'driver',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      res.json({ success: true });
    } catch (error: any) {
      slog.error("Driver upgrade failed:", error);
      res.status(500).json({ error: "Upgrade failed" });
    }
  });

  app.post("/api/onboard-driver", authenticateFirebaseUser, apiLimiter, async (req, res) => {
    try {
      const uid = (req as any).user.uid;
      if (!uid || !db) return res.status(503).json({ error: "Database not ready" });

      const driverData = req.body;
      if (!driverData || !driverData.licenseNo) {
         return res.status(400).json({ error: "Invalid driver data" });
      }
      
      driverData.uid = uid;
      driverData.createdAt = admin.firestore.FieldValue.serverTimestamp();
      
      const batch = db.batch();
      batch.set(db.collection("drivers").doc(uid), driverData);
      batch.set(db.collection("users").doc(uid), {
        role: 'driver',
        photoURL: driverData.profilePhoto || null,
        language: driverData.language || 'en'
      }, { merge: true });
      
      await batch.commit();

      res.json({ success: true });
    } catch (error: any) {
      slog.error("Driver onboarding failed:", error);
      res.status(500).json({ error: "Onboarding failed" });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CampusMobility Server running on port ${PORT}`);
  });
}

startServer();
