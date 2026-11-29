import { useEffect, useRef, useState } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  sfxEnabled: boolean;
  touchControlsMode: 'auto' | 'always' | 'hidden';
  onJoystickMove: (x: number, y: number) => void;
  onAttack: () => void;
  onDodge: () => void;
  onSpecial: () => void;
  onWeapon: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onDismissDialogue: () => void;
}

export function GameHud({
  hud,
  sfxEnabled,
  touchControlsMode,
  onJoystickMove,
  onAttack,
  onDodge,
  onSpecial,
  onWeapon,
  onPause,
  onToggleMute,
  onDismissDialogue,
}: GameHudProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [ghostHpPct, setGhostHpPct] = useState(100);
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  const stickRef = useRef<HTMLDivElement | null>(null);
  const nubRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const energyPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));

  // Delayed trailing damage ghost bar
  useEffect(() => {
    const id = window.setTimeout(() => setGhostHpPct(hpPct), 260);
    return () => window.clearTimeout(id);
  }, [hpPct]);

  useEffect(() => {
    const check = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchViewport(hasTouch || window.innerWidth <= 1024);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const showTouchControls =
    touchControlsMode === 'always' || (touchControlsMode === 'auto' && isTouchViewport);

  // Virtual Joystick Pointer Handlers
  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (nubRef.current) {
      nubRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    stickPointerId.current = null;
    if (nubRef.current) {
      nubRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    onJoystickMove(0, 0);
  };

  const isLowHp = hpPct <= 28;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Subtle critical-HP red edge vignette */}
      {isLowHp && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.55)',
          }}
        />
      )}

      {/* TOP BAR CLUSTERS (<= 15% height, zero backdrop-blur) */}
      <div className="relative flex items-start justify-between gap-2 px-3 sm:px-5 pt-3 sm:pt-4">
        {/* Top-Left: Hero Portrait Medallion + Vitality & Special Energy Bars */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full border-[3px] border-amber-400 bg-[#142236] overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.6)] shrink-0">
            {!heroImgFailed ? (
              <img
                src="/assets/aistudio/hero-photo-reference_9e064fd5.jpg"
                alt="Hero Portrait"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
                style={{ objectPosition: '50% 35%', transform: 'scale(1.2)' }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-teal-700 font-display font-black text-xl text-white">
                LB
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5 min-w-[140px] sm:min-w-[195px]">
            {/* HP Bar with trailing damage ghost */}
            <div>
              <div className="flex items-baseline justify-between mb-0.5">
                <span className="font-display font-extrabold text-xs sm:text-sm tracking-wider text-white comic-stroke-sm">
                  {hud.levelName.toUpperCase()}
                </span>
                <span
                  data-testid="hud-hp"
                  className="font-display font-black text-xs sm:text-sm text-emerald-300 tabular-nums comic-stroke-sm"
                >
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="relative h-3.5 sm:h-4 rounded-md bg-[#0b1220] border-2 border-[#1f2937] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.5)]">
                <div
                  className="absolute inset-y-0 left-0 bg-white/80 transition-all duration-300"
                  style={{ width: `${ghostHpPct}%` }}
                />
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                    isLowHp ? 'bg-red-500' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Special Energy Bar */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 h-2.5 rounded-sm bg-[#0b1220] border border-[#1f2937] overflow-hidden">
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                    hud.specialReady ? 'bg-cyan-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${energyPct}%` }}
                />
              </div>
              <span className="font-display font-bold text-[11px] tracking-wide text-cyan-200 comic-stroke-sm whitespace-nowrap">
                {hud.specialReady ? 'SPECIAL READY' : `${hud.energy}%`}
              </span>
            </div>

            {/* Active Weapon / Counter Cue */}
            {(hud.weapon !== 'none' || hud.counterWindow) && (
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide">
                {hud.weapon !== 'none' && (
                  <span className="text-amber-300 comic-stroke-sm">
                    {hud.weapon === 'bat' ? 'BAT' : 'PIPE'} ×{hud.weaponUses}
                  </span>
                )}
                {hud.counterWindow && (
                  <span className="text-teal-300 comic-stroke-sm">COUNTER READY!</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: Mission Objective / Boss HP Bar / Chase Distance */}
        <div className="hidden md:flex flex-col items-center max-w-[360px] flex-1 pt-0.5">
          {hud.bossActive ? (
            <div className="w-full bg-[#101829]/92 border-2 border-red-500/80 rounded-lg px-3 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 text-red-400 fill-current" aria-hidden="true">
                    <path d="M12 2a8 8 0 0 0-8 8c0 2.9 1.6 5.4 4 6.8V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-3.2c2.4-1.4 4-3.9 4-6.8a8 8 0 0 0-8-8Zm-3 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
                  </svg>
                  <span className="font-display font-black text-base tracking-wider text-white">
                    {hud.bossName}
                  </span>
                </div>
                <span className="font-display font-bold text-xs text-amber-300 tracking-wide">
                  {hud.bossPhase >= 2 ? 'PHASE 2 · ENRAGED' : hud.bossTitle.toUpperCase()}
                </span>
              </div>
              <div className="h-3 rounded bg-[#090d16] border border-red-950 overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all duration-100"
                  style={{ width: `${bossPct}%` }}
                />
              </div>
            </div>
          ) : hud.mode === 'chase' ? (
            <div className="w-full max-w-[290px] bg-[#101829]/90 border border-white/15 rounded-lg px-3 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
              <div className="flex items-center justify-between gap-3 text-xs font-bold mb-1 whitespace-nowrap">
                <span className="text-amber-300 tracking-wide">{hud.objectiveText}</span>
                <span className="text-cyan-300 tabular-nums shrink-0">{hud.chaseSpeedKmh} KM/H</span>
              </div>
              <div className="h-2.5 rounded bg-[#090d16] overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-100"
                  style={{ width: `${Math.min(100, Math.round(hud.chaseProgress * 100))}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="px-3.5 py-1 rounded-md bg-[#0f172a]/85 border border-white/15 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
              <span
                data-testid="hud-objective"
                className="font-display font-extrabold text-sm tracking-wider text-slate-100"
              >
                {hud.objectiveText}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Gold Coins + Compact Utility Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#101829]/90 border border-amber-400/40 shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#FBBF24" stroke="#92400E" strokeWidth="2" />
              <circle cx="12" cy="12" r="6" fill="none" stroke="#FEF08A" strokeWidth="1.5" />
            </svg>
            <span
              data-testid="hud-coins"
              className="font-display font-black text-lg sm:text-xl leading-none text-amber-300 tabular-nums"
            >
              {hud.coins}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={sfxEnabled ? 'Mute Audio' : 'Unmute Audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#101829]/92 border border-white/20 hover:bg-[#1c2a42] text-white flex items-center justify-center shadow-[0_4px_10px_rgba(0,0,0,0.45)] active:scale-95 transition-transform cursor-pointer"
          >
            {sfxEnabled ? <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" /> : <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#101829]/92 border border-white/20 hover:bg-[#1c2a42] text-white flex items-center justify-center shadow-[0_4px_10px_rgba(0,0,0,0.45)] active:scale-95 transition-transform cursor-pointer"
          >
            <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Compact Mobile Objective / Boss Strip (visible on small screens) */}
      <div className="md:hidden px-3 mt-1.5 flex justify-center">
        {hud.bossActive ? (
          <div className="w-full max-w-[300px] bg-[#101829]/92 border border-red-500/80 rounded-md px-2.5 py-1">
            <div className="flex justify-between text-[11px] font-display font-black tracking-wide mb-0.5">
              <span className="text-white">{hud.bossName}</span>
              <span className="text-amber-300">{hud.bossPhase >= 2 ? 'PHASE 2' : 'BOSS'}</span>
            </div>
            <div className="h-2 rounded bg-[#090d16] overflow-hidden">
              <div className="h-full bg-red-500" style={{ width: `${bossPct}%` }} />
            </div>
          </div>
        ) : (
          <span className="font-display font-extrabold text-xs tracking-wider text-slate-100 comic-stroke-sm">
            {hud.objectiveText}
          </span>
        )}
      </div>

      {/* MID-LEFT COMIC COMBO COUNTER */}
      {hud.combo >= 2 && (
        <div
          key={`combo-${hud.combo}`}
          className="absolute left-4 sm:left-7 top-[24%] sm:top-[28%] animate-combo-pop pointer-events-none"
        >
          <div className="font-display italic font-black text-2xl sm:text-4xl leading-none text-amber-300 comic-stroke tracking-wide">
            COMBO
          </div>
          <div
            data-testid="hud-combo"
            className="font-display italic font-black text-4xl sm:text-6xl leading-none text-white comic-stroke"
          >
            x{hud.combo}
          </div>
        </div>
      )}

      {/* CENTER-UPPER DYNAMIC ACTION CALLOUT */}
      {hud.calloutText && (
        <div
          key={`callout-${hud.calloutId}`}
          className="absolute left-1/2 top-[19%] -translate-x-1/2 animate-combo-pop pointer-events-none text-center"
        >
          <span className="font-display italic font-black text-2xl sm:text-4xl tracking-wider text-amber-300 comic-stroke whitespace-nowrap">
            {hud.calloutText}
          </span>
        </div>
      )}

      {/* NON-BLOCKING STORY / BOSS DIALOGUE BANNER (anchored top-center beneath HUD strip so it never collides with touch controls or hero car) */}
      {hud.dialogue && (
        <div className="absolute left-1/2 -translate-x-1/2 top-[66px] sm:top-[62px] w-[min(440px,84vw)] pointer-events-auto z-20">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onDismissDialogue();
            }}
            className="w-full text-left px-3.5 py-2 rounded-xl bg-[#0e1729]/94 border border-amber-400/75 shadow-[0_8px_22px_rgba(0,0,0,0.7)] hover:border-amber-300 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-0.5">
              <span
                className={`font-display font-black text-xs sm:text-sm tracking-wider uppercase ${
                  hud.dialogue.role === 'boss'
                    ? 'text-red-400'
                    : hud.dialogue.role === 'hero'
                      ? 'text-teal-300'
                      : 'text-amber-300'
                }`}
              >
                {hud.dialogue.speaker}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">Tap to skip</span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-100 leading-snug font-medium">
              {hud.dialogue.text}
            </p>
          </button>
        </div>
      )}

      {/* MOBILE / TOUCH CONTROLS (Left Virtual Joystick + Right Action Cluster) */}
      {showTouchControls && (
        <div className="absolute inset-x-0 bottom-4 sm:bottom-6 px-4 sm:px-7 flex items-end justify-between pointer-events-none">
          {/* LEFT: Virtual Movement Joystick (or Left/Right Steer in Chase Mode) */}
          {hud.mode === 'chase' ? (
            <div className="flex items-center gap-3 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Steer Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onJoystickMove(-1, 0);
                }}
                onPointerUp={() => onJoystickMove(0, 0)}
                onPointerLeave={() => onJoystickMove(0, 0)}
                onPointerCancel={() => onJoystickMove(0, 0)}
                className="w-16 h-16 rounded-full bg-[#111c2e]/85 border-2 border-white/40 text-white font-display font-black text-2xl active:scale-95 flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
              >
                ◀
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Steer Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onJoystickMove(1, 0);
                }}
                onPointerUp={() => onJoystickMove(0, 0)}
                onPointerLeave={() => onJoystickMove(0, 0)}
                onPointerCancel={() => onJoystickMove(0, 0)}
                className="w-16 h-16 rounded-full bg-[#111c2e]/85 border-2 border-white/40 text-white font-display font-black text-2xl active:scale-95 flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
              >
                ▶
              </button>
            </div>
          ) : (
            <div
              ref={stickRef}
              aria-label="Virtual Movement Joystick"
              onPointerDown={(e) => {
                e.preventDefault();
                stickPointerId.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateStick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (stickPointerId.current === e.pointerId) {
                  updateStick(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (stickPointerId.current === e.pointerId) resetStick();
              }}
              onPointerCancel={(e) => {
                if (stickPointerId.current === e.pointerId) resetStick();
              }}
              className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0f172a]/65 border-2 border-white/30 flex items-center justify-center shadow-[inset_0_0_24px_rgba(0,0,0,0.5)]"
            >
              <div
                ref={nubRef}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-teal-400 border-2 border-white/80 shadow-[0_6px_14px_rgba(0,0,0,0.6)]"
              />
            </div>
          )}

          {/* RIGHT: Action Buttons matching mobile game layout */}
          {hud.mode === 'chase' ? (
            <div className="pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Turbo Boost"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onSpecial();
                }}
                className={`w-20 h-20 rounded-full border-[3px] font-display font-black text-base tracking-wider shadow-[0_6px_18px_rgba(0,0,0,0.65)] active:scale-95 transition-transform flex flex-col items-center justify-center ${
                  hud.chaseBoostReady
                    ? 'bg-cyan-500 border-amber-300 text-[#09121e]'
                    : 'bg-[#1e293b]/85 border-slate-500 text-slate-400'
                }`}
              >
                <span>BOOST</span>
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto relative w-48 h-40 sm:w-52 sm:h-44">
              {/* Weapon / Crate Action (top-left of cluster) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Weapon Action"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onWeapon();
                }}
                className={`absolute left-1 top-3 w-13 h-13 sm:w-14 sm:h-14 rounded-full border-2 font-display font-black text-xs tracking-wide shadow-[0_5px_14px_rgba(0,0,0,0.6)] active:scale-95 flex flex-col items-center justify-center ${
                  hud.weapon !== 'none' || hud.nearbyThrowable
                    ? 'bg-amber-500 border-amber-200 text-[#111827]'
                    : 'bg-[#162338]/90 border-white/35 text-slate-200'
                }`}
              >
                <span>{hud.nearbyThrowable ? 'THROW' : 'HEAVY'}</span>
              </button>

              {/* Dodge Roll (bottom-left of cluster) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Dodge Roll"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onDodge();
                }}
                className="absolute left-0 bottom-1 w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-sky-600 border-2 border-sky-200 text-white font-display font-black text-xs tracking-wider shadow-[0_5px_14px_rgba(0,0,0,0.6)] active:scale-95 flex flex-col items-center justify-center"
              >
                <span>DODGE</span>
              </button>

              {/* Special Ability (top-right of cluster) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Special Ability"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onSpecial();
                }}
                className={`absolute right-1 top-0 w-15 h-15 sm:w-16 sm:h-16 rounded-full border-2 font-display font-black text-xs tracking-wider shadow-[0_5px_14px_rgba(0,0,0,0.6)] active:scale-95 flex flex-col items-center justify-center ${
                  hud.specialReady
                    ? 'bg-violet-500 border-cyan-300 text-white'
                    : 'bg-[#162338]/85 border-white/25 text-slate-400'
                }`}
              >
                <span>SPECIAL</span>
              </button>

              {/* Primary Attack Fist Button (large golden-ringed anchor bottom-right) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Attack"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAttack();
                }}
                className="absolute right-0 bottom-0 w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-amber-400 border-[3px] border-white text-[#111827] font-display font-black text-lg tracking-wider shadow-[0_6px_0_#b45309,0_10px_24px_rgba(0,0,0,0.7)] active:translate-y-1 flex flex-col items-center justify-center"
              >
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current mb-0.5" aria-hidden="true">
                  <path d="M18 8h-1V6a2 2 0 0 0-4 0v1h-1V5a2 2 0 0 0-4 0v2H7a2 2 0 0 0-2 2v5a7 7 0 0 0 7 7h2a7 7 0 0 0 7-7v-4a2 2 0 0 0-3-2Z" />
                </svg>
                <span className="leading-none text-xs">HIT</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Subtle desktop keybind strip when touch controls are hidden */}
      {!showTouchControls && !hud.dialogue && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] font-semibold text-white/75 comic-stroke-sm whitespace-nowrap">
          {hud.mode === 'chase'
            ? 'A / D or Arrows Steer · Space / E Turbo Boost · Esc Pause'
            : 'WASD Move · Space Combo · F Heavy / Throw · Shift Dodge · E Special · Esc Pause'}
        </div>
      )}
    </div>
  );
}
