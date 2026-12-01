import React, { useState } from 'react';
import { Heart, MessageCircle, Gift, CalendarHeart, Sparkles, Home, X } from 'lucide-react';
import {
  GiftItem,
  NpcProfile,
  NpcRelationshipState,
  WorldLocation,
} from '../types/game';
import { GIFT_ITEMS } from '../game/data/customization';
import { getRelationshipTier } from '../game/data/npcs';
import { soundFX } from '../game/audio';

interface DialogueModalProps {
  npc: NpcProfile;
  relationship: NpcRelationshipState;
  inventory: Record<string, number>;
  inApartment: boolean;
  onClose: () => void;
  onUpdateRelationship: (
    npcId: string,
    friendshipDelta: number,
    romanceDelta: number,
    opts?: { kissed?: boolean; apartmentVisited?: boolean; mood?: NpcRelationshipState['mood'] }
  ) => void;
  onGiveGift: (npcId: string, gift: GiftItem) => void;
  onStartDate: (npcId: string, venue: WorldLocation) => void;
  onTriggerKiss: (npcId: string) => void;
  onInviteToApartment: (npcId: string) => void;
  onRomanticEvening: (npcId: string) => void;
}

const DATE_VENUES: WorldLocation[] = [
  {
    id: 'cafe_solis',
    name: 'Café Solis',
    category: 'cafe',
    x: -12.5,
    z: 14.5,
    interactRadius: 3.8,
    description: 'Outdoor espresso patio',
    actionLabel: 'Enjoy Date',
  },
  {
    id: 'bistro_noir',
    name: 'Bistro Noir',
    category: 'restaurant',
    x: 20,
    z: -11.5,
    interactRadius: 3.6,
    description: 'Candlelit dinner spot',
    actionLabel: 'Enjoy Date',
  },
  {
    id: 'central_park',
    name: 'Central Park Fountain',
    category: 'park',
    x: -34,
    z: 25,
    interactRadius: 4.5,
    description: 'Scenic park walk',
    actionLabel: 'Enjoy Date',
  },
];

