import type { Category } from './types';

export const CATS: Record<
  Category,
  { name: string; color: string; soft: string; border: string; emoji: string }
> = {
  move: { name: '이동', color: '#2563eb', soft: '#e9f0fe', border: '#c3d6fb', emoji: '🚢' },
  stay: { name: '숙소', color: '#7c3aed', soft: '#f1ebfe', border: '#d9c9fb', emoji: '🏨' },
  sight: { name: '관광', color: '#dc2626', soft: '#fdecec', border: '#f6c6c6', emoji: '📸' },
  food: { name: '식사', color: '#ea580c', soft: '#fff1e5', border: '#f8cdab', emoji: '🍜' },
  shop: { name: '쇼핑', color: '#059669', soft: '#e2f7ef', border: '#aee2cd', emoji: '🛍️' },
};

export const CATEGORY_KEYS: Category[] = ['move', 'stay', 'sight', 'food', 'shop'];

export const BUDGET_COLORS = [
  '#60a5fa',
  '#c4b5fd',
  '#fbbf24',
  '#34d399',
  '#f472b6',
  '#fb923c',
  '#38bdf8',
  '#a3e635',
];

export const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

export const DAYS_EXTRA_KEY = 'extra';
export type DayKey = 'all' | 'extra' | number;
export type ViewKey = 'wish' | 'itinerary' | 'budget' | 'checklist';
