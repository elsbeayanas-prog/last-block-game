import { Map, Settings, Shield, Play } from 'lucide-react';
import type { SaveData } from '../game/types';

interface TitleScreenProps {
  save: SaveData;
  onPlay: () => void;
  onOpenDistricts: () => void;
  onOpenUpgrades: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  save,
  onPlay,
  onOpenDistricts,
  onOpenUpgrades,
  onOpenSettings,
}: TitleScreenProps) {
  const totalStars = Object.values(save.progress).reduce((acc, p) => acc + p.stars, 0);
  const completedCount = Object.values(save.progress).filter((p) => p.completed).length;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Asymmetric left negative-space contrast scrim keeping right 60% clear for the live 3D Hero & Old Quarter */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(11,17,30,0.92) 0%, rgba(11,17,30,0.72) 38%, rgba(11,17,30,0.12) 72%, rgba(11,17,30,0.22) 100%)',
        }}
      />

      {/* Top quiet unboxed progress readout */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-7">
        <div className="flex items-center gap-3 text-xs sm:text-sm font-semibold text-slate-300 tracking-wide">
          <span className="text-amber-300 font-bold tabular-nums">{save.coins} Coins</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="tabular-nums">{totalStars} / 18 Stars</span>
          <span aria-hidden="true" className="text-slate-500 hidden sm:inline">·</span>
          <span className="hidden sm:inline tabular-nums">{completedCount} / 6 Cleared</span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#141f33]/90 border border-white/15 text-slate-100 hover:bg-[#1e2d47] active:scale-95 transition-transform text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings className="w-4 h-4 text-teal-300" />
          <span>Settings</span>
        </button>
      </div>

      {/* Main Left-Aligned Title Emblem + Primary CTA */}
      <div className="relative z-10 px-5 sm:px-10 my-auto max-w-lg">
        {/* Custom Inline SVG Graffiti-Action Logo Lockup matching LAST BLOCK poster */}
        <div className="mb-3">
          <svg
            viewBox="0 0 400 182"
            className="w-full max-w-[330px] sm:max-w-[395px] h-auto drop-shadow-[0_10px_22px_rgba(0,0,0,0.7)]"
            role="img"
            aria-label="LAST BLOCK"
          >
            <defs>
              <linearGradient id="blockGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF08A" />
                <stop offset="48%" stopColor="#FFB703" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
              <linearGradient id="lastWhite" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
            </defs>

            {/* Dynamic action speed slashes framing lettering */}
            <polygon points="14,142 384,116 372,148 6,162" fill="#DC2626" opacity="0.92" />
            <polygon points="32,162 356,144 346,156 24,170" fill="#14B8A6" opacity="0.95" />

            {/* LAST wordmark */}
            <text
              x="26"
              y="72"
              transform="rotate(-5 26 72)"
              fontFamily="Barlow Condensed, Impact, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="76"
              letterSpacing="5"
              fill="url(#lastWhite)"
              stroke="#0B111E"
              strokeWidth="10"
              paintOrder="stroke fill"
            >
              LAST
            </text>

            {/* BLOCK wordmark */}
            <text
              x="14"
              y="148"
              transform="rotate(-4 14 148)"
              fontFamily="Barlow Condensed, Impact, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="110"
              letterSpacing="3"
              fill="url(#blockGold)"
              stroke="#0B111E"
              strokeWidth="14"
              paintOrder="stroke fill"
            >
              BLOCK
            </text>
          </svg>
        </div>

        <p className="font-display italic font-extrabold text-lg sm:text-2xl tracking-wider text-amber-300 comic-stroke-sm mb-6">
          FIGHT. SURVIVE. TAKE BACK THE CITY.
        </p>

        {/* Primary Action + 2 Compact Secondary Menu Buttons (<= 3 primary stack items) */}
        <div className="pointer-events-auto flex flex-col gap-3 max-w-[300px]">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlay();
            }}
            className="group flex items-center justify-center gap-3 w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] font-display font-black text-2xl tracking-wider shadow-[0_6px_0_#b45309,0_12px_28px_rgba(0,0,0,0.5)] active:translate-y-1 active:shadow-[0_2px_0_#b45309] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-6 h-6 fill-[#111827]" />
            <span>PLAY CAMPAIGN</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenDistricts}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#162338]/95 hover:bg-[#1f314d] border border-white/15 text-white font-bold text-sm shadow-[0_4px_0_#0a101d] active:translate-y-0.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Map className="w-4 h-4 text-teal-300" />
              <span>Districts</span>
            </button>

            <button
              type="button"
              onClick={onOpenUpgrades}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#162338]/95 hover:bg-[#1f314d] border border-white/15 text-white font-bold text-sm shadow-[0_4px_0_#0a101d] active:translate-y-0.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-4 h-4 text-amber-300" />
              <span>Upgrades</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom flat borderless control hint */}
      <div className="relative z-10 px-5 sm:px-8 pb-4 sm:pb-5 flex items-center justify-between text-[11px] sm:text-xs font-medium text-slate-300/90">
        <span className="truncate">
          WASD / Arrows Move · Space Attack · Shift Dodge · E Special · F Weapon · Esc Pause
        </span>
      </div>
    </div>
  );
}