export const DialogueModal: React.FC<DialogueModalProps> = ({
  npc,
  relationship,
  inventory,
  inApartment,
  onClose,
  onUpdateRelationship,
  onGiveGift,
  onStartDate,
  onTriggerKiss,
  onInviteToApartment,
  onRomanticEvening,
}) => {
  const [line, setLine] = useState<string>(
    npc.greetings[Math.floor(Math.random() * npc.greetings.length)]
  );
  const [activeTab, setActiveTab] = useState<'main' | 'topics' | 'gifts' | 'date'>('main');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  const tier = getRelationshipTier(relationship.friendship, relationship.romance);
  const canKiss = relationship.friendship >= 35 && relationship.romance >= 25;
  const canInviteApt = relationship.friendship >= 45 && relationship.romance >= 45;

  const ownedGifts = GIFT_ITEMS.filter((g) => (inventory[g.id] || 0) > 0);
  const activeTopic = npc.dialogueTopics.find((t) => t.id === selectedTopicId);

  const handleFlirt = () => {
    soundFX.playChime('warm');
    const flirtLine = npc.flirtLines[Math.floor(Math.random() * npc.flirtLines.length)];
    if (relationship.friendship < 20) {
      setLine(`${npc.name} smiles politely: "Easy there—let's get to know each other a little more first."`);
      onUpdateRelationship(npc.id, 3, 2, { mood: 'Warm' });
    } else {
      setLine(flirtLine);
      onUpdateRelationship(npc.id, 4, 9, { mood: 'Flirty' });
    }
  };

  const handleKiss = () => {
    if (!canKiss) {
      soundFX.playUiClick();
      setLine(
        `"I like where this is going, let's spend a little more time together first." (Requires Friendship 35 & Romance 25)`
      );
      return;
    }
    const kLine = npc.kissLines[Math.floor(Math.random() * npc.kissLines.length)];
    setLine(kLine);
    onUpdateRelationship(npc.id, 5, 12, { kissed: true, mood: 'Affectionate' });
    onTriggerKiss(npc.id);
  };

  const handleApartmentInvite = () => {
    if (!canInviteApt) {
      soundFX.playUiClick();
      setLine(
        `"Maybe after a date or two when we're closer." (Requires Friendship 45 & Romance 45)`
      );
      return;
    }
    soundFX.playChime('romance');
    const aLine = npc.apartmentLines[Math.floor(Math.random() * npc.apartmentLines.length)];
    setLine(aLine);
    onInviteToApartment(npc.id);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 p-3 sm:p-6 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-2xl bg-[#0c1018]/96 border border-slate-700/85 rounded-2xl p-4 sm:p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-white">{npc.name}</h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                Age {npc.age} · {npc.role}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200">
                {tier}
              </span>
            </div>

            {/* Friendship & Romance Meters */}
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <div className="flex items-center gap-2">
                <span className="text-sky-300 font-semibold">Friendship</span>
                <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${relationship.friendship}%` }}
                  />
                </div>
                <span className="text-slate-200 font-bold">{relationship.friendship}</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-rose-300 font-semibold">Romance</span>
                <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-400"
                    style={{ width: `${relationship.romance}%` }}
                  />
                </div>
                <span className="text-slate-200 font-bold">{relationship.romance}</span>
              </div>
            </div>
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

        {/* NPC Dialogue Line */}
        <div className="my-3.5 px-4 py-3 rounded-xl bg-slate-900/90 border border-slate-800 text-sm text-slate-100 leading-relaxed">
          {line}
        </div>

        {/* Action Areas */}
        {activeTab === 'main' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              onClick={() => {
                soundFX.playUiClick();
                setSelectedTopicId(null);
                setActiveTab('topics');
              }}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 text-sky-300" />
              Chat Topics
            </button>

            <button
              onClick={handleFlirt}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              Flirt
            </button>

            <button
              onClick={() => {
                soundFX.playUiClick();
                setActiveTab('gifts');
              }}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Gift className="w-4 h-4 text-emerald-300" />
              Give Gift ({ownedGifts.length})
            </button>

            <button
              onClick={() => {
                soundFX.playUiClick();
                setActiveTab('date');
              }}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              <CalendarHeart className="w-4 h-4 text-rose-300" />
              Go on a Date
            </button>

            <button
              onClick={handleKiss}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                canKiss
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-slate-900 border border-slate-800 text-slate-400'
              }`}
            >
              <Heart className="w-4 h-4" />
              Kiss {canKiss ? '' : '(Locked)'}
            </button>

            {!inApartment ? (
              <button
                onClick={handleApartmentInvite}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  canInviteApt
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-slate-900 border border-slate-800 text-slate-400'
                }`}
              >
                <Home className="w-4 h-4" />
                Invite to Penthouse
              </button>
            ) : (
              <button
                onClick={() => {
                  soundFX.playChime('romance');
                  onRomanticEvening(npc.id);
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                <Heart className="w-4 h-4 fill-current" />
                Romantic Evening
              </button>
            )}
          </div>
        )}

        {activeTab === 'topics' && (
          <div className="flex flex-col gap-2">
            {!activeTopic ? (
              <>
                {npc.dialogueTopics.map((topic) => (
                  <button
                    key={topic.id}
                    onClick={() => {
                      soundFX.playUiClick();
                      setSelectedTopicId(topic.id);
                      setLine(topic.npcPrompt);
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    {topic.title}
                  </button>
                ))}
                <button
                  onClick={() => setActiveTab('main')}
                  className="self-start text-xs text-slate-400 hover:text-white mt-1 cursor-pointer"
                >
                  ← Back
                </button>
              </>
            ) : (
              <>
                {activeTopic.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      soundFX.playChime('warm');
                      setLine(ch.npcReply);
                      onUpdateRelationship(npc.id, ch.friendshipDelta, ch.romanceDelta);
                      setSelectedTopicId(null);
                      setActiveTab('main');
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-xs font-medium text-amber-100 cursor-pointer"
                  >
                    “{ch.label}”
                  </button>
                ))}
                <button
                  onClick={() => setSelectedTopicId(null)}
                  className="self-start text-xs text-slate-400 hover:text-white mt-1 cursor-pointer"
                >
                  ← Other Topics
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === 'gifts' && (
          <div className="flex flex-col gap-2">
            {ownedGifts.length === 0 ? (
              <div className="text-xs text-slate-400 py-2">
                Your bag has no gifts yet. Visit <span className="text-amber-300">Vogue &amp; Co. Boutique</span> or{' '}
                <span className="text-amber-300">Café Solis</span> in the city to buy gifts.
              </div>
            ) : (
              ownedGifts.map((gift) => (
                <button
                  key={gift.id}
                  onClick={() => {
                    soundFX.playChime('romance');
                    onGiveGift(npc.id, gift);
                    const isFav = npc.favoriteGiftId === gift.id;
                    setLine(
                      isFav
                        ? `“Wait—${gift.name}? That is literally my favorite! Thank you so much.”`
                        : `“That is so thoughtful of you! I really love this ${gift.name}.”`
                    );
                    setActiveTab('main');
                  }}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white cursor-pointer"
                >
                  <span className="font-semibold">
                    {gift.name} (x{inventory[gift.id]})
                  </span>
                  <span className="text-emerald-300">
                    +{gift.friendshipBoost} Friend · +{gift.romanceBoost} Romance
                  </span>
                </button>
              ))
            )}
            <button
              onClick={() => setActiveTab('main')}
              className="self-start text-xs text-slate-400 hover:text-white mt-1 cursor-pointer"
            >
              ← Back
            </button>
          </div>
        )}

        {activeTab === 'date' && (
          <div className="flex flex-col gap-2">
            <div className="text-xs text-slate-400 mb-1">
              Choose a destination—{npc.name.split(' ')[0]} will walk with you there:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DATE_VENUES.map((venue) => (
                <button
                  key={venue.id}
                  onClick={() => {
                    soundFX.playChime('warm');
                    onStartDate(npc.id, venue);
                    onClose();
                  }}
                  className="px-3 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/50 text-left cursor-pointer"
                >
                  <div className="text-xs font-bold text-white">{venue.name}</div>
                  <div className="text-[10px] text-rose-200">{venue.description}</div>
                </button>
              ))}
            </div>
            <button
              onClick={() => setActiveTab('main')}
              className="self-start text-xs text-slate-400 hover:text-white mt-1 cursor-pointer"
            >
              ← Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
