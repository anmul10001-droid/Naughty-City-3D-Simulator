/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ActiveDateState,
  CityMission,
  GameScreen,
  GameSettings,
  GiftItem,
  HudSnapshot,
  NpcRelationshipState,
  PlayerAppearance,
  SaveGameData,
  WeatherType,
  WorldLocation,
} from './types/game';
import { GameEngine } from './game/engine/GameEngine';
import { createInitialRelationships, NPC_PROFILES } from './game/data/npcs';
import { soundFX } from './game/audio';
import { MainMenu } from './components/MainMenu';
import { CustomizationModal } from './components/CustomizationModal';
import { GameplayHUD } from './components/GameplayHUD';
import { DialogueModal } from './components/DialogueModal';
import { PhoneModal } from './components/PhoneModal';
import { MapModal } from './components/MapModal';
import { ShopModal } from './components/ShopModal';
import { SettingsModal } from './components/SettingsModal';
import { PauseModal } from './components/PauseModal';

const SAVE_KEY = 'naughty_city_save_v1';
const SETTINGS_KEY = 'naughty_city_settings_v1';

const DEFAULT_APPEARANCE: PlayerAppearance = {
  name: 'Ethan Vance',
  age: 25,
  gender: 'male',
  hairstyle: 'taper',
  hairColor: '#1c1816',
  outfit: 'leather_denim',
  skinTone: '#d3a181',
};

const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  audioEnabled: true,
  audioVolume: 0.65,
  cameraSensitivity: 1.0,
  daySpeedMultiplier: 1.0,
};

const INITIAL_HUD: HudSnapshot = {
  playerX: -12,
  playerZ: -8,
  playerYaw: 0.4,
  speed: 0,
  energy: 100,
  cash: 280,
  day: 1,
  timeMinutes: 630,
  weather: 'clear',
  wantedLevel: 0,
  currentZone: 'Skyline District',
  inApartment: false,
  drivingVehicleName: null,
  companionNpcId: null,
  companionNpcName: null,
  holdingHands: false,
  nearbyNpcId: null,
  nearbyNpcName: null,
  nearbyNpcDistance: 99,
  nearbyLocation: null,
  nearbyVehicle: null,
  isSprinting: false,
  npcPositions: [],
  vehiclePositions: [],
};

function loadSavedGame(): SaveGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SaveGameData;
  } catch {
    return null;
  }
}

function loadSavedSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

