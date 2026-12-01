import React from 'react';
import { Settings, Volume2, Smartphone, X } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../types/game';
import { soundFX } from '../game/audio';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const qualities: { id: GraphicsQuality; label: string; desc: string }[] = [
    { id: 'high', label: 'High PBR', desc: 'Full resolution, soft shadows & antialiasing' },
    { id: 'balanced', label: 'Balanced', desc: 'Smooth 60fps on mid-range Android devices' },
    { id: 'android_battery', label: 'Android Saver', desc: '1x pixel scale, lower battery drain' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-md bg-[#0c1018] border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-amber-300" />
            Settings &amp; Android Optimization
          </h2>
          <button
            onClick={() => {
              soundFX.playUiClick();
              onClose();
            }}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Graphics Quality */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            3D Graphics Quality
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {qualities.map((q) => (
              <button
                key={q.id}
                onClick={() => {
                  soundFX.playUiClick();
                  onChange({ ...settings, quality: q.id });
                }}
                className={`px-3 py-2 rounded-xl border text-left cursor-pointer ${
                  settings.quality === q.id
                    ? 'bg-amber-400/15 border-amber-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <div className="text-xs font-bold">{q.label}</div>
                <div className="text-[10px] text-slate-400">{q.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Audio */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-sky-300" />
              Sound Effects
            </span>
            <button
              onClick={() => {
                onChange({ ...settings, audioEnabled: !settings.audioEnabled });
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                settings.audioEnabled
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {settings.audioEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.audioVolume}
            onChange={(e) => onChange({ ...settings, audioVolume: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        {/* Camera Sensitivity */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300 font-semibold">Camera Sensitivity</span>
            <span className="text-amber-300 tabular-nums">{settings.cameraSensitivity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={settings.cameraSensitivity}
            onChange={(e) =>
              onChange({ ...settings, cameraSensitivity: Number(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </div>

        {/* Day/Night Speed */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300 font-semibold">Day / Night Cycle Speed</span>
            <span className="text-amber-300 tabular-nums">{settings.daySpeedMultiplier.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={3.0}
            step={0.5}
            value={settings.daySpeedMultiplier}
            onChange={(e) =>
              onChange({ ...settings, daySpeedMultiplier: Number(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </div>

        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
          <Smartphone className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            Android APK build files are included in <code className="text-slate-200">/android</code>.
            See <code className="text-slate-200">ANDROID_BUILD.md</code> for Gradle build commands.
          </span>
        </div>
      </div>
    </div>
  );
};
