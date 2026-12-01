export type GameScreen = 'menu' | 'customizing' | 'playing' | 'paused' | 'exited';

export type GraphicsQuality = 'high' | 'balanced' | 'android_battery';

export type MaleHairstyleId =
  | 'taper'
  | 'textured_crop'
  | 'swept_back'
  | 'buzz_cut'
  | 'undercut';

export type MaleOutfitId =
  | 'leather_denim'
  | 'tailored_blazer'
  | 'street_hoodie'
  | 'linen_casual'
  | 'charcoal_trench';

export type FemaleHairstyleId =
  | 'long_wavy'
  | 'sleek_bob'
  | 'high_ponytail'
  | 'layered_waves';

export interface PlayerAppearance {
  name: string;
  age: number; // Always >= 25, male
  gender: 'male';
  hairstyle: MaleHairstyleId;
  hairColor: string;
  outfit: MaleOutfitId;
  skinTone: string;
}

export type RelationshipTier =
  | 'Stranger'
  | 'Acquaintance'
  | 'Friend'
  | 'Close Crush'
  | 'Dating'
  | 'Partner';

export interface DialogueNode {
  id: string;
  npcLine: string;
  choices: {
    label: string;
    nextId?: string;
    friendshipDelta?: number;
    romanceDelta?: number;
    energyCost?: number;
    minFriendship?: number;
    minRomance?: number;
    replyLine: string;
  }[];
}

export interface NpcProfile {
  id: string;
  name: string;
  age: number; // Always >= 18
  role: string;
  bio: string;
  personality: string;
  favoriteSpotId: string;
  favoriteGiftId: string;
  skinTone: string;
  hairstyle: FemaleHairstyleId;
  hairColor: string;
  topColor: string;
  bottomColor: string;
  shoeColor: string;
  accentColor: string;
  homePos: { x: number; z: number };
  patrolRadius: number;
  greetings: string[];
  flirtLines: string[];
  kissLines: string[];
  apartmentLines: string[];
  dialogueTopics: {
    id: string;
    title: string;
    npcPrompt: string;
    choices: {
      label: string;
      friendshipDelta: number;
      romanceDelta: number;
      npcReply: string;
    }[];
  }[];
}

export interface NpcRelationshipState {
  id: string;
  friendship: number; // 0..100
  romance: number; // 0..100
  datesCompleted: number;
  kissed: boolean;
  apartmentVisited: boolean;
  lastMessage: string;
  mood: 'Warm' | 'Playful' | 'Flirty' | 'Affectionate';
}

export interface GiftItem {
  id: string;
  name: string;
  price: number;
  friendshipBoost: number;
  romanceBoost: number;
  description: string;
}

export interface WorldLocation {
  id: string;
  name: string;
  category: 'apartment' | 'cafe' | 'restaurant' | 'shop' | 'park';
  x: number;
  z: number;
  interactRadius: number;
  description: string;
  actionLabel: string;
}

export interface ActiveDateState {
  npcId: string;
  venueId: string;
  venueName: string;
  startedAtMinutes: number;
  arrived: boolean;
}

export interface GameSettings {
  quality: GraphicsQuality;
  audioEnabled: boolean;
  audioVolume: number; // 0..1
  cameraSensitivity: number; // 0.4..2.0
  daySpeedMultiplier: number; // 0.5..3.0
}

export interface VehicleInfo {
  id: string;
  name: string;
  type: 'car' | 'motorcycle';
  x: number;
  z: number;
}

export interface HudSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  speed: number;
  energy: number;
  cash: number;
  day: number;
  timeMinutes: number; // 0..1440
  currentZone: string;
  inApartment: boolean;
  drivingVehicleName: string | null;
  nearbyNpcId: string | null;
  nearbyNpcName: string | null;
  nearbyNpcDistance: number;
  nearbyLocation: WorldLocation | null;
  nearbyVehicle: VehicleInfo | null;
  isSprinting: boolean;
  npcPositions: { id: string; x: number; z: number }[];
  vehiclePositions: { id: string; name: string; type: 'car' | 'motorcycle'; x: number; z: number }[];
}

export interface SaveGameData {
  version: number;
  savedAt: string;
  appearance: PlayerAppearance;
  cash: number;
  energy: number;
  day: number;
  timeMinutes: number;
  playerPos: { x: number; z: number; yaw: number };
  inventory: Record<string, number>;
  relationships: Record<string, NpcRelationshipState>;
  settings: GameSettings;
}
