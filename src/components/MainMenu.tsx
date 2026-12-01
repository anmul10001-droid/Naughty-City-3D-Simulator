import React from 'react';
import { Play, RotateCcw, UserCog, Settings, Power } from 'lucide-react';
import { SaveGameData } from '../types/game';
import { soundFX } from '../game/audio';

interface MainMenuProps {
  saveData: SaveGameData | null;
  onNewGame: () => void;
  onContinueGame: () => void;
  onCustomize: () => void;
  onSettings: () => void;
  onExit: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onNewGame,
  onContinueGame,
  onCustomize,
  onSettings,
  onExit,
}) => {
  const formatTime = (mins: number) => {
    const h = Math.floor(mins / 60) % 24;
    const m = Math.floor(mins % 60);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-10">
      {/* Top-Left Title Lockup */}
      <div className="pointer-events-auto max-w-md">
        <div className="flex items-center gap-3 mb-2">
          <svg
            width="38"
            height="38"
            viewBox="0 0 38 38"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="shrink-0"
          >
            <rect
              x="1.5"
              y="1.5"
              width="35"
              height="35"
              rx="8"
              fill="#111622"
              stroke="#D4A857"
              strokeWidth="2"
            />
            <path
              d="M9 28V15L15 11V28M17 28V8L23 11V28M25 28V17L29 19V28"
              stroke="#F3E2B8"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-300/90">
            Open-World Life &amp; Romance Sim
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.02] drop-shadow-md">
          NAUGHTY CITY
          <span className="block text-xl sm:text-2xl font-bold tracking-[0.22em] text-amber-300 mt-1">
            3D SIMULATOR
          </span>
        </h1>
      </div>

      {/* Left-Aligned Menu Rail (keeps right/center 3D male hero & skyline unobstructed) */}
      <div className="pointer-events-auto w-full max-w-xs sm:max-w-sm bg-[#0c1018]/92 border border-slate-700/70 rounded-2xl p-4 sm:p-5 shadow-2xl">
        <div className="flex flex-col gap-2.5">
          <button
            onClick={() => {
              soundFX.playUiClick();
              onNewGame();
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-bold text-sm tracking-wide transition cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <Play className="w-4 h-4 fill-current" />
              NEW GAME
            </span>
            <span className="text-[11px] font-semibold uppercase opacity-75">Start</span>
          </button>

          <button
            disabled={!saveData}
            onClick={() => {
              soundFX.playUiClick();
              onContinueGame();
            }}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold transition ${
              saveData
                ? 'bg-slate-800/90 hover:bg-slate-700/90 border-slate-600 text-white cursor-pointer'
                : 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-3">
              <RotateCcw className="w-4 h-4" />
              CONTINUE GAME
            </span>
            {saveData ? (
              <span className="text-[11px] text-amber-300 tabular-nums">
                Day {saveData.day} · {formatTime(saveData.timeMinutes)}
              </span>
            ) : (
              <span className="text-[11px] text-slate-500">No Save</span>
            )}
          </button>

          <button
            onClick={() => {
              soundFX.playUiClick();
              onCustomize();
            }}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-600/80 text-slate-100 text-sm font-semibold transition cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <UserCog className="w-4 h-4 text-amber-300" />
              CHARACTER CUSTOMIZATION
            </span>
          </button>

          <button
            onClick={() => {
              soundFX.playUiClick();
              onSettings();
            }}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-600/80 text-slate-100 text-sm font-semibold transition cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <Settings className="w-4 h-4 text-slate-300" />
              SETTINGS
            </span>
          </button>

          <button
            onClick={() => {
              soundFX.playUiClick();
              onExit();
            }}
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-rose-950/70 border border-slate-700/70 hover:border-rose-700/70 text-slate-300 hover:text-rose-200 text-sm font-semibold transition cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <Power className="w-4 h-4" />
              EXIT
            </span>
          </button>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span>Offline Single-Player · 18+ Adult Cast</span>
          <span className="text-slate-300 font-medium">WASD / Touch Joystick</span>
        </div>
      </div>
    </div>
  );
};
