import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../../firebase';
import { doc, updateDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';

interface FeedbackModalProps {
  isOpen: boolean;
  ride: any;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function FeedbackModal({ isOpen, ride, onClose, onSuccess }: FeedbackModalProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Basic XSS sanitization (converting < and > to HTML entities)
  const sanitizeText = (text: string) => {
    return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };

  const handleSubmit = async () => {
    if (!ride || !ride.id) return;
    setIsSubmitting(true);
    
    try {
      const sanitizedComment = sanitizeText(comment.trim());
      
      // Update the rides document
      await updateDoc(doc(db, 'rides', ride.id), {
        isRated: true,
        rating: rating,
        feedback: sanitizedComment,
        ratedAt: serverTimestamp()
      });

      // Create an entry in rideFeedbacks collection
      await addDoc(collection(db, 'rideFeedbacks'), {
        rideId: ride.id,
        riderId: ride.riderId || '',
        driverId: ride.driverId || '',
        riderName: ride.riderName || 'Rider',
        driverName: ride.driverName || 'Driver',
        rating: rating,
        comment: sanitizedComment,
        createdAt: serverTimestamp()
      });

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (error) {
      console.error('Error submitting feedback:', error);
      alert('Failed to submit feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="bg-zinc-900 border border-emerald-500/30 rounded-3xl p-8 max-w-sm w-full text-center"
          >
            <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
              <Star className="w-10 h-10 text-emerald-500 fill-emerald-500" />
            </div>

            <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">How was your ride?</h2>
            <p className="text-zinc-400 text-sm mb-6">Rate your experience</p>

            <div className="flex justify-center gap-2 mb-6">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  className="p-1 hover:scale-110 active:scale-95 transition-transform"
                >
                  <Star
                    size={32}
                    className={star <= rating ? 'text-amber-500 fill-amber-500' : 'text-zinc-600'}
                  />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 500))} // 500 chars limit
              placeholder="Write your review... (optional, max 500 chars)"
              className="w-full bg-black border border-white/10 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 mb-2 resize-none h-24"
            />
            <div className="text-right text-[10px] text-zinc-500 mb-6 pr-2">
              {comment.length}/500
            </div>

            <div className="space-y-3">
              <button
                onClick={handleSubmit}
                disabled={rating === 0 || isSubmitting}
                className="w-full bg-emerald-500 text-black py-4 rounded-2xl font-black text-sm premium-button disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
              <button
                onClick={onClose}
                disabled={isSubmitting}
                className="w-full bg-zinc-800 text-zinc-300 py-3.5 rounded-2xl font-bold text-sm hover:bg-zinc-700 transition-colors disabled:opacity-50"
              >
                Skip
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
