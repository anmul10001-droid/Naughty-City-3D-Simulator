import React from 'react';
import { X, Navigation, Car, Heart, Home, Coffee, ShoppingBag, Trees, Utensils, Music } from 'lucide-react';
import { HudSnapshot } from '../types/game';
import { NPC_PROFILES } from '../game/data/npcs';
import { soundFX } from '../game/audio';

interface MapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
}

const MAP_SPOTS = [
  { id: 'apartment', name: 'Skyline Penthouse', x: -22, z: -10, icon: Home, color: 'text-amber-300' },
  { id: 'cafe_solis', name: 'Café Solis', x: -12.5, z: 14.5, icon: Coffee, color: 'text-orange-300' },
  { id: 'bistro_noir', name: 'Bistro Noir', x: 20, z: -11.5, icon: Utensils, color: 'text-rose-300' },
  { id: 'vogue_shop', name: 'Vogue & Co. Boutique', x: 20, z: 11.5, icon: ShoppingBag, color: 'text-emerald-300' },
  { id: 'velvet_club', name: 'Velvet Lounge', x: 29.8, z: 19.5, icon: Music, color: 'text-fuchsia-300' },
  { id: 'central_park', name: 'Central Park', x: -34, z: 25, icon: Trees, color: 'text-green-400' },
];

export const MapModal: React.FC<MapModalProps> = ({ hud, onClose, onFastTravel }) => {
  // Convert world -60..60 to percentage 0..100
  const toPct = (v: number) => ((v + 60) / 120) * 100;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-2xl bg-[#0c1018] border border-slate-700 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Navigation className="w-4 h-4 text-sky-300" />
              Naughty City Map
            </h2>
            <p className="text-[11px] text-slate-400">
              Tap any venue or NPC pin to fast-travel there instantly
            </p>
          </div>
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

        {/* 2D City Grid Map */}
        <div className="relative w-full aspect-square max-h-[54vh] bg-[#1a202c] rounded-xl border border-slate-700 overflow-hidden mx-auto">
          {/* Four City Blocks */}
          <div className="absolute top-[10%] left-[10%] w-[34%] h-[34%] bg-[#262d3b] rounded border border-slate-600/50" />
          <div className="absolute top-[10%] right-[10%] w-[34%] h-[34%] bg-[#262d3b] rounded border border-slate-600/50" />
          <div className="absolute bottom-[10%] left-[10%] w-[34%] h-[34%] bg-[#233329] rounded border border-emerald-700/40" />
          <div className="absolute bottom-[10%] right-[10%] w-[34%] h-[34%] bg-[#262d3b] rounded border border-slate-600/50" />

          {/* Road Centerlines */}
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-6 bg-[#11151d]" />
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-6 bg-[#11151d]" />

          {/* Venue Pins */}
          {MAP_SPOTS.map((spot) => {
            const Icon = spot.icon;
            return (
              <button
                key={spot.id}
                onClick={() => {
                  soundFX.playUiClick();
                  onFastTravel(spot.x, spot.z, spot.name);
                  onClose();
                }}
                style={{ left: `${toPct(spot.x)}%`, top: `${toPct(spot.z)}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer"
              >
                <span className="p-1.5 rounded-lg bg-[#0c1018] border border-slate-600 group-hover:border-amber-400 shadow">
                  <Icon className={`w-3.5 h-3.5 ${spot.color}`} />
                </span>
                <span className="mt-0.5 text-[9px] font-bold text-slate-200 bg-[#0c1018]/90 px-1.5 py-0.5 rounded whitespace-nowrap">
                  {spot.name}
                </span>
              </button>
            );
          })}

          {/* Vehicle Pins */}
          {hud.vehiclePositions.map((v) => (
            <button
              key={v.id}
              onClick={() => {
                soundFX.playUiClick();
                onFastTravel(v.x + 1.8, v.z, v.name);
                onClose();
              }}
              style={{ left: `${toPct(v.x)}%`, top: `${toPct(v.z)}%` }}
              title={v.name}
              className="absolute -translate-x-1/2 -translate-y-1/2 p-1 rounded bg-sky-950 border border-sky-400 text-sky-300 cursor-pointer"
            >
              <Car className="w-3 h-3" />
            </button>
          ))}

          {/* Adult NPC Pins */}
          {hud.npcPositions.map((p) => {
            const npc = NPC_PROFILES.find((n) => n.id === p.id);
            if (!npc) return null;
            return (
              <button
                key={p.id}
                onClick={() => {
                  soundFX.playUiClick();
                  onFastTravel(p.x + 1.4, p.z + 1.4, npc.name);
                  onClose();
                }}
                style={{ left: `${toPct(p.x)}%`, top: `${toPct(p.z)}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-600 border border-rose-300 text-white text-[9px] font-bold shadow cursor-pointer"
              >
                <Heart className="w-2.5 h-2.5 fill-current" />
                {npc.name.split(' ')[0]}
              </button>
            );
          })}

          {/* Player Marker */}
          {!hud.inApartment && (
            <div
              style={{ left: `${toPct(hud.playerX)}%`, top: `${toPct(hud.playerZ)}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-amber-400 border-2 border-white shadow-lg"
              title="You"
            />
          )}
        </div>
      </div>
    </div>
  );
};
