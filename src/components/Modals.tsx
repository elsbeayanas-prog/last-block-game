import { useState } from 'react';
import { Car, Check, Lock, Play, RotateCcw, Star, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { ALL_LEVEL_IDS, LEVELS, OUTFITS, UPGRADE_DEFS } from '../game/config';
import { getUpgradeCost, isLevelUnlocked } from '../game/rules';
import type { DistrictId, OutfitId, ResultSummary, SaveData, UpgradeKey } from '../game/types';

interface ModalBackdropProps {
  title: string;
  subtitle?: string;
  onClose?: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}: ModalBackdropProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070b14]/82"
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] flex flex-col rounded-2xl bg-[#111b2e] border-2 border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#0d1526]">
          <div>
            <h2 className="font-display italic font-black text-2xl sm:text-3xl tracking-wide text-white leading-none">
              {title}
            </h2>
            {subtitle && <p className="text-xs sm:text-sm text-slate-300 mt-1">{subtitle}</p>}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ==================== DISTRICT SELECT MODAL ==================== */

export function DistrictSelectModal({
  save,
  onSelectLevel,
  onClose,
}: {
  save: SaveData;
  onSelectLevel: (id: DistrictId) => void;
  onClose: () => void;
}) {
  return (
    <ModalFrame
      title="CITY DISTRICTS"
      subtitle="Clear each gang stronghold to unlock the next block — or jump straight into the Coastal Chase."
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {ALL_LEVEL_IDS.map((id) => {
          const lvl = LEVELS[id];
          const unlocked = isLevelUnlocked(save, id);
          const prog = save.progress[id];
          const isChase = lvl.mode === 'chase';

          return (
            <div
              key={id}
              className={`rounded-xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                unlocked
                  ? 'bg-[#17253d] border-white/15'
                  : 'bg-[#0e1626] border-white/5 opacity-65'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-teal-300 tracking-wide">
                    {lvl.subtitle}
                  </span>
                  <div className="flex items-center gap-0.5" aria-label={`${prog.stars} of 3 stars`}>
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          prog.stars >= s ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <h3 className="font-display font-black text-xl text-white tracking-wide flex items-center gap-2">
                  {isChase && <Car className="w-5 h-5 text-amber-400" />}
                  <span>{lvl.name}</span>
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {isChase ? 'High-speed convertible pursuit · Dodge barricades & scoop coins' : `Boss: ${lvl.bossName} · ${lvl.bossTitle}`}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="text-xs font-semibold text-amber-300 tabular-nums">
                  Reward +{lvl.rewardCoins + lvl.bossBonusCoins} Coins
                </span>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-display font-black text-sm tracking-wider whitespace-nowrap shrink-0 transition-transform ${
                    unlocked
                      ? 'bg-amber-400 hover:bg-amber-300 text-[#111827] active:scale-95 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {unlocked ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>PLAY</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>LOCKED</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
}

/* ==================== UPGRADES & OUTFITS MODAL ==================== */

export function UpgradesModal({
  save,
  onBuyUpgrade,
  onSelectOutfit,
  onClose,
}: {
  save: SaveData;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectOutfit: (id: OutfitId) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'upgrades' | 'outfits'>('upgrades');

  return (
    <ModalFrame
      title="HERO GEAR & UPGRADES"
      subtitle="Spend coins earned in the streets to power up your brawler or unlock outfits."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b1322] border border-white/10">
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`px-4 py-1.5 rounded-md text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'upgrades' ? 'bg-amber-400 text-[#111827]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Combat Upgrades
          </button>
          <button
            type="button"
            onClick={() => setTab('outfits')}
            className={`px-4 py-1.5 rounded-md text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'outfits' ? 'bg-amber-400 text-[#111827]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Outfits
          </button>
        </div>

        <div className="text-sm sm:text-base font-display font-black text-amber-300 tabular-nums">
          {save.coins} COINS
        </div>
      </div>

      {tab === 'upgrades' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {UPGRADE_DEFS.map((def) => {
            const level = save.upgrades[def.key];
            const cost = getUpgradeCost(def.key, level);
            const canBuy = cost !== null && save.coins >= cost;

            return (
              <div
                key={def.key}
                className="rounded-xl p-4 bg-[#17253d] border border-white/12 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display font-black text-lg text-white tracking-wide">
                      {def.label}
                    </h3>
                    <span className="text-xs font-bold text-teal-300">{def.perLevelBonus}</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{def.summary}</p>
                  <div className="flex items-center gap-1.5 mt-3">
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 flex-1 rounded-sm ${
                          i < level ? 'bg-amber-400' : 'bg-[#0b1322]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuyUpgrade(def.key)}
                  className={`w-full py-2 px-3 rounded-lg font-display font-black text-sm tracking-wider transition-colors whitespace-nowrap ${
                    cost === null
                      ? 'bg-emerald-900/50 text-emerald-300 cursor-default'
                      : canBuy
                        ? 'bg-amber-400 hover:bg-amber-300 text-[#111827] cursor-pointer'
                        : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {cost === null ? 'MAXED OUT' : `UPGRADE · ${cost} COINS`}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {OUTFITS.map((outfit) => {
            const unlocked = save.unlockedOutfits.includes(outfit.id);
            const equipped = save.equippedOutfit === outfit.id;
            const canAfford = save.coins >= outfit.cost;

            return (
              <div
                key={outfit.id}
                className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                  equipped ? 'bg-[#1a2e47] border-teal-400' : 'bg-[#17253d] border-white/12'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg border-2 border-white/30 shrink-0 mt-0.5"
                    style={{ backgroundColor: outfit.swatchHex }}
                  />
                  <div>
                    <h3 className="font-display font-black text-lg text-white leading-tight">
                      {outfit.name}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">{outfit.description}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!unlocked && !canAfford}
                  onClick={() => onSelectOutfit(outfit.id)}
                  className={`w-full py-2 px-3 rounded-lg font-display font-black text-sm tracking-wider flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    equipped
                      ? 'bg-teal-500/25 text-teal-200 border border-teal-400/50 cursor-default'
                      : unlocked
                        ? 'bg-white text-[#111827] hover:bg-slate-200 cursor-pointer'
                        : canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-[#111827] cursor-pointer'
                          : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>EQUIPPED</span>
                    </>
                  ) : unlocked ? (
                    <span>EQUIP OUTFIT</span>
                  ) : (
                    <span>UNLOCK · {outfit.cost} COINS</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
}

/* ==================== SETTINGS MODAL ==================== */

export function SettingsModal({
  save,
  onUpdateSettings,
  onResetSave,
  onClose,
}: {
  save: SaveData;
  onUpdateSettings: (patch: Partial<SaveData['settings']>) => void;
  onResetSave: () => void;
  onClose: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ModalFrame title="SETTINGS" subtitle="Audio, touch controls, and saved campaign data." onClose={onClose} maxWidthClass="max-w-lg">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between py-2 border-b border-white/10">
          <div>
            <div className="font-bold text-sm text-white">Sound Effects</div>
            <div className="text-xs text-slate-400">Combat hits, coins, dodges, and boss stings</div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ sfxEnabled: !save.settings.sfxEnabled })}
            className={`px-4 py-1.5 rounded-lg text-xs font-extrabold tracking-wide cursor-pointer ${
              save.settings.sfxEnabled ? 'bg-teal-500 text-[#09151c]' : 'bg-slate-700 text-slate-300'
            }`}
          >
            {save.settings.sfxEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-b border-white/10">
          <div>
            <div className="font-bold text-sm text-white">Action Groove Music</div>
            <div className="text-xs text-slate-400">Procedural street rhythm during combat & chases</div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ musicEnabled: !save.settings.musicEnabled })}
            className={`px-4 py-1.5 rounded-lg text-xs font-extrabold tracking-wide cursor-pointer ${
              save.settings.musicEnabled ? 'bg-teal-500 text-[#09151c]' : 'bg-slate-700 text-slate-300'
            }`}
          >
            {save.settings.musicEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-col gap-2 py-2 border-b border-white/10">
          <div className="font-bold text-sm text-white">On-Screen Touch Controls</div>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0b1322] rounded-lg border border-white/10">
            {(['auto', 'always', 'hidden'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateSettings({ touchControlsMode: m })}
                className={`py-1.5 rounded-md text-xs font-bold capitalize cursor-pointer ${
                  save.settings.touchControlsMode === m
                    ? 'bg-amber-400 text-[#111827]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {m === 'always' ? 'Always On' : m === 'hidden' ? 'Hidden' : 'Auto'}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-300 leading-relaxed bg-[#0c1424] rounded-xl p-3.5 border border-white/10">
          <div className="font-bold text-white mb-1">Desktop Controls</div>
          <div>Move: WASD or Arrow Keys · Combo Attack: Space · Dodge Roll: Shift</div>
          <div>Special Blast: E · Heavy / Weapon / Crate Toss: F · Pause: Esc or P</div>
        </div>

        <div className="pt-1 flex items-center justify-between">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-bold text-red-400 hover:text-red-300 cursor-pointer"
            >
              Reset Campaign Progress
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-300 font-semibold">Erase coins & unlocks?</span>
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="px-3 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1 rounded bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

/* ==================== PAUSE MODAL ==================== */

export function PauseModal({
  levelName,
  sfxEnabled,
  onResume,
  onRestart,
  onToggleSound,
  onMainMenu,
}: {
  levelName: string;
  sfxEnabled: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleSound: () => void;
  onMainMenu: () => void;
}) {
  return (
    <ModalFrame title="PAUSED" subtitle={levelName} maxWidthClass="max-w-sm">
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] font-display font-black text-xl tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>RESUME</span>
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 rounded-xl bg-[#1a2942] hover:bg-[#233759] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-teal-300" />
          <span>Restart District</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="w-full py-2.5 rounded-xl bg-[#1a2942] hover:bg-[#233759] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          {sfxEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          <span>Audio: {sfxEnabled ? 'On' : 'Muted'}</span>
        </button>

        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-2.5 rounded-xl bg-transparent hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-sm cursor-pointer"
        >
          Main Menu
        </button>
      </div>
    </ModalFrame>
  );
}

/* ==================== VICTORY / DEFEAT RESULT MODAL ==================== */

export function ResultModal({
  result,
  onReplay,
  onNextLevel,
  onOpenUpgrades,
  onMainMenu,
}: {
  result: ResultSummary;
  onReplay: () => void;
  onNextLevel: (id: DistrictId) => void;
  onOpenUpgrades: () => void;
  onMainMenu: () => void;
}) {
  return (
    <ModalFrame
      title={result.won ? 'BLOCK CLEARED!' : 'KNOCKED OUT'}
      subtitle={result.levelName}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col items-center text-center">
        {result.won ? (
          <div className="flex items-center gap-2 mb-3" aria-label={`${result.stars} out of 3 stars`}>
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-10 h-10 ${
                  result.stars >= s
                    ? 'text-amber-400 fill-amber-400 drop-shadow-[0_4px_10px_rgba(251,191,36,0.5)]'
                    : 'text-slate-700'
                }`}
              />
            ))}
          </div>
        ) : (
          <div className="w-14 h-14 rounded-full bg-red-500/20 border-2 border-red-500/60 flex items-center justify-center mb-3">
            <Trophy className="w-7 h-7 text-red-400" />
          </div>
        )}

        <p className="text-sm text-slate-200 leading-relaxed mb-5 max-w-sm">{result.quip}</p>

        {/* Mastery / Progress Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5 w-full mb-5">
          <div className="rounded-xl bg-[#0c1424] border border-white/10 py-2.5 px-2">
            <div className="text-[11px] text-slate-400 font-semibold">Coins</div>
            <div className="font-display font-black text-2xl text-amber-300 tabular-nums">
              +{result.coinsEarned}
            </div>
          </div>
          <div className="rounded-xl bg-[#0c1424] border border-white/10 py-2.5 px-2">
            <div className="text-[11px] text-slate-400 font-semibold">Max Combo</div>
            <div className="font-display font-black text-2xl text-teal-300 tabular-nums">
              {result.maxCombo}x
            </div>
          </div>
          <div className="rounded-xl bg-[#0c1424] border border-white/10 py-2.5 px-2">
            <div className="text-[11px] text-slate-400 font-semibold">
              {result.won ? 'Clear Time' : 'Defeated'}
            </div>
            <div className="font-display font-black text-2xl text-white tabular-nums">
              {result.won ? `${result.clearTimeSec}s` : result.enemiesDefeated}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 w-full">
          {result.won && result.nextLevelId ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onNextLevel(result.nextLevelId!)}
              className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] font-display font-black text-xl tracking-wider cursor-pointer"
            >
              NEXT: {LEVELS[result.nextLevelId].name.toUpperCase()}
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onReplay}
              className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] font-display font-black text-xl tracking-wider cursor-pointer"
            >
              {result.won ? 'PLAY AGAIN' : 'TRY AGAIN'}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {result.won && result.nextLevelId ? (
              <button
                type="button"
                onClick={onReplay}
                className="py-2.5 rounded-xl bg-[#1a2942] hover:bg-[#24395c] border border-white/15 text-white font-bold text-sm cursor-pointer"
              >
                Replay
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenUpgrades}
                className="py-2.5 rounded-xl bg-[#1a2942] hover:bg-[#24395c] border border-white/15 text-amber-300 font-bold text-sm cursor-pointer"
              >
                Upgrades
              </button>
            )}
            <button
              type="button"
              onClick={onMainMenu}
              className="py-2.5 rounded-xl bg-[#1a2942] hover:bg-[#24395c] border border-white/15 text-slate-200 font-bold text-sm cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}
