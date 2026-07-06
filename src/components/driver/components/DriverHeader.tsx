import React from 'react';
import { Power, Languages } from 'lucide-react';

interface DriverHeaderProps {
  profile: any;
  driverProfile: any;
  language: 'en' | 'hi' | 'gu';
  isOnline: boolean;
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  handleLanguageChange: (lang: 'en' | 'hi' | 'gu') => void;
  navigate: (path: string) => void;
  t: any;
  onToggleOnline?: () => void;
}

export const DriverHeader: React.FC<DriverHeaderProps> = ({
  profile,
  driverProfile,
  language,
  isOnline,
  showLangMenu,
  setShowLangMenu,
  handleLanguageChange,
  navigate,
  t,
  onToggleOnline,
}) => {
  return (
    <div className="absolute top-0 left-0 right-0 z-30 px-3 py-3 sm:px-6 pt-[calc(var(--sat,env(safe-area-inset-top,0px))+0.75rem)] flex items-center justify-between bg-white border-b border-zinc-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] rounded-none">
      {/* Style block for header button textures */}
      <style>{`
        .btn-header-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.04'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f7f7f9 100%);
        }

        .btn-online-textured {
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.055'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #10b981 0%, #059669 100%);
        }

        .btn-offline-textured {
          background-color: #ffffff;
          background-image: 
            url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.04'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #ffffff 0%, #f3f4f6 100%);
        }
      `}</style>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
        <button 
          onClick={() => navigate('/profile')}
          className="w-10 h-10 sm:w-12 sm:h-12 btn-header-textured rounded-lg border border-zinc-350 overflow-hidden shadow-sm shrink-0 active:scale-95 transition-all"
          title="View and Edit Profile"
        >
          <img 
            src={profile?.photoURL || "https://api.dicebear.com/7.x/avataaars/svg?seed=driver"} 
            alt="Profile" 
            className="w-full h-full object-cover" 
          />
        </button>
        <div className="min-w-0">
          <h2 className="tracking-tight text-zinc-900 truncate flex items-center gap-1.5">
            <span className="hidden xs:inline font-extrabold text-sm sm:text-base">
              Campus<span className="text-green-600 font-bold">Mobility</span>
            </span>
            <span className="xs:hidden font-extrabold text-sm">
              Ca<span className="text-green-600">Mo</span>
            </span>
            <span className="text-green-700 font-bold text-[9px] sm:text-xs tracking-wider border border-green-500/30 px-1.5 py-0.5 rounded-full bg-green-50/50 shrink-0 uppercase">
              {t.driver}
            </span>
          </h2>
        </div>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-1">
        <div className="relative shrink-0">
          <button
            onClick={() => setShowLangMenu(!showLangMenu)}
            className="p-2 btn-header-textured border border-zinc-350 rounded-lg text-zinc-700 hover:border-zinc-400 active:scale-95 transition-all shadow-sm"
          >
            <Languages size={16} />
          </button>
          {showLangMenu && (
            <div className="absolute right-0 mt-2 w-40 bg-white border border-zinc-200 rounded-lg shadow-lg z-50 overflow-hidden">
              <button 
                onClick={() => handleLanguageChange('en')} 
                className={`w-full px-3 py-2 text-left text-xs sm:text-sm font-bold hover:bg-zinc-50 transition-all ${language === 'en' ? 'text-green-600 bg-green-50/30' : 'text-zinc-700'}`}
              >
                English
              </button>
              <button 
                onClick={() => handleLanguageChange('hi')} 
                className={`w-full px-3 py-2 text-left text-xs sm:text-sm font-bold hover:bg-zinc-50 transition-all ${language === 'hi' ? 'text-green-600 bg-green-50/30' : 'text-zinc-700'}`}
              >
                हिन्दी
              </button>
              <button 
                onClick={() => handleLanguageChange('gu')} 
                className={`w-full px-3 py-2 text-left text-xs sm:text-sm font-bold hover:bg-zinc-50 transition-all ${language === 'gu' ? 'text-green-600 bg-green-50/30' : 'text-zinc-700'}`}
              >
                ગુજરાતી
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onToggleOnline}
          disabled={driverProfile && !driverProfile.documents?.verified}
          className={`flex items-center gap-1.5 px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg font-bold transition-all text-xs border shrink-0 active:scale-95 ${
            isOnline
              ? 'btn-online-textured text-white border-green-700 shadow-md shadow-green-100/50'
              : driverProfile && !driverProfile.documents?.verified
                ? 'bg-zinc-50 text-zinc-300 border-zinc-200 opacity-50 cursor-not-allowed'
                : 'btn-offline-textured text-zinc-650 border-zinc-350 shadow-sm'
          }`}
        >
          <Power size={13} className={isOnline ? "animate-pulse" : ""} />
          <span>{isOnline ? t.online : t.offline}</span>
        </button>
      </div>
    </div>
  );
};
