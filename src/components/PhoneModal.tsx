import React, { useState } from 'react';
import { Smartphone, Heart, Clock, ShoppingBag, X, Send, MapPin } from 'lucide-react';
import { NpcRelationshipState, PlayerAppearance, HudSnapshot } from '../types/game';
import { NPC_PROFILES, getRelationshipTier } from '../game/data/npcs';
import { GIFT_ITEMS } from '../game/data/customization';
import { soundFX } from '../game/audio';

interface PhoneModalProps {
  hud: HudSnapshot;
  appearance: PlayerAppearance;
  relationships: Record<string, NpcRelationshipState>;
  inventory: Record<string, number>;
  onClose: () => void;
  onSendMessage: (npcId: string, kind: 'friendly' | 'flirty') => void;
  onSkipTime: (minutes: number) => void;
  onWorkShift: () => void;
  onNavigateTo: (x: number, z: number, label: string) => void;
}

export const PhoneModal: React.FC<PhoneModalProps> = ({
  hud,
  appearance,
  relationships,
  inventory,
  onClose,
  onSendMessage,
  onSkipTime,
  onWorkShift,
  onNavigateTo,
}) => {
  const [tab, setTab] = useState<'contacts' | 'bag' | 'city'>('contacts');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-md bg-[#0c1018] border-2 border-slate-700 rounded-3xl p-4 sm:p-5 shadow-2xl max-h-[86vh] flex flex-col">
        {/* Phone Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-amber-300" />
            <span className="text-sm font-bold text-white">NaughtyOS Phone</span>
          </div>
          <button
            onClick={() => {
              soundFX.playUiClick();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 mb-3 bg-slate-900 p-1 rounded-xl">
          <button
            onClick={() => {
              soundFX.playUiClick();
              setTab('contacts');
            }}
            className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'contacts' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
            }`}
          >
            Contacts
          </button>
          <button
            onClick={() => {
              soundFX.playUiClick();
              setTab('bag');
            }}
            className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'bag' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
            }`}
          >
            Bag &amp; Cash
          </button>
          <button
            onClick={() => {
              soundFX.playUiClick();
              setTab('city');
            }}
            className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'city' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
            }`}
          >
            Schedule
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 pr-1 space-y-2.5">
          {tab === 'contacts' &&
            NPC_PROFILES.map((npc) => {
              const rel = relationships[npc.id];
              const tier = getRelationshipTier(rel.friendship, rel.romance);
              const pos = hud.npcPositions.find((p) => p.id === npc.id);
              return (
                <div
                  key={npc.id}
                  className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-white">
                        {npc.name}{' '}
                        <span className="text-[11px] font-normal text-slate-400">({npc.age})</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{npc.role}</div>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-200">
                      {tier}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 italic">“{rel.lastMessage}”</p>

                  <div className="flex items-center gap-3 text-[11px] tabular-nums">
                    <span className="text-sky-300 font-semibold">Friend {rel.friendship}</span>
                    <span className="text-rose-300 font-semibold flex items-center gap-1">
                      <Heart className="w-3 h-3" /> Romance {rel.romance}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      onClick={() => {
                        soundFX.playChime('warm');
                        onSendMessage(npc.id, 'friendly');
                      }}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <Send className="w-3 h-3 text-sky-300" />
                      Text
                    </button>
                    <button
                      onClick={() => {
                        soundFX.playChime('warm');
                        onSendMessage(npc.id, 'flirty');
                      }}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      <Heart className="w-3 h-3" />
                      Flirt Text
                    </button>
                    {pos && (
                      <button
                        onClick={() => {
                          soundFX.playUiClick();
                          onNavigateTo(pos.x + 1.5, pos.z + 1.5, npc.name);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-semibold cursor-pointer flex items-center gap-1"
                        title="Meet Nearby"
                      >
                        <MapPin className="w-3 h-3" />
                        Meet
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {tab === 'bag' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {appearance.name} · Male · Age {appearance.age}
                  </div>
                  <div className="text-lg font-bold text-emerald-400 tabular-nums">${hud.cash}</div>
                </div>
                <button
                  onClick={() => {
                    soundFX.playChime('cash');
                    onWorkShift();
                  }}
                  className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Freelance Gig (+$95)
                </button>
              </div>

              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" />
                Gifts Inventory
              </div>
              {GIFT_ITEMS.map((item) => {
                const count = inventory[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{item.name}</div>
                      <div className="text-[10px] text-slate-400">{item.description}</div>
                    </div>
                    <span className="font-bold text-amber-300 tabular-nums">x{count}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'city' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Clock className="w-4 h-4 text-amber-300" />
                  Advance City Time
                </div>
                <p className="text-[11px] text-slate-400">
                  Switch smoothly between sunlit daytime and neon-lit evening dates.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      soundFX.playUiClick();
                      onSkipTime(180);
                    }}
                    className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    +3 Hours
                  </button>
                  <button
                    onClick={() => {
                      soundFX.playUiClick();
                      onSkipTime(360);
                    }}
                    className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    +6 Hours (Day/Night)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
