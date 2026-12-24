import type { CategoryId, OutfitRole } from "./taxonomy";

/** Framework-independent representation of a wardrobe item used by the engine. */
export interface EngineItem {
  id: string;
  name: string;
  category: CategoryId;
  subcategory: string;
  primaryColor: string;
  primaryHex: string;
  secondaryColors: string[];
  pattern: string;
  material?: string | null;
  fit?: string | null;
  styles: string[];
  seasons: string[];
  formality: number;
  warmth: number;
  wearCount?: number;
  lastWornAt?: Date | string | null;
  imageUrl?: string | null;
  /** true for hypothetical items (shopping archetypes) */
  virtual?: boolean;
}

export interface WeatherContext {
  temperatureC: number;
  apparentC?: number;
  precipitationProbability?: number;
  weatherCode?: number;
  isDay?: boolean;
  description?: string;
  location?: string;
  /** daily forecast high / low (planner) */
  high?: number;
  low?: number;
}

export interface StyleContext {
  occasion?: string | null;
  styles?: string[];
  weather?: WeatherContext | null;
  /** explicit target formality overrides occasion/style */
  targetFormality?: number | null;
  /** colours requested for this generation */
  colorPreference?: string[];
  favoriteColors?: string[];
  dislikedColors?: string[];
  preferredFit?: string | null;
  /** 1 style-first … 5 comfort-first */
  comfortPriority?: number;
  /** profile styles used as a soft signal when no explicit styles are requested */
  profileStyles?: string[];
  /** learned weights: item:<id>, pair:<a>|<b>, style:<key>, color:<name> */
  preferences?: Record<string, number>;
  /** itemId → days since last worn (or planned nearby) */
  recentItemDays?: Record<string, number>;
  /** outfit signatures worn or shown recently */
  recentSignatures?: string[];
}

export interface OutfitPiece {
  item: EngineItem;
  role: OutfitRole;
}

export interface ScoreBreakdown {
  color: number;
  style: number;
  formality: number;
  weather: number;
  pattern: number;
  proportion: number;
  occasion: number;
  personal: number;
  finishing: number;
  novelty: number; // penalty 0…1 (subtracted)
}

export interface OutfitScore {
  total: number; // 0…100
  breakdown: ScoreBreakdown;
  reasons: string[];
  warnings: string[];
  tips: string[];
  palette: string[];
  scheme: string;
}

export interface Alternative {
  role: OutfitRole;
  replaceId: string;
  withId: string;
  withName: string;
  score: number;
  note: string;
}

export interface GeneratedOutfit {
  name: string;
  pieces: OutfitPiece[];
  score: OutfitScore;
  signature: string;
  styles: string[];
  alternatives: Alternative[];
}
