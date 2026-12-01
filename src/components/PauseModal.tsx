import React from 'react';
import { Play, Save, Settings, LogOut } from 'lucide-react';
import { soundFX } from '../game/audio';

interface PauseModalProps {
  onResume: () => void;
  onSave: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onSave,
  onSettings,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-xs bg-[#0c1018] border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-2.5">
        <h2 className="text-lg font-black tracking-wide text-white text-center mb-3">
          GAME PAUSED
        </h2>

        <button
          onClick={() => {
            soundFX.playUiClick();
            onResume();
          }}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          RESUME
        </button>

        <button
          onClick={() => {
            soundFX.playChime('warm');
            onSave();
          }}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
        >
          <Save className="w-4 h-4 text-emerald-300" />
          SAVE PROGRESS
        </button>

        <button
          onClick={() => {
            soundFX.playUiClick();
            onSettings();
          }}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
        >
          <Settings className="w-4 h-4 text-slate-300" />
          SETTINGS
        </button>

        <button
          onClick={() => {
            soundFX.playUiClick();
            onMainMenu();
          }}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 text-rose-200 font-semibold text-xs cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          MAIN MENU
        </button>
      </div>
    </div>
  );
};
