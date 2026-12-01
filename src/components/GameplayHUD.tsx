import React, { useRef, useState } from 'react';
import {
  Map as MapIcon,
  Smartphone,
  Pause,
  MessageCircle,
  Hand,
  Zap,
  Heart,
  Car,
  Sun,
  Moon,
  Cloud,
  CloudRain,
  ShieldAlert,
  Target,
  Users,
} from 'lucide-react';
import { ActiveDateState, CityMission, HudSnapshot, PlayerAppearance } from '../types/game';
import { NPC_PROFILES } from '../game/data/npcs';
import { soundFX } from '../game/audio';

interface GameplayHUDProps {
  hud: HudSnapshot;
  appearance: PlayerAppearance;
  activeDate: ActiveDateState | null;
  activeMission: CityMission | null;
  toastMessage: string | null;
  onJoystickMove: (x: number, y: number) => void;
  onCameraRotate: (dx: number, dy: number) => void;
  onToggleSprint: () => void;
  onSprintHold: (held: boolean) => void;
  onInteract: () => void;
  onTalk: (npcId: string) => void;
  onOpenMap: () => void;
  onOpenPhone: () => void;
  onPause: () => void;
  onCompleteDateHere: () => void;
  onCompleteMissionHere: () => void;
  onReleaseHands: () => void;
  onClearCompanion: () => void;
  onPayCitation: () => void;
}

