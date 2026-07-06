import React from 'react';
import { CheckCircle } from 'lucide-react';

interface PaymentSuccessModalProps {
  paymentPrompt: any;
  currentTrip: any;
  setPaymentPrompt: (prompt: any) => void;
  finishTrip: (id: string) => void;
}

export const PaymentSuccessModal: React.FC<PaymentSuccessModalProps> = ({
  paymentPrompt,
  currentTrip,
  setPaymentPrompt,
  finishTrip,
}) => {
  if (!paymentPrompt) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-zinc-950/80 flex items-center justify-center p-6">
      <div className="bg-white rounded-lg p-6 max-w-sm w-full text-center shadow-sm border border-zinc-200 space-y-6">
        <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto border border-green-200">
          <CheckCircle className="text-green-600" size={32} />
        </div>
        <h2 className="text-2xl font-bold text-zinc-950">Payment Successful</h2>
        <p className="text-zinc-650 font-medium">
          User has paid <strong className="ml-1 px-2 py-1 bg-green-50 text-green-800 border border-green-200/50 rounded text-sm uppercase">ONLINE</strong>
        </p>
        <div className="pt-2">
          <button
            onClick={() => {
              const tripId = currentTrip?.id;
              setPaymentPrompt(null);
              if (tripId) finishTrip(tripId);
            }}
            className="w-full bg-green-600 text-white py-3 rounded-lg font-bold text-sm uppercase tracking-widest hover:bg-green-700 transition-none shadow-sm"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
