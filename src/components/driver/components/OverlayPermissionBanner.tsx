import React from 'react';
import { Layers, X } from 'lucide-react';

interface OverlayPermissionBannerProps {
  showOverlayBanner: boolean;
  handleRequestOverlayPermission: () => void;
  dismissOverlayBanner: () => void;
}

export const OverlayPermissionBanner: React.FC<OverlayPermissionBannerProps> = ({
  showOverlayBanner,
  handleRequestOverlayPermission,
  dismissOverlayBanner,
}) => {
  if (!showOverlayBanner) return null;

  return (
    <div className="absolute top-0 left-0 right-0 z-[60] mx-4 mt-[env(safe-area-inset-top,0px)] mt-2">
      <div className="bg-zinc-950 text-white rounded-lg px-4 py-3 flex items-center gap-3 shadow border border-zinc-800">
        <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center shrink-0 border border-zinc-800">
          <Layers size={16} className="text-zinc-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-green-500">Ride Alerts</p>
          <p className="text-[11px] text-zinc-450 font-medium leading-tight mt-0.5">
            Enable &quot;Display over other apps&quot; to see ride requests while using other apps.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleRequestOverlayPermission}
            className="bg-green-600 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-lg hover:bg-green-700 transition-none shadow-sm"
          >
            Enable
          </button>
          <button
            onClick={dismissOverlayBanner}
            className="p-1.5 hover:bg-zinc-900 rounded-lg transition-none"
          >
            <X size={14} className="text-zinc-550" />
          </button>
        </div>
      </div>
    </div>
  );
};