export const GameplayHUD: React.FC<GameplayHUDProps> = ({
  hud,
  appearance,
  activeDate,
  activeMission,
  toastMessage,
  onJoystickMove,
  onCameraRotate,
  onToggleSprint,
  onSprintHold,
  onInteract,
  onTalk,
  onOpenMap,
  onOpenPhone,
  onPause,
  onCompleteDateHere,
  onCompleteMissionHere,
  onReleaseHands,
  onClearCompanion,
  onPayCitation,
}) => {
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyRef = useRef<{ active: boolean; pointerId: number | null; cx: number; cy: number }>({
    active: false,
    pointerId: null,
    cx: 0,
    cy: 0,
  });
  const camDragRef = useRef<{ active: boolean; pointerId: number | null; lastX: number; lastY: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });

  const formatTime = (mins: number) => {
    const h = Math.floor(mins / 60) % 24;
    const m = Math.floor(mins % 60);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const hour = Math.floor(hud.timeMinutes / 60) % 24;
  const isNight = hour < 6 || hour >= 19;

  const maxJoyRadius = 42;

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyRef.current = {
      active: true,
      pointerId: e.pointerId,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const updateJoyFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - joyRef.current.cx;
    const dy = clientY - joyRef.current.cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxJoyRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setKnobPos({ x: kx, y: ky });
    onJoystickMove(kx / maxJoyRadius, ky / maxJoyRadius);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active || e.pointerId !== joyRef.current.pointerId) return;
    e.stopPropagation();
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyRef.current.pointerId) return;
    joyRef.current.active = false;
    joyRef.current.pointerId = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const dateNpc = activeDate ? NPC_PROFILES.find((n) => n.id === activeDate.npcId) : null;
  const atDateVenue =
    activeDate &&
    hud.nearbyLocation &&
    hud.nearbyLocation.id === activeDate.venueId;

  const atMissionTarget =
    activeMission &&
    hud.nearbyLocation &&
    hud.nearbyLocation.id === activeMission.targetLocationId;

  const interactLabel = hud.drivingVehicleName
    ? 'Exit Vehicle'
    : hud.nearbyVehicle
      ? `Drive ${hud.nearbyVehicle.type === 'car' ? 'Car' : 'Moto'}`
      : hud.nearbyLocation
        ? hud.nearbyLocation.actionLabel
        : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Full-viewport Camera Rotation Surface (behind HUD buttons, leaves center 100% clear) */}
      <div
        className="absolute inset-0 pointer-events-auto"
        onPointerDown={(e) => {
          camDragRef.current = {
            active: true,
            pointerId: e.pointerId,
            lastX: e.clientX,
            lastY: e.clientY,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!camDragRef.current.active || e.pointerId !== camDragRef.current.pointerId) return;
          const dx = e.clientX - camDragRef.current.lastX;
          const dy = e.clientY - camDragRef.current.lastY;
          camDragRef.current.lastX = e.clientX;
          camDragRef.current.lastY = e.clientY;
          onCameraRotate(dx, dy);
        }}
        onPointerUp={(e) => {
          if (e.pointerId === camDragRef.current.pointerId) {
            camDragRef.current.active = false;
            camDragRef.current.pointerId = null;
          }
        }}
        onPointerCancel={() => {
          camDragRef.current.active = false;
        }}
      />

      {/* Top-Left: Character Status Panel */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-auto bg-[#0c1018]/90 border border-slate-700/75 rounded-xl px-3.5 py-2.5 shadow-xl min-w-[225px] space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white leading-tight">
              {appearance.name}{' '}
              <span className="text-[11px] font-medium text-amber-300">· {appearance.age}</span>
            </div>
            <div className="text-[11px] text-slate-400">{hud.currentZone}</div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xs font-bold text-emerald-400">${hud.cash}</div>
            <div className="flex items-center justify-end gap-1.5 text-[10px] text-slate-300">
              {isNight ? (
                <Moon className="w-3 h-3 text-indigo-300" />
              ) : (
                <Sun className="w-3 h-3 text-amber-300" />
              )}
              <span>
                D{hud.day} · {formatTime(hud.timeMinutes)}
              </span>
              {hud.weather === 'rain' ? (
                <CloudRain className="w-3 h-3 text-sky-300" />
              ) : hud.weather === 'overcast' ? (
                <Cloud className="w-3 h-3 text-slate-400" />
              ) : null}
            </div>
          </div>
        </div>

        {/* Energy Bar */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Energy
          </span>
          <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${Math.round(hud.energy)}%` }}
            />
          </div>
          <span className="text-[10px] font-bold text-slate-200 tabular-nums w-7 text-right">
            {Math.round(hud.energy)}%
          </span>
        </div>

        {/* Police Wanted / Heat Alert */}
        {hud.wantedLevel > 0 && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
            <div className="flex items-center gap-1 text-[11px] font-bold text-rose-300">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>Police Heat {'★'.repeat(hud.wantedLevel)}</span>
            </div>
            <button
              onClick={() => {
                soundFX.playUiClick();
                onPayCitation();
              }}
              className="px-2 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-[10px] font-bold text-rose-100 cursor-pointer"
            >
              Pay Fine ($40)
            </button>
          </div>
        )}
      </div>

      {/* Top-Center Active Date / Companion / Mission / Toast */}
      {(activeDate || activeMission || hud.companionNpcName || toastMessage) && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-1.5 max-w-[90vw]">
          {activeDate && dateNpc && (
            <div className="bg-[#1b111c]/92 border border-rose-500/60 rounded-xl px-4 py-2 flex items-center gap-3 shadow-lg">
              <Heart className="w-4 h-4 text-rose-400 fill-rose-400 shrink-0" />
              <div className="text-xs text-white">
                Date with <span className="font-bold text-rose-200">{dateNpc.name}</span> →{' '}
                <span className="text-amber-300 font-semibold">{activeDate.venueName}</span>
              </div>
              {atDateVenue && (
                <button
                  onClick={() => {
                    soundFX.playUiClick();
                    onCompleteDateHere();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-bold cursor-pointer"
                >
                  Enjoy Date
                </button>
              )}
            </div>
          )}

          {!activeDate && hud.companionNpcName && (
            <div className="bg-[#0c141d]/92 border border-sky-500/50 rounded-xl px-3.5 py-1.5 flex items-center gap-2.5 shadow-lg text-xs">
              <Users className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="text-slate-100">
                With <strong className="text-sky-200">{hud.companionNpcName}</strong>
                {hud.holdingHands ? ' · Holding Hands' : ''}
              </span>
              {hud.holdingHands && (
                <button
                  onClick={() => {
                    soundFX.playUiClick();
                    onReleaseHands();
                  }}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-200 cursor-pointer"
                >
                  Release
                </button>
              )}
              <button
                onClick={() => {
                  soundFX.playUiClick();
                  onClearCompanion();
                }}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-200 cursor-pointer"
              >
                Part Ways
              </button>
            </div>
          )}

          {activeMission && (
            <div className="bg-[#0f1713]/92 border border-emerald-500/50 rounded-xl px-3.5 py-1.5 flex items-center gap-2.5 shadow-lg text-xs">
              <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-slate-100">
                Gig: <strong className="text-emerald-200">{activeMission.title}</strong> →{' '}
                {activeMission.targetLocationName}
              </span>
              {atMissionTarget && (
                <button
                  onClick={() => {
                    soundFX.playChime('cash');
                    onCompleteMissionHere();
                  }}
                  className="px-2.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-bold cursor-pointer"
                >
                  Collect +${activeMission.rewardCash}
                </button>
              )}
            </div>
          )}

          {toastMessage && (
            <div className="bg-[#0c1018]/92 border border-amber-400/50 rounded-lg px-3.5 py-1.5 text-xs font-medium text-amber-100 shadow-lg text-center">
              {toastMessage}
            </div>
          )}
        </div>
      )}

      {/* Top-Right: Map, Phone & Pause Controls */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 pointer-events-auto flex items-center gap-2">
        <button
          onClick={() => {
            soundFX.playUiClick();
            onOpenMap();
          }}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0c1018]/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold shadow-lg cursor-pointer"
          title="City Map"
        >
          <MapIcon className="w-4 h-4 text-sky-300" />
          <span className="hidden sm:inline">Map</span>
        </button>

        <button
          onClick={() => {
            soundFX.playUiClick();
            onOpenPhone();
          }}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0c1018]/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold shadow-lg cursor-pointer"
          title="Phone"
        >
          <Smartphone className="w-4 h-4 text-amber-300" />
          <span className="hidden sm:inline">Phone</span>
        </button>

        <button
          onClick={() => {
            soundFX.playUiClick();
            onPause();
          }}
          className="p-2.5 rounded-xl bg-[#0c1018]/90 hover:bg-slate-800 border border-slate-700 text-slate-100 shadow-lg cursor-pointer"
          title="Pause Menu (Esc)"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom-Left: Left-Side Movement Joystick */}
      <div className="absolute bottom-5 left-5 sm:bottom-7 sm:left-7 pointer-events-auto flex flex-col items-center gap-1.5">
        <div
          onPointerDown={handleJoyStart}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0c1018]/75 border-2 border-slate-600/80 flex items-center justify-center touch-none shadow-2xl cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full border border-slate-700/60" />
          <div
            className="absolute w-12 h-12 rounded-full bg-amber-400/90 border-2 border-amber-200 shadow-lg"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          />
        </div>
        <span className="text-[10px] font-medium text-slate-300/85 bg-[#0c1018]/75 px-2 py-0.5 rounded">
          {hud.drivingVehicleName ? 'Steer / Drive' : 'Move · WASD'}
        </span>
      </div>

      {/* Bottom-Right: Run, Interact & Talk Action Buttons */}
      <div className="absolute bottom-5 right-5 sm:bottom-7 sm:right-7 pointer-events-auto flex flex-col items-end gap-2.5">
        {/* Contextual Talk Button */}
        {hud.nearbyNpcId && hud.nearbyNpcName && !hud.drivingVehicleName && (
          <button
            onClick={() => {
              soundFX.playUiClick();
              onTalk(hud.nearbyNpcId!);
            }}
            className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-95 text-white font-bold text-xs shadow-xl cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Talk to {hud.nearbyNpcName.split(' ')[0]}</span>
          </button>
        )}

        {/* Contextual Interact Button */}
        {interactLabel && (
          <button
            onClick={() => {
              soundFX.playUiClick();
              onInteract();
            }}
            className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-bold text-xs shadow-xl cursor-pointer"
          >
            {hud.nearbyVehicle || hud.drivingVehicleName ? (
              <Car className="w-4 h-4" />
            ) : (
              <Hand className="w-4 h-4" />
            )}
            <span>{interactLabel}</span>
          </button>
        )}

        {/* Always-present Touch Run + Camera Hint Row */}
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[10px] text-slate-300/80 bg-[#0c1018]/75 px-2.5 py-1 rounded">
            Drag screen to look
          </span>

          {!hud.drivingVehicleName && (
            <button
              onClick={() => {
                soundFX.playUiClick();
                onToggleSprint();
              }}
              onPointerDown={() => onSprintHold(true)}
              onPointerUp={() => onSprintHold(false)}
              onPointerLeave={() => onSprintHold(false)}
              className={`flex items-center gap-1.5 px-4 py-3 rounded-xl border font-bold text-xs shadow-lg transition cursor-pointer ${
                hud.isSprinting
                  ? 'bg-sky-400 border-sky-200 text-slate-950'
                  : 'bg-[#0c1018]/90 border-slate-600 text-slate-100 hover:bg-slate-800'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>RUN</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