declare global {
  interface Window {
    AndroidBridge?: {
      exitApp?: () => void;
    };
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [appearance, setAppearance] = useState<PlayerAppearance>(() => {
    const saved = loadSavedGame();
    return saved?.appearance
      ? { ...DEFAULT_APPEARANCE, ...saved.appearance, gender: 'male', age: 25 }
      : DEFAULT_APPEARANCE;
  });
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [saveData, setSaveData] = useState<SaveGameData | null>(() => loadSavedGame());
  const [relationships, setRelationships] = useState<Record<string, NpcRelationshipState>>(() =>
    createInitialRelationships()
  );
  const [inventory, setInventory] = useState<Record<string, number>>({
    artisan_latte: 1,
  });
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeDate, setActiveDate] = useState<ActiveDateState | null>(null);
  const [activeMission, setActiveMission] = useState<CityMission | null>(null);
  const [completedMissions, setCompletedMissions] = useState<string[]>([]);

  // Sub-modals
  const [showSettings, setShowSettings] = useState(false);
  const [talkingNpcId, setTalkingNpcId] = useState<string | null>(null);
  const [showPhone, setShowPhone] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [shopTitle, setShopTitle] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [assetLoad, setAssetLoad] = useState<{ progress: number; ready: boolean }>({
    progress: 0,
    ready: false,
  });
  const [fadeScene, setFadeScene] = useState<{ active: boolean; caption: string }>({
    active: false,
    caption: '',
  });

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Mount Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new GameEngine(
      el,
      appearance,
      settings,
      (snapshot) => {
        setHud(snapshot);
      },
      (progress, ready) => {
        setAssetLoad({ progress, ready });
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setScreenMode(screen);
  }, [screen]);

  useEffect(() => {
    engineRef.current?.updateAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Escape key pause toggle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      if (showSettings) {
        setShowSettings(false);
      } else if (talkingNpcId) {
        setTalkingNpcId(null);
        engineRef.current?.setTalkTarget(null);
      } else if (showPhone) {
        setShowPhone(false);
      } else if (showMap) {
        setShowMap(false);
      } else if (shopTitle) {
        setShopTitle(null);
      } else if (screen === 'playing') {
        setScreen('paused');
      } else if (screen === 'paused') {
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, showSettings, talkingNpcId, showPhone, showMap, shopTitle]);

  const persistGame = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const ser = eng.getSerializableState();
    const payload: SaveGameData = {
      version: 1,
      savedAt: new Date().toISOString(),
      appearance,
      cash: ser.cash,
      energy: ser.energy,
      day: ser.day,
      timeMinutes: ser.timeMinutes,
      playerPos: ser.playerPos,
      inventory,
      relationships,
      completedMissions,
      settings,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      setSaveData(payload);
      showToast('Progress saved offline.');
    } catch {
      showToast('Unable to save to local storage.');
    }
  }, [appearance, completedMissions, inventory, relationships, settings, showToast]);

  const handleNewGame = () => {
    const freshRel = createInitialRelationships();
    setRelationships(freshRel);
    setInventory({ artisan_latte: 1 });
    setActiveDate(null);
    setActiveMission(null);
    setCompletedMissions([]);
    setTalkingNpcId(null);
    engineRef.current?.resetForNewGame(appearance);
    setScreen('playing');
    showToast('Welcome to Naughty City. Explore, drive, or meet locals!');
  };

  const handleContinueGame = () => {
    if (!saveData) return;
    const restoredAppearance: PlayerAppearance = {
      ...DEFAULT_APPEARANCE,
      ...saveData.appearance,
      gender: 'male',
      age: 25,
    };
    setAppearance(restoredAppearance);
    setRelationships(saveData.relationships || createInitialRelationships());
    setInventory(saveData.inventory || {});
    setCompletedMissions(saveData.completedMissions || []);
    setActiveDate(null);
    setActiveMission(null);
    engineRef.current?.loadState({
      appearance: restoredAppearance,
      cash: saveData.cash,
      energy: saveData.energy,
      day: saveData.day,
      timeMinutes: saveData.timeMinutes,
      playerPos: saveData.playerPos,
    });
    setScreen('playing');
    showToast(`Resumed Day ${saveData.day}.`);
  };

  const handleExit = () => {
    if (window.AndroidBridge?.exitApp) {
      window.AndroidBridge.exitApp();
      return;
    }
    setScreen('exited');
  };

  const updateNpcRelationship = (
    npcId: string,
    friendshipDelta: number,
    romanceDelta: number,
    opts?: {
      kissed?: boolean;
      apartmentVisited?: boolean;
      mood?: NpcRelationshipState['mood'];
      lastMessage?: string;
    }
  ) => {
    setRelationships((prev) => {
      const cur = prev[npcId];
      if (!cur) return prev;
      return {
        ...prev,
        [npcId]: {
          ...cur,
          friendship: Math.max(0, Math.min(100, cur.friendship + friendshipDelta)),
          romance: Math.max(0, Math.min(100, cur.romance + romanceDelta)),
          kissed: opts?.kissed ?? cur.kissed,
          apartmentVisited: opts?.apartmentVisited ?? cur.apartmentVisited,
          mood: opts?.mood ?? cur.mood,
          lastMessage: opts?.lastMessage ?? cur.lastMessage,
        },
      };
    });
  };

  const handleInteract = () => {
    const eng = engineRef.current;
    if (!eng) return;

    if (hud.drivingVehicleName || hud.nearbyVehicle) {
      const mounted = eng.toggleVehicleMount();
      if (mounted) {
        showToast(hud.drivingVehicleName ? 'Exited vehicle.' : `Driving ${hud.nearbyVehicle?.name}`);
        return;
      }
    }

    const loc = hud.nearbyLocation;
    if (!loc) return;

    eng.triggerInteractAnimation();

    if (loc.id === 'apartment') {
      eng.enterApartment();
      showToast('Entered Skyline Penthouse.');
    } else if (loc.id === 'exit_apartment') {
      eng.exitApartment();
      showToast('Stepped out onto Downtown Avenue.');
    } else if (loc.id === 'apartment_bed') {
      setFadeScene({
        active: true,
        caption: 'Resting in Skyline Penthouse… Energy restored to 100%.',
      });
      soundFX.playChime('warm');
      window.setTimeout(() => {
        eng.adjustStats(0, 100, 360);
        setFadeScene({ active: false, caption: '' });
      }, 1700);
    } else if (loc.id === 'vogue_shop') {
      setShopTitle('Vogue & Co. Gift Boutique');
    } else if (loc.id === 'cafe_solis') {
      setShopTitle('Café Solis Counter');
    } else if (loc.id === 'bistro_noir') {
      if (hud.cash < 35) {
        showToast('Need $35 for a meal at Bistro Noir.');
        return;
      }
      eng.adjustStats(-35, 45, 75);
      soundFX.playChime('warm');
      showToast('Enjoyed dinner at Bistro Noir (+45% Energy).');
    } else if (loc.id === 'velvet_club') {
      if (hud.cash < 25) {
        showToast('Need $25 cover & drinks at Velvet Lounge.');
        return;
      }
      eng.adjustStats(-25, 20, 90);
      soundFX.playChime('warm');
      showToast('Enjoyed music & drinks at Velvet Lounge (+20% Energy).');
    } else if (loc.id === 'central_park') {
      eng.adjustStats(0, 35, 45);
      soundFX.playChime('warm');
      showToast('Relaxed by Central Park Fountain (+35% Energy).');
    }
  };

  const handleCompleteDate = () => {
    if (!activeDate || !engineRef.current) return;
    const npc = NPC_PROFILES.find((n) => n.id === activeDate.npcId);
    engineRef.current.adjustStats(-25, -10, 90);
    updateNpcRelationship(activeDate.npcId, 16, 18, {
      mood: 'Affectionate',
      lastMessage: `That date at ${activeDate.venueName} was amazing. Let's do it again soon!`,
    });
    setRelationships((prev) => ({
      ...prev,
      [activeDate.npcId]: {
        ...prev[activeDate.npcId],
        datesCompleted: prev[activeDate.npcId].datesCompleted + 1,
      },
    }));
    soundFX.playChime('romance');
    showToast(`Wonderful date with ${npc?.name || 'your partner'} at ${activeDate.venueName}!`);
    setActiveDate(null);
    engineRef.current.clearDate();
  };

  const handleCompleteMission = () => {
    if (!activeMission || !engineRef.current) return;
    engineRef.current.adjustStats(activeMission.rewardCash, -12, 45);
    setCompletedMissions((prev) =>
      prev.includes(activeMission.id) ? prev : [...prev, activeMission.id]
    );
    showToast(`Gig complete! Earned +$${activeMission.rewardCash}.`);
    setActiveMission(null);
  };

  const handleRomanticEvening = (npcId: string) => {
    const npc = NPC_PROFILES.find((n) => n.id === npcId);
    setTalkingNpcId(null);
    engineRef.current?.setTalkTarget(null);

    // Non-explicit cinematic apartment transition:
    // enter apartment -> door closes -> fade to black -> time passes -> scene resumes later
    if (!hud.inApartment) {
      engineRef.current?.enterApartment(npcId);
    }

    setFadeScene({
      active: true,
      caption: `You and ${npc?.name ?? 'your partner'} enter Skyline Penthouse… The door closes quietly behind you.`,
    });

    window.setTimeout(() => {
      setFadeScene({
        active: true,
        caption: 'Time passes quietly while the city lights shimmer below…',
      });
    }, 1450);

    window.setTimeout(() => {
      engineRef.current?.adjustStats(0, 100, 420);
      updateNpcRelationship(npcId, 14, 18, {
        apartmentVisited: true,
        mood: 'Affectionate',
        lastMessage: `Had such a peaceful night at your penthouse. Text me later today.`,
      });
      setFadeScene({ active: false, caption: '' });
      showToast(`Scene resumes later in the penthouse with ${npc?.name} (+100% Energy).`);
    }, 3200);
  };

  const talkingNpc = talkingNpcId
    ? NPC_PROFILES.find((n) => n.id === talkingNpcId) ?? null
    : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0e14]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Solid-Dark Asset Initialization Overlay (non-blurred for Android/WebGL safety) */}
      {!assetLoad.ready && (
        <div className="fixed inset-0 z-40 bg-[#0b0e14] flex flex-col items-center justify-center p-6 text-center">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            NAUGHTY CITY <span className="text-amber-300">3D SIMULATOR</span>
          </h2>
          <p className="mt-2 text-xs sm:text-sm font-medium text-slate-300">
            Loading 3D City Assets… {Math.round(assetLoad.progress * 100)}%
          </p>
          <div className="mt-4 w-64 max-w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700/70">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${Math.max(4, Math.round(assetLoad.progress * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Menu */}
      {assetLoad.ready && screen === 'menu' && !showSettings && (
        <MainMenu
          saveData={saveData}
          onNewGame={handleNewGame}
          onContinueGame={handleContinueGame}
          onCustomize={() => setScreen('customizing')}
          onSettings={() => setShowSettings(true)}
          onExit={handleExit}
        />
      )}

      {/* Character Customization */}
      {screen === 'customizing' && (
        <CustomizationModal
          appearance={appearance}
          onChange={(next) => setAppearance({ ...next, gender: 'male', age: 25 })}
          onRotatePreview={(dx) => engineRef.current?.rotateCamera(dx, 0)}
          onBack={() => setScreen('menu')}
        />
      )}

      {/* Gameplay HUD */}
      {screen === 'playing' && (
        <GameplayHUD
          hud={hud}
          appearance={appearance}
          activeDate={activeDate}
          activeMission={activeMission}
          toastMessage={toast}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onCameraRotate={(dx, dy) => engineRef.current?.rotateCamera(dx, dy)}
          onToggleSprint={() => engineRef.current?.toggleSprint()}
          onSprintHold={(held) => engineRef.current?.setSprintHeld(held)}
          onInteract={handleInteract}
          onTalk={(npcId) => {
            setTalkingNpcId(npcId);
            engineRef.current?.setTalkTarget(npcId);
          }}
          onOpenMap={() => setShowMap(true)}
          onOpenPhone={() => setShowPhone(true)}
          onPause={() => setScreen('paused')}
          onCompleteDateHere={handleCompleteDate}
          onCompleteMissionHere={handleCompleteMission}
          onReleaseHands={() => {
            engineRef.current?.setHoldingHands(null);
            showToast('Released hands.');
          }}
          onClearCompanion={() => {
            engineRef.current?.setCompanionNpc(null);
            showToast('Parted ways for now.');
          }}
          onPayCitation={() => {
            const paid = engineRef.current?.payPoliceCitation();
            if (paid) {
              showToast('Paid $40 Metro Police traffic citation.');
            } else {
              showToast('Need $40 cash to pay your traffic citation.');
            }
          }}
        />
      )}

      {/* NPC Dialogue Modal */}
      {screen === 'playing' && talkingNpc && (
        <DialogueModal
          npc={talkingNpc}
          relationship={relationships[talkingNpc.id]}
          inventory={inventory}
          inApartment={hud.inApartment}
          isHoldingHands={hud.holdingHands && hud.companionNpcId === talkingNpc.id}
          isCompanion={hud.companionNpcId === talkingNpc.id}
          onClose={() => {
            setTalkingNpcId(null);
            engineRef.current?.setTalkTarget(null);
          }}
          onUpdateRelationship={(id, f, r, opts) => updateNpcRelationship(id, f, r, opts)}
          onGiveGift={(npcId, gift: GiftItem) => {
            setInventory((prev) => ({
              ...prev,
              [gift.id]: Math.max(0, (prev[gift.id] || 0) - 1),
            }));
            const npc = NPC_PROFILES.find((n) => n.id === npcId);
            const bonus = npc?.favoriteGiftId === gift.id ? 8 : 0;
            updateNpcRelationship(
              npcId,
              gift.friendshipBoost + bonus,
              gift.romanceBoost + bonus,
              { mood: 'Affectionate' }
            );
          }}
          onStartDate={(npcId, venue: WorldLocation) => {
            const d: ActiveDateState = {
              npcId,
              venueId: venue.id,
              venueName: venue.name,
              startedAtMinutes: hud.timeMinutes,
              arrived: false,
            };
            setActiveDate(d);
            engineRef.current?.startDate(d);
            engineRef.current?.setTalkTarget(null);
            showToast(`Heading to ${venue.name} for your date!`);
          }}
          onToggleHoldHands={(npcId) => {
            const currentlyHolding = hud.holdingHands && hud.companionNpcId === npcId;
            engineRef.current?.setHoldingHands(currentlyHolding ? null : npcId);
          }}
          onTriggerHug={(npcId) => {
            engineRef.current?.triggerHugAnimation(npcId);
          }}
          onTriggerKiss={(npcId) => {
            engineRef.current?.triggerKissAnimation(npcId);
          }}
          onStartDriveTogether={(npcId) => {
            const currentlyWith = hud.companionNpcId === npcId;
            engineRef.current?.setCompanionNpc(currentlyWith ? null : npcId);
          }}
          onInviteToApartment={(npcId) => {
            setTalkingNpcId(null);
            engineRef.current?.setTalkTarget(null);
            setFadeScene({
              active: true,
              caption: `You enter Skyline Penthouse together… The door closes behind you.`,
            });
            window.setTimeout(() => {
              engineRef.current?.enterApartment(npcId);
              setFadeScene({ active: false, caption: '' });
              showToast('Arrived at Skyline Penthouse together.');
            }, 1300);
          }}
          onRomanticEvening={handleRomanticEvening}
        />
      )}

      {/* Phone Modal */}
      {screen === 'playing' && showPhone && (
        <PhoneModal
          hud={hud}
          appearance={appearance}
          relationships={relationships}
          inventory={inventory}
          activeMission={activeMission}
          completedMissions={completedMissions}
          onClose={() => setShowPhone(false)}
          onSendMessage={(npcId, kind) => {
            const npc = NPC_PROFILES.find((n) => n.id === npcId);
            if (kind === 'friendly') {
              updateNpcRelationship(npcId, 6, 2, {
                lastMessage: `Always good hearing from you! Catch up soon?`,
              });
              showToast(`Texted ${npc?.name.split(' ')[0]} (+6 Friendship).`);
            } else {
              updateNpcRelationship(npcId, 3, 7, {
                mood: 'Flirty',
                lastMessage: `You know how to make me smile through a screen.`,
              });
              showToast(`Sent flirty text to ${npc?.name.split(' ')[0]} (+7 Romance).`);
            }
          }}
          onSkipTime={(mins) => {
            engineRef.current?.adjustStats(0, 0, mins);
            showToast('Time advanced.');
          }}
          onChangeWeather={(w: WeatherType) => {
            engineRef.current?.setWeather(w);
            showToast(`Weather set to ${w}.`);
          }}
          onWorkShift={() => {
            if (hud.energy < 25) {
              showToast('Too tired! Rest at Central Park or your Penthouse first.');
              return;
            }
            engineRef.current?.adjustStats(95, -25, 180);
            showToast('Completed freelance design gig (+$95, -25% Energy).');
          }}
          onStartMission={(mission) => {
            setActiveMission(mission);
            showToast(`Started gig: ${mission.title}`);
          }}
          onNavigateTo={(x, z, label) => {
            engineRef.current?.teleportNear(x, z);
            showToast(`Arrived near ${label}.`);
          }}
        />
      )}

      {/* Map Modal */}
      {screen === 'playing' && showMap && (
        <MapModal
          hud={hud}
          onClose={() => setShowMap(false)}
          onFastTravel={(x, z, label) => {
            engineRef.current?.teleportNear(x, z);
            showToast(`Arrived at ${label}.`);
          }}
        />
      )}

      {/* Boutique / Cafe Shop Modal */}
      {screen === 'playing' && shopTitle && (
        <ShopModal
          cash={hud.cash}
          inventory={inventory}
          title={shopTitle}
          onBuy={(item) => {
            if (hud.cash < item.price) return;
            engineRef.current?.adjustStats(-item.price, 0, 5);
            setInventory((prev) => ({
              ...prev,
              [item.id]: (prev[item.id] || 0) + 1,
            }));
            showToast(`Purchased ${item.name}!`);
          }}
          onClose={() => setShopTitle(null)}
        />
      )}

      {/* Pause Menu */}
      {screen === 'paused' && !showSettings && (
        <PauseModal
          onResume={() => setScreen('playing')}
          onSave={persistGame}
          onSettings={() => setShowSettings(true)}
          onMainMenu={() => {
            persistGame();
            setScreen('menu');
          }}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Non-explicit Fade-to-Black Cinematic Apartment Transition */}
      <div
        className={`fixed inset-0 z-50 bg-black flex items-center justify-center p-8 transition-opacity duration-700 ${
          fadeScene.active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <p className="max-w-md text-center text-sm sm:text-base font-medium text-amber-100/90 leading-relaxed">
          {fadeScene.caption}
        </p>
      </div>

      {/* Exit Screen */}
      {screen === 'exited' && (
        <div className="fixed inset-0 z-50 bg-[#0b0e14]/96 flex flex-col items-center justify-center p-6 text-center gap-4">
          <h2 className="text-2xl font-black text-white tracking-wide">
            NAUGHTY CITY 3D SIMULATOR
          </h2>
          <p className="text-sm text-slate-400 max-w-sm">
            Game session closed. On Android devices, tapping Exit closes the native app activity.
          </p>
          <button
            onClick={() => setScreen('menu')}
            className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>
      )}
    </div>
  );
}
