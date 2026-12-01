import { GiftItem, MaleHairstyleId, MaleOutfitId } from '../../types/game';

export interface HairstyleOption {
  id: MaleHairstyleId;
  label: string;
  description: string;
}

export interface OutfitOption {
  id: MaleOutfitId;
  label: string;
  description: string;
  jacketColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
}

export const MALE_HAIRSTYLES: HairstyleOption[] = [
  {
    id: 'taper',
    label: 'Classic Taper',
    description: 'Clean executive side-part with tapered sides',
  },
  {
    id: 'textured_crop',
    label: 'Textured Crop',
    description: 'Modern layered fringe with crisp fade',
  },
  {
    id: 'swept_back',
    label: 'Swept Back',
    description: 'Full-volume swept-back city style',
  },
  {
    id: 'undercut',
    label: 'Sleek Undercut',
    description: 'Sharp high-contrast modern undercut',
  },
  {
    id: 'buzz_cut',
    label: 'Athletic Buzz',
    description: 'Low-maintenance precision buzz cut',
  },
];

export const MALE_HAIR_COLORS: { label: string; hex: string }[] = [
  { label: 'Espresso Black', hex: '#1c1816' },
  { label: 'Dark Chestnut', hex: '#3b261c' },
  { label: 'Ash Brown', hex: '#5a4334' },
  { label: 'Sandy Blonde', hex: '#9e7d56' },
  { label: 'Silver Slate', hex: '#7a808a' },
];

export const MALE_SKIN_TONES: { label: string; hex: string }[] = [
  { label: 'Fair Warm', hex: '#e7bea4' },
  { label: 'Natural Olive', hex: '#d3a181' },
  { label: 'Golden Tan', hex: '#b97f59' },
  { label: 'Rich Bronze', hex: '#8b583a' },
  { label: 'Deep Espresso', hex: '#5d3a27' },
];

export const MALE_OUTFITS: OutfitOption[] = [
  {
    id: 'leather_denim',
    label: 'Midnight Leather & Denim',
    description: 'Fitted black moto jacket over charcoal tee and dark selvedge jeans',
    jacketColor: '#1a1d22',
    shirtColor: '#363b42',
    pantsColor: '#233042',
    shoeColor: '#161618',
  },
  {
    id: 'tailored_blazer',
    label: 'Navy Tailored Blazer',
    description: 'Sharp evening blazer with crisp white shirt and tailored chinos',
    jacketColor: '#1e2c44',
    shirtColor: '#eceef2',
    pantsColor: '#a6937c',
    shoeColor: '#472d1e',
  },
  {
    id: 'street_hoodie',
    label: 'Urban Bomber & Joggers',
    description: 'Olive flight bomber layered over heather knit and tapered joggers',
    jacketColor: '#384637',
    shirtColor: '#cfd3d8',
    pantsColor: '#22262c',
    shoeColor: '#e4e6eb',
  },
  {
    id: 'linen_casual',
    label: 'Riviera Linen Casual',
    description: 'Open-collar sand linen shirt paired with espresso trousers',
    jacketColor: '#d9ccb8',
    shirtColor: '#d9ccb8',
    pantsColor: '#3d3129',
    shoeColor: '#5c3c28',
  },
  {
    id: 'charcoal_trench',
    label: 'Downtown Charcoal Coat',
    description: 'Longline charcoal wool coat with turtleneck and leather boots',
    jacketColor: '#2b2e34',
    shirtColor: '#14161a',
    pantsColor: '#1b1d22',
    shoeColor: '#111113',
  },
];

export const GIFT_ITEMS: GiftItem[] = [
  {
    id: 'artisan_latte',
    name: 'Artisan Iced Latte',
    price: 12,
    friendshipBoost: 10,
    romanceBoost: 4,
    description: 'Fresh single-origin espresso from Café Solis.',
  },
  {
    id: 'rose_bouquet',
    name: 'Velvet Rose Bouquet',
    price: 38,
    friendshipBoost: 12,
    romanceBoost: 16,
    description: 'Hand-tied crimson roses wrapped in matte black paper.',
  },
  {
    id: 'silk_scarf',
    name: 'Designer Silk Scarf',
    price: 85,
    friendshipBoost: 18,
    romanceBoost: 24,
    description: 'Italian silk wrap from Vogue & Co. Boutique.',
  },
  {
    id: 'gold_pendant',
    name: '18K Gold Pendant',
    price: 160,
    friendshipBoost: 24,
    romanceBoost: 34,
    description: 'Minimalist brushed-gold necklace in a velvet box.',
  },
];
