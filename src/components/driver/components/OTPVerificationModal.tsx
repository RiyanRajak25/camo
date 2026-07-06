import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface OTPVerificationModalProps {
  showOTPModal: boolean;
  otpInput: string;
  setOtpInput: (val: string) => void;
  otpError: boolean;
  setOtpError: (err: boolean) => void;
  isVerifying: boolean;
  handleVerifyOTP: () => Promise<boolean>;
  setShowOTPModal: (show: boolean) => void;
}

export const OTPVerificationModal: React.FC<OTPVerificationModalProps> = ({
  showOTPModal,
  otpInput,
  setOtpInput,
  otpError,
  setOtpError,
  isVerifying,
  handleVerifyOTP,
  setShowOTPModal,
}) => {
  if (!showOTPModal) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-zinc-950/80 flex items-center justify-center p-6 backdrop-blur-sm">
      {/* Style block for modal textures */}
      <style>{`
        .otp-modal-card-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.075'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f9fafb 100%);
        }

        .btn-start-textured {
          background-color: #16a34a; /* solid normal green */
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.075'/%3E%3C/svg%3E");
        }

        .btn-cancel-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E");
        }
      `}</style>

      <div className="otp-modal-card-textured rounded-xl p-6 max-w-sm w-full text-center shadow-[0_20px_50px_rgba(0,0,0,0.3)] border-2 border-zinc-400 space-y-6 relative overflow-hidden">
        {/* Top green accent line */}
        <div className="absolute top-0 inset-x-0 h-1 bg-green-600" />

        <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto border-2 border-green-200 shadow-inner">
          <ShieldCheck className="text-green-700" size={32} />
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-black tracking-tight text-zinc-950 uppercase">Verify Ride OTP</h2>
          <p className="text-zinc-500 text-xs font-bold leading-relaxed font-sans mt-1">
            Ask the rider for their 4-digit permanent ride OTP to start the trip.
          </p>
        </div>

        <div className="space-y-2">
          <input
            type="text"
            maxLength={4}
            value={otpInput}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '');
              setOtpInput(val);
              setOtpError(false);
            }}
            placeholder="0 0 0 0"
            className={`w-full bg-zinc-50 border-2 ${
              otpError ? 'border-red-500' : 'border-zinc-300'
            } rounded-lg py-4 text-center text-2xl font-bold tracking-[0.5em] focus:outline-none focus:border-green-600 transition-all`}
          />
          {otpError && (
            <p className="text-red-600 text-[10px] font-black uppercase tracking-widest mt-1">
              Invalid OTP. Please try again.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <button
            onClick={handleVerifyOTP}
            disabled={isVerifying || otpInput.length !== 4}
            className="w-full btn-start-textured text-white py-4 rounded-lg font-black text-xs uppercase tracking-widest border border-green-700 shadow-md shadow-green-100/50 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
          >
            {isVerifying ? 'VERIFYING...' : 'START TRIP'}
          </button>
          <button
            onClick={() => {
              setShowOTPModal(false);
              setOtpInput('');
              setOtpError(false);
            }}
            className="w-full btn-cancel-textured text-zinc-650 py-3 rounded-lg font-black text-xs uppercase tracking-widest hover:border-zinc-400 border border-zinc-350 shadow-sm transition-all active:scale-95"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
