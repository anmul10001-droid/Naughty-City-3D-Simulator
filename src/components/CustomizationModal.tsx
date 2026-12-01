import React, { useRef } from 'react';
import { ArrowLeft, Check, User } from 'lucide-react';
import { PlayerAppearance } from '../types/game';
import {
  MALE_HAIR_COLORS,
  MALE_HAIRSTYLES,
  MALE_OUTFITS,
  MALE_SKIN_TONES,
} from '../game/data/customization';
import { soundFX } from '../game/audio';

interface CustomizationModalProps {
  appearance: PlayerAppearance;
  onChange: (next: PlayerAppearance) => void;
  onRotatePreview: (dx: number) => void;
  onBack: () => void;
}

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  appearance,
  onChange,
  onRotatePreview,
  onBack,
}) => {
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col sm:flex-row justify-between p-4 sm:p-6">
      {/* Open Right/Center Drag Area to Rotate 3D Male Character */}
      <div
        className="pointer-events-auto flex-1 min-h-[220px] sm:order-2 flex items-end justify-center pb-3 cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          dragRef.current.lastX = e.clientX;
          onRotatePreview(dx * 1.4);
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        <div className="px-3.5 py-1.5 rounded-lg bg-[#0c1018]/85 border border-slate-700/70 text-xs text-slate-300">
          Drag here to rotate character
        </div>
      </div>

      {/* Left Customization Panel */}
      <div className="pointer-events-auto sm:order-1 w-full sm:w-[370px] max-h-[64vh] sm:max-h-full overflow-y-auto bg-[#0c1018]/94 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <User className="w-4 h-4 text-amber-300" />
              Character Customization
            </h2>
            <p className="text-xs text-slate-400">Male Protagonist · Age {appearance.age}</p>
          </div>
          <button
            onClick={() => {
              soundFX.playUiClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Done
          </button>
        </div>

        {/* Name */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            First &amp; Last Name
          </label>
          <input
            type="text"
            maxLength={24}
            value={appearance.name}
            onChange={(e) => onChange({ ...appearance, name: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Skin Tone */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Skin Tone
          </label>
          <div className="flex items-center gap-2.5">
            {MALE_SKIN_TONES.map((tone) => (
              <button
                key={tone.hex}
                title={tone.label}
                onClick={() => {
                  soundFX.playUiClick();
                  onChange({ ...appearance, skinTone: tone.hex });
                }}
                className={`w-8 h-8 rounded-full border-2 transition cursor-pointer ${
                  appearance.skinTone === tone.hex
                    ? 'border-amber-400 scale-110'
                    : 'border-slate-700'
                }`}
                style={{ backgroundColor: tone.hex }}
              />
            ))}
          </div>
        </div>

        {/* Hairstyle */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Hairstyle
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {MALE_HAIRSTYLES.map((hs) => {
              const active = appearance.hairstyle === hs.id;
              return (
                <button
                  key={hs.id}
                  onClick={() => {
                    soundFX.playUiClick();
                    onChange({ ...appearance, hairstyle: hs.id });
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-400/15 border-amber-400 text-white'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">{hs.label}</div>
                    <div className="text-[10px] text-slate-400">{hs.description}</div>
                  </div>
                  {active && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hair Color */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Hair Color
          </label>
          <div className="flex items-center gap-2.5">
            {MALE_HAIR_COLORS.map((hc) => (
              <button
                key={hc.hex}
                title={hc.label}
                onClick={() => {
                  soundFX.playUiClick();
                  onChange({ ...appearance, hairColor: hc.hex });
                }}
                className={`w-8 h-8 rounded-full border-2 transition cursor-pointer ${
                  appearance.hairColor === hc.hex
                    ? 'border-amber-400 scale-110'
                    : 'border-slate-700'
                }`}
                style={{ backgroundColor: hc.hex }}
              />
            ))}
          </div>
        </div>

        {/* Outfit */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Clothing &amp; Style
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {MALE_OUTFITS.map((outfit) => {
              const active = appearance.outfit === outfit.id;
              return (
                <button
                  key={outfit.id}
                  onClick={() => {
                    soundFX.playUiClick();
                    onChange({ ...appearance, outfit: outfit.id });
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-400/15 border-amber-400 text-white'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded border border-slate-600 shrink-0"
                      style={{ backgroundColor: outfit.jacketColor }}
                    />
                    <div>
                      <div className="text-xs font-semibold">{outfit.label}</div>
                      <div className="text-[10px] text-slate-400">{outfit.description}</div>
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
