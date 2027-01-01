import type {
  CostingMethod,
  DinerId,
  DishId,
  EventId,
  IngredientId,
  Language,
  PlatingStyle,
  PromoFrameType,
  StockLot,
} from '@shared/types';

export type TycoonRole = 'restaurant' | 'seller';
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface TycoonUpgrade {
  id: string;
  name: { en: string; vi: string };
  description: { en: string; vi: string };
  cost: number;
  effect: 'capacity_up' | 'rep_boost' | 'cost_discount' | 'wtp_boost';
  value: number;
}

export interface TycoonMarketing {
  id: string;
  name: { en: string; vi: string };
  description: { en: string; vi: string };
  cost: number;
  days: number;
  trafficBoost: number; // e.g. 0.35 = +35% customers
}

export interface TycoonAchievement {
  id: string;
  name: { en: string; vi: string };
  description: { en: string; vi: string };
  rewardCash: number;
}

export interface DailyGoal {
  id: string;
  description: { en: string; vi: string };
  targetType: 'units' | 'profit' | 'rep';
  targetValue: number;
  rewardCash: number;
  rewardRep: number;
}

export interface RecipePreset {
  dishId: DishId;
  plating: PlatingStyle;
  askingPrice: number;
}

export interface SellerPreset {
  ingredient: IngredientId;
  unitPrice: number;
  promoType: PromoFrameType;
  promoBuy: number;
  promoGet: number;
}

export interface CustomerBubble {
  id: string;
  name: string;
  reaction: string;
  outcome: 'buy' | 'refuse' | 'expensive';
  amount: number;
}

export interface DaySummaryData {
  day: number;
  role: TycoonRole;
  eventId: EventId;
  dinerId: DinerId;
  unitsSold: number;
  walkedBy: number;
  revenue: number;
  cogs: number;
  whatIfCogs: Record<CostingMethod, number>;
  interestPaid: number;
  netProfit: number;
  repChange: number;
  goalCompleted: boolean;
  goalRewardCash: number;
  topFeedback: string;
}

export interface TycoonState {
  role: TycoonRole;
  difficulty: Difficulty;
  standName: string;
  day: number;
  cash: number;
  debt: number;
  reputation: number; // 0.0 to 5.0
  costingMethod: CostingMethod;
  lots: StockLot[];
  // Restaurant settings
  selectedDish: DishId;
  selectedPlating: PlatingStyle;
  askingPrice: number;
  restaurantPresets: [RecipePreset | null, RecipePreset | null, RecipePreset | null];
  // Seller settings
  selectedIngredient: IngredientId;
  sellerUnitPrice: number;
  promoType: PromoFrameType;
  promoBuy: number;
  promoGet: number;
  sellerPresets: [SellerPreset | null, SellerPreset | null, SellerPreset | null];
  // Meta & Progression
  currentEventId: EventId;
  currentDinerId: DinerId;
  ownedUpgrades: string[];
  activeMarketing: { id: string; daysLeft: number; trafficBoost: number } | null;
  unlockedAchievements: string[];
  totalUnitsSold: number;
  totalRevenue: number;
  dailyGoal: DailyGoal;
  lang: Language;
}
