import React from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { GiftItem } from '../types/game';
import { GIFT_ITEMS } from '../game/data/customization';
import { soundFX } from '../game/audio';

interface ShopModalProps {
  cash: number;
  inventory: Record<string, number>;
  title: string;
  onBuy: (item: GiftItem) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  cash,
  inventory,
  title,
  onBuy,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-md bg-[#0c1018] border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-300" />
              {title}
            </h3>
            <p className="text-xs text-emerald-400 font-bold tabular-nums">Your Cash: ${cash}</p>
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

        <div className="space-y-2">
          {GIFT_ITEMS.map((item) => {
            const affordable = cash >= item.price;
            const owned = inventory[item.id] || 0;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800"
              >
                <div>
                  <div className="text-xs font-bold text-white">
                    {item.name}{' '}
                    {owned > 0 && (
                      <span className="text-amber-300 font-normal">(Owned: {owned})</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">{item.description}</div>
                  <div className="text-[10px] text-rose-300 mt-0.5">
                    +{item.friendshipBoost} Friendship · +{item.romanceBoost} Romance
                  </div>
                </div>
                <button
                  disabled={!affordable}
                  onClick={() => {
                    soundFX.playChime('cash');
                    onBuy(item);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-bold shrink-0 tabular-nums ${
                    affordable
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  ${item.price}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
