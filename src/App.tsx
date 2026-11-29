import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  DistrictSelectModal,
  PauseModal,
  ResultModal,
  SettingsModal,
  UpgradesModal,
} from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { ALL_LEVEL_IDS, CAMPAIGN_ORDER, LEVELS } from './game/config';
import { GameEngine } from './game/GameEngine';
import {
  applyUpgrade,
  purchaseOrEquipOutfit,
  recordLevelClear,
} from './game/rules';
import { loadSaveData, persistSaveData, resetSaveData } from './game/save';
import type {
  DistrictId,
  GamePhase,
  HudSnapshot,
  OutfitId,
  ResultSummary,
  SaveData,
  UpgradeKey,
} from './game/types';

type ActiveModal = 'none' | 'districts' | 'upgrades' | 'settings';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'brawler',
  levelId: 'old-quarter',
  levelName: LEVELS['old-quarter'].name,
  hp: 120,
  maxHp: 120,
  energy: 40,
  maxEnergy: 100,
  specialReady: false,
  coins: 0,
  runCoins: 0,
  combo: 0,
  maxCombo: 0,
  weapon: 'none',
  weaponUses: 0,
  counterWindow: false,
  objectiveText: 'CLEAR THE BLOCK',
  waveIndex: 1,
  totalWaves: 2,
  bossActive: false,
  bossName: 'THE GHOST',
  bossTitle: 'Phantom of the Courtyard',
  bossHp: 0,
  bossMaxHp: 100,
  bossPhase: 1,
  calloutText: '',
  calloutId: 0,
  dialogue: null,
  chaseProgress: 0,
  chaseSpeedKmh: 110,
  chaseBoostReady: true,
  nearbyThrowable: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [result, setResult] = useState<ResultSummary | null>(null);
  const [activeLevelId, setActiveLevelId] = useState<DistrictId>('old-quarter');

  const commitSave = useCallback((next: SaveData) => {
    setSave(next);
    saveRef.current = next;
    persistSaveData(next);
    engineRef.current?.updateSaveData(next);
  }, []);

  const handleFinishRef = useRef<(summary: ResultSummary) => void>(() => {});
  handleFinishRef.current = (summary: ResultSummary) => {
    setResult(summary);
    const current = saveRef.current;
    if (summary.won) {
      const updated = recordLevelClear(current, summary.levelId, {
        stars: summary.stars,
        coinsEarned: summary.coinsEarned,
        clearTimeSec: summary.clearTimeSec,
        maxCombo: summary.maxCombo,
      });
      commitSave(updated);
    } else if (summary.coinsEarned > 0) {
      // Keep coins picked up during a failed attempt so progress always feels rewarding!
      commitSave({ ...current, coins: current.coins + summary.coinsEarned });
    }
  };

  // Mount Three.js GameEngine once in an isolated sibling container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    document.body.dataset.state = 'title';
    const engine = new GameEngine(mountEl, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onFinish: (summary) => handleFinishRef.current(summary),
    });
    engineRef.current = engine;

    // Support ?autostart=1 and optional ?level=<id> for instant play & verification
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const requestedLevel = params.get('level') as DistrictId | null;
    const validLevel: DistrictId =
      requestedLevel && ALL_LEVEL_IDS.includes(requestedLevel) ? requestedLevel : 'old-quarter';

    if (autostart) {
      setActiveLevelId(validLevel);
      engine.startLevel(validLevel);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const startCampaignLevel = useCallback((levelId: DistrictId) => {
    setResult(null);
    setActiveModal('none');
    setActiveLevelId(levelId);
    engineRef.current?.startLevel(levelId);
  }, []);

  const handlePlayDefault = useCallback(() => {
    const nextIdx = Math.min(saveRef.current.highestUnlockedIndex, CAMPAIGN_ORDER.length - 1);
    const targetLevel = CAMPAIGN_ORDER[nextIdx] ?? 'old-quarter';
    startCampaignLevel(targetLevel);
  }, [startCampaignLevel]);

  // Title-to-Start keyboard handshake (Enter / Space starts when on title with no modal open)
  // Plus M to toggle audio anytime
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && activeModal === 'none') {
        const cur = saveRef.current;
        const nextMuted = !cur.settings.sfxEnabled;
        commitSave({
          ...cur,
          settings: { ...cur.settings, sfxEnabled: nextMuted, musicEnabled: nextMuted },
        });
        return;
      }
      if (phase === 'title' && activeModal === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handlePlayDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeModal, handlePlayDefault, commitSave]);

  const handleToggleMute = useCallback(() => {
    const cur = saveRef.current;
    const enable = !cur.settings.sfxEnabled;
    commitSave({
      ...cur,
      settings: { ...cur.settings, sfxEnabled: enable, musicEnabled: enable },
    });
  }, [commitSave]);

  const handleBuyUpgrade = useCallback(
    (key: UpgradeKey) => {
      const res = applyUpgrade(saveRef.current, key);
      if (res.purchased) {
        commitSave(res.save);
        engineRef.current?.audio.playPickup();
      }
    },
    [commitSave]
  );

  const handleSelectOutfit = useCallback(
    (id: OutfitId) => {
      const res = purchaseOrEquipOutfit(saveRef.current, id);
      if (res.changed) {
        commitSave(res.save);
        engineRef.current?.audio.playPickup();
      }
    },
    [commitSave]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<SaveData['settings']>) => {
      commitSave({
        ...saveRef.current,
        settings: { ...saveRef.current.settings, ...patch },
      });
    },
    [commitSave]
  );

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSave(fresh);
    saveRef.current = fresh;
    engineRef.current?.updateSaveData(fresh);
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setResult(null);
    setActiveModal('none');
    engineRef.current?.loadTitleShowcase();
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0e1522]">
      {/* Dedicated isolated WebGL canvas container (never re-rendered by HUD state changes) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* TITLE SCREEN */}
      {phase === 'title' && activeModal === 'none' && (
        <TitleScreen
          save={save}
          onPlay={handlePlayDefault}
          onOpenDistricts={() => setActiveModal('districts')}
          onOpenUpgrades={() => setActiveModal('upgrades')}
          onOpenSettings={() => setActiveModal('settings')}
        />
      )}

      {/* LIVE PLAYING HUD */}
      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          sfxEnabled={save.settings.sfxEnabled}
          touchControlsMode={save.settings.touchControlsMode}
          onJoystickMove={(x, y) => engineRef.current?.setJoystickInput(x, y)}
          onAttack={() => engineRef.current?.triggerAttack()}
          onDodge={() => engineRef.current?.triggerDodge()}
          onSpecial={() => engineRef.current?.triggerSpecial()}
          onWeapon={() => engineRef.current?.triggerWeaponAction()}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={handleToggleMute}
          onDismissDialogue={() => engineRef.current?.dismissDialogue()}
        />
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <PauseModal
          levelName={hud.levelName}
          sfxEnabled={save.settings.sfxEnabled}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={() => startCampaignLevel(activeLevelId)}
          onToggleSound={handleToggleMute}
          onMainMenu={handleReturnToTitle}
        />
      )}

      {/* VICTORY / DEFEAT RESULT MODAL */}
      {phase === 'gameover' && result && activeModal === 'none' && (
        <ResultModal
          result={result}
          onReplay={() => startCampaignLevel(activeLevelId)}
          onNextLevel={(nextId) => startCampaignLevel(nextId)}
          onOpenUpgrades={() => setActiveModal('upgrades')}
          onMainMenu={handleReturnToTitle}
        />
      )}

      {/* MENU SUB-MODALS */}
      {activeModal === 'districts' && (
        <DistrictSelectModal
          save={save}
          onSelectLevel={(id) => startCampaignLevel(id)}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'upgrades' && (
        <UpgradesModal
          save={save}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOutfit={handleSelectOutfit}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          save={save}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
          onClose={() => setActiveModal('none')}
        />
      )}
    </main>
  );
}
