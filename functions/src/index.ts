import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import Razorpay from "razorpay";

admin.initializeApp();

const razorpay = new Razorpay({
  key_id: process.env.VITE_RAZORPAY_KEY_ID || "rzp_test_T4vhRczd7jXTbC",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "9bsi3NHBxmufmY0Xe5IkfEV8",
});

export const autoRefundSecurityDeposit = functions.pubsub.schedule("every 1 minutes").onRun(async (context) => {
  const db = admin.firestore();
  const now = admin.firestore.Timestamp.now().toMillis();
  const timeoutMs = 10 * 60 * 1000; // 10 minutes

  try {
    const snapshot = await db.collection("rides")
      .where("status", "==", "searching")
      .get();

    // We can't batch user updates easily if multiple rides are from the same user, but it's rare.
    // For simplicity, we process each ride sequentially for the user data read/write.
    for (const doc of snapshot.docs) {
      const data = doc.data();
      const createdAt = data.createdAt?.toMillis();

      if (createdAt && (now - createdAt) > timeoutMs) {
        console.log(`Ride ${doc.id} timed out. Processing...`);

        let requiresManualRefund = false;
        let refundProcessed = false;

        if (data.depositPaymentId && data.depositAmount) {
          const riderId = data.riderId;
          
          if (riderId) {
            const userRef = db.collection("users").doc(riderId);
            const userDoc = await userRef.get();
            
            if (userDoc.exists) {
              const userData = userDoc.data();
              const refundStats = userData?.refundStats || { count: 0, weekStartDate: now };
              
              // Check if a week has passed (7 days = 604800000 ms)
              if (now - refundStats.weekStartDate > 7 * 24 * 60 * 60 * 1000) {
                refundStats.count = 0;
                refundStats.weekStartDate = now;
              }

              if (refundStats.count >= 3) {
                console.log(`User ${riderId} reached weekly refund limit. Flagging ride ${doc.id} for manual review.`);
                requiresManualRefund = true;
              } else {
                // Process Razorpay refund
                try {
                  await razorpay.payments.refund(data.depositPaymentId, {
                    amount: Math.round(data.depositAmount * 100), // in paise
                    speed: "optimum",
                    notes: { reason: "timeout_no_driver", rideId: doc.id }
                  });
                  
                  console.log(`Refunded payment ${data.depositPaymentId} for ride ${doc.id}`);
                  refundProcessed = true;
                  refundStats.count += 1;
                  
                  await userRef.update({ refundStats });
                } catch (err: any) {
                  console.error(`Refund failed for ride ${doc.id}:`, err);
                  requiresManualRefund = true; // Flag for manual if API fails
                }
              }
            } else {
              requiresManualRefund = true; // User missing, needs manual review
            }
          } else {
            requiresManualRefund = true; // Rider ID missing
          }
        }

        await doc.ref.update({
          status: "cancelled",
          cancelReason: "timeout",
          depositRefunded: refundProcessed,
          requiresManualRefund: requiresManualRefund,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }
  } catch (error) {
    console.error("Error in autoRefundSecurityDeposit:", error);
  }
});
