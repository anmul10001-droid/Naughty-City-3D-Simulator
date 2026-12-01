import { NpcProfile, NpcRelationshipState, RelationshipTier } from '../../types/game';

export const NPC_PROFILES: NpcProfile[] = [
  {
    id: 'elena',
    name: 'Elena Morales',
    age: 24,
    role: 'Portrait Photographer',
    bio: 'Warm, expressive street photographer who captures golden-hour portraits around Central Park and Café Solis.',
    personality: 'Warm, observant, effortlessly romantic',
    favoriteSpotId: 'cafe_solis',
    favoriteGiftId: 'rose_bouquet',
    skinTone: '#d6a488',
    hairstyle: 'long_wavy',
    hairColor: '#6f3b24',
    topColor: '#681924',
    bottomColor: '#1e2430',
    shoeColor: '#18181b',
    accentColor: '#d9b56c',
    homePos: { x: -12, z: 8 },
    patrolRadius: 7,
    greetings: [
      'Hey! I was just adjusting my lens for the light here—glad you stopped by.',
      'There you are. The city looks way better when you are walking around it.',
      'Take a breath with me for a second—this street has the best evening breeze.',
    ],
    flirtLines: [
      'You know, you make it very hard to focus on taking photos of buildings.',
      'If I ask you to stand a little closer, is that for composition or just for me?',
      'I love the way you carry yourself. Confident, but actually listening.',
    ],
    kissLines: [
      'Elena steps in close, resting a gentle hand against your jacket before sharing a warm, lingering kiss.',
      'She smiles softly as the city lights blur behind you both, leaning in for a tender kiss.',
    ],
    apartmentLines: [
      'I would love to see the skyline view from your penthouse. Lead the way.',
      'Just the two of us, away from the street noise? That sounds perfect tonight.',
    ],
    dialogueTopics: [
      {
        id: 'photo',
        title: 'Ask about her photography',
        npcPrompt: 'I have been shooting candid city stories this week—sunlight off glass towers, quiet corners in the park.',
        choices: [
          {
            label: 'Tell me what draws your eye most in the city.',
            friendshipDelta: 12,
            romanceDelta: 6,
            npcReply: 'Genuine moments. People dropping their guard when they think nobody is watching—kind of like how you smile.',
          },
          {
            label: 'You should take a portrait of us sometime.',
            friendshipDelta: 8,
            romanceDelta: 11,
            npcReply: 'Careful—once you step in front of my camera, I rarely let my favorite subjects leave.',
          },
        ],
      },
      {
        id: 'coffee',
        title: 'Talk about Café Solis & evenings',
        npcPrompt: 'After sunset, the patio lights at Café Solis feel like a movie set. Do you come by often?',
        choices: [
          {
            label: 'Only when I know I might run into you.',
            friendshipDelta: 6,
            romanceDelta: 12,
            npcReply: 'Smooth—and honestly, I am not complaining at all.',
          },
          {
            label: 'I love grabbing an espresso and watching the skyline.',
            friendshipDelta: 11,
            romanceDelta: 5,
            npcReply: 'Same ritual here. Next round is definitely on our table together.',
          },
        ],
      },
    ],
  },
  {
    id: 'sophia',
    name: 'Sophia Laurent',
    age: 26,
    role: 'Gallery Curator',
    bio: 'Poised contemporary art curator near Bistro Noir with a sharp wit and a weakness for midnight jazz.',
    personality: 'Cultured, perceptive, subtly affectionate',
    favoriteSpotId: 'bistro_noir',
    favoriteGiftId: 'silk_scarf',
    skinTone: '#e6bfa8',
    hairstyle: 'sleek_bob',
    hairColor: '#cfb07a',
    topColor: '#ded6ca',
    bottomColor: '#25262b',
    shoeColor: '#2c1f1a',
    accentColor: '#b89658',
    homePos: { x: 24, z: -18 },
    patrolRadius: 8,
    greetings: [
      'Good timing. I just stepped out of the gallery for fresh air.',
      'You have an uncanny knack for appearing right when the evening gets interesting.',
      'Hello, stranger—though I think we are well past strangers now.',
    ],
    flirtLines: [
      'In a room full of modern sculpture, you are still the most composed silhouette on the block.',
      'Careful with that look. Curators are trained to recognize rare treasures.',
      'Dinner at Bistro Noir sounds infinitely better with you across the table.',
    ],
    kissLines: [
      'Sophia brushes a strand of blonde hair behind her ear and meets you in a poised, affectionate kiss.',
      'She laughs softly against your lips, holding your lapel as street lamps glow overhead.',
    ],
    apartmentLines: [
      'I have been curious about your taste in interiors. Pour us something nice upstairs?',
      'A private night overlooking the city sounds far better than another gallery reception.',
    ],
    dialogueTopics: [
      {
        id: 'art',
        title: 'Discuss art & architecture',
        npcPrompt: 'Most people walk past these towers without noticing how the dusk light hits the brushed steel.',
        choices: [
          {
            label: 'Teach me what to look for—I want to see it your way.',
            friendshipDelta: 12,
            romanceDelta: 7,
            npcReply: 'Now that is attractive. Curiosity is rarer than people think.',
          },
          {
            label: 'I noticed the light—though you caught my attention first.',
            friendshipDelta: 7,
            romanceDelta: 12,
            npcReply: 'Very bold. Fortunately for you, I appreciate directness.',
          },
        ],
      },
      {
        id: 'dining',
        title: 'Mention Bistro Noir',
        npcPrompt: 'Bistro Noir has a quiet corner booth with warm candlelight. Have you tried their tasting menu?',
        choices: [
          {
            label: 'Not yet—I was saving it for the right company.',
            friendshipDelta: 8,
            romanceDelta: 13,
            npcReply: 'Then consider my schedule remarkably open.',
          },
          {
            label: 'Their espresso martini is legendary.',
            friendshipDelta: 11,
            romanceDelta: 5,
            npcReply: 'Good taste confirmed. We should toast to that soon.',
          },
        ],
      },
    ],
  },
  {
    id: 'maya',
    name: 'Maya Brooks',
    age: 23,
    role: 'Indie DJ & Barista',
    bio: 'Energetic vinyl collector who spins rooftop sets on weekends and knows every shortcut in the city.',
    personality: 'Playful, spontaneous, music-obsessed',
    favoriteSpotId: 'central_park',
    favoriteGiftId: 'artisan_latte',
    skinTone: '#9e6847',
    hairstyle: 'high_ponytail',
    hairColor: '#291b16',
    topColor: '#2c485c',
    bottomColor: '#1d2229',
    shoeColor: '#eceef2',
    accentColor: '#d96b43',
    homePos: { x: -24, z: -20 },
    patrolRadius: 10,
    greetings: [
      'Yo! Just finished testing a new playlist—what is the move today?',
      'Look who finally left the penthouse! Ready to cruise the block?',
      'Hey! Tell me you brought good vibes, because my shift just ended.',
    ],
    flirtLines: [
      'Okay, not gonna lie, that outfit actually suits you way too well.',
      'If you drive me down the avenue tonight, I promise to control the aux.',
      'You have got this calm energy that totally balances out my chaos.',
    ],
    kissLines: [
      'Maya grins, hooks her fingers into your collar, and pulls you into a playful, electric kiss.',
      'She leans up on her toes with a bright laugh before kissing you right under the park trees.',
    ],
    apartmentLines: [
      'Wait, you actually have a penthouse here? Let’s go check out that view!',
      'Throw on some music upstairs and I am totally in.',
    ],
    dialogueTopics: [
      {
        id: 'music',
        title: 'Talk music & night rides',
        npcPrompt: 'Nothing beats cruising past neon storefronts at midnight with deep house playing low.',
        choices: [
          {
            label: 'Hop on my ride anytime—I know the best skyline loop.',
            friendshipDelta: 10,
            romanceDelta: 10,
            npcReply: 'Say less! Keep a helmet or a passenger seat warm for me.',
          },
          {
            label: 'Send me your weekend rooftop setlist.',
            friendshipDelta: 13,
            romanceDelta: 4,
            npcReply: 'Done. You get early VIP access before anyone else.',
          },
        ],
      },
      {
        id: 'park',
        title: 'Chat about Central Park fountain',
        npcPrompt: 'When the park fountain lights turn on at dusk, it is honestly my favorite spot to recharge.',
        choices: [
          {
            label: 'Let’s sit by the water for a bit and unwind.',
            friendshipDelta: 12,
            romanceDelta: 8,
            npcReply: 'Deal. Sometimes slowing down with the right person beats any party.',
          },
          {
            label: 'It is even better when the park clears out at night.',
            friendshipDelta: 7,
            romanceDelta: 11,
            npcReply: 'Ooh, mysterious. I like where your head is at.',
          },
        ],
      },
    ],
  },
  {
    id: 'chloe',
    name: 'Chloe Sterling',
    age: 27,
    role: 'Urban Architect',
    bio: 'Confident lead architect designing the Waterfront Plaza towers; sharp, ambitious, and deeply affectionate once you earn her trust.',
    personality: 'Confident, poised, deeply loyal',
    favoriteSpotId: 'vogue_shop',
    favoriteGiftId: 'gold_pendant',
    skinTone: '#d9ab8f',
    hairstyle: 'layered_waves',
    hairColor: '#6b2f20',
    topColor: '#23332d',
    bottomColor: '#282b30',
    shoeColor: '#19191c',
    accentColor: '#d4af37',
    homePos: { x: 20, z: 18 },
    patrolRadius: 9,
    greetings: [
      'Glad I caught you between site reviews. How is the city treating you?',
      'Always good seeing a familiar face out on the avenue.',
      'You look like someone who knows how to unwind after a long day.',
    ],
    flirtLines: [
      'I spend all day designing skylines, yet somehow you still steal my focus.',
      'Careful—I take quality very seriously, and you are making quite an impression.',
      'Walk with me for a block. Let’s pretend neither of us has a calendar.',
    ],
    kissLines: [
      'Chloe places a warm palm against your cheek, holding your gaze before a slow, confident kiss.',
      'She exhales softly and leans into you, sharing a deep, unhurried kiss beside the boutique lights.',
    ],
    apartmentLines: [
      'I designed half the balconies on that tower—let’s see how yours looks from the inside.',
      'A quiet evening at your place sounds like exactly what I needed tonight.',
    ],
    dialogueTopics: [
      {
        id: 'skyline',
        title: 'Ask about her skyline projects',
        npcPrompt: 'We just finished the glass penthouse terrace at Skyline Residences. The evening light up there is unreal.',
        choices: [
          {
            label: 'Come up sometime and tell me if I styled my place right.',
            friendshipDelta: 8,
            romanceDelta: 12,
            npcReply: 'Is that a design critique or an invitation? Either way, yes.',
          },
          {
            label: 'Your work gives this whole district its character.',
            friendshipDelta: 13,
            romanceDelta: 6,
            npcReply: 'Thank you—hearing someone actually notice the details means a lot.',
          },
        ],
      },
      {
        id: 'fashion',
        title: 'Chat near Vogue & Co.',
        npcPrompt: 'I always check the window displays at Vogue & Co. when I need a break from blueprints.',
        choices: [
          {
            label: 'Let me spoil you with something nice from the boutique.',
            friendshipDelta: 6,
            romanceDelta: 13,
            npcReply: 'Look at you being generous. I certainly won’t stop you.',
          },
          {
            label: 'You already outshine everything in that window.',
            friendshipDelta: 9,
            romanceDelta: 11,
            npcReply: 'Okay, that earned you a real smile.',
          },
        ],
      },
    ],
  },
];

export function createInitialRelationships(): Record<string, NpcRelationshipState> {
  const result: Record<string, NpcRelationshipState> = {};
  for (const npc of NPC_PROFILES) {
    result[npc.id] = {
      id: npc.id,
      friendship: 20,
      romance: 5,
      datesCompleted: 0,
      kissed: false,
      apartmentVisited: false,
      lastMessage: `Hey! Let me know if you want to grab coffee or hang out in the city.`,
      mood: 'Warm',
    };
  }
  return result;
}

export function getRelationshipTier(friendship: number, romance: number): RelationshipTier {
  if (romance >= 75 && friendship >= 65) return 'Partner';
  if (romance >= 45 && friendship >= 45) return 'Dating';
  if (romance >= 22 || friendship >= 60) return 'Close Crush';
  if (friendship >= 35) return 'Friend';
  if (friendship >= 15) return 'Acquaintance';
  return 'Stranger';
}
