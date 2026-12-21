export type Language = 'en' | 'vi';

export type Role = 'host' | 'seller' | 'restaurant';
export type TeamRole = 'seller' | 'restaurant';

export type IngredientId =
  | 'rice_paper'
  | 'fresh_herbs'
  | 'tomato'
  | 'garlic'
  | 'rice'
  | 'rice_noodles'
  | 'tofu'
  | 'chicken'
  | 'shrimp'
  | 'beef';

export type DishId =
  | 'veg_fried_rice'
  | 'tofu_soup'
  | 'spring_rolls'
  | 'chicken_noodles'
  | 'chicken_rice'
  | 'hue_beef_noodles'
  | 'shaking_beef';

export type EventId =
  | 'mekong_floods'
  | 'foot_and_mouth'
  | 'hcmc_food_festival'
  | 'cheap_seafood'
  | 'truck_strike'
  | 'bumper_harvest'
  | 'viral_hue_noodles'
  | 'sudden_inflation';

export type DinerId =
  | 'teacher_ngoc'
  | 'driver_minh'
  | 'student_linh'
  | 'devotee_hang'
  | 'trainer_bao'
  | 'tu_family'
  | 'tourist_jake'
  | 'office_quang'
  | 'little_minh'
  | 'uncle_tam';

export type PlatingStyle = 'rustic' | 'harmonious' | 'refined';

export type PlatingReactionKey = 'strong_down' | 'slight_down' | 'neutral' | 'slight_up' | 'strong_up';

export type AffinityLevel =
  | 'refuses'
  | 'dislikes'
  | 'so_so'
  | 'okay'
  | 'neutral'
  | 'likes'
  | 'loves'
  | 'favourite';

export type SpendTier = 'tight' | 'modest' | 'average' | 'comfortable' | 'generous';

export type ShockStrength = 'mild' | 'clear' | 'strong';

export type CostingMethod = 'FIFO' | 'LIFO' | 'WEIGHTED_AVERAGE';

export type PromoFrameType = 'none' | 'free' | 'combo' | 'free_gift';

export type Phase =
  | 'LOBBY'
  | 'WHOLESALE'
  | 'AWAITING_DINER'
  | 'STRATEGY'
  | 'B2B_MARKET'
  | 'COOKING'
  | 'SERVING'
  | 'JUDGING'
  | 'DEBRIEF'
  | 'ENDED';

export interface BilingualText {
  en: string;
  vi: string;
}

export interface IngredientConfig {
  id: IngredientId;
  name: BilingualText;
  costLevel: 1 | 2 | 3 | 4;
  typicalPrice: number;
  minPrice: number;
  maxPrice: number;
  floorPrice: number;
}

export interface DishConfig {
  id: DishId;
  name: BilingualText;
  tier: 'everyday' | 'premium' | 'top';
  tierBars: 2 | 4 | 5;
  recipe: Partial<Record<IngredientId, number>>;
  dietaryTags: BilingualText;
  isVegan: boolean;
  isBeef: boolean;
}

export interface MarketEventConfig {
  id: EventId;
  name: BilingualText;
  summary: BilingualText;
  enabled: boolean;
  supplyShock?: {
    ingredients: IngredientId[];
    direction: 'up' | 'down';
    strength: ShockStrength;
  };
  demandShock?: {
    dishes: DishId[] | 'all';
    direction: 'up' | 'down';
    strength: ShockStrength;
  };
  tryInClass: BilingualText;
}

export interface DinerConfig {
  id: DinerId;
  name: BilingualText;
  shortRole: BilingualText;
  clues: {
    tastes: BilingualText;
    income: BilingualText;
    medicalNote: BilingualText;
    backstory: [BilingualText, BilingualText, BilingualText];
  };
  spendTier: SpendTier;
  affinities: Record<DishId, AffinityLevel>;
  platingReactions: Record<PlatingStyle, PlatingReactionKey>;
}

export interface PromoPreset {
  id: string;
  buy: number;
  get: number;
  effectivePct: number;
}

export interface PlatingConfig {
  id: PlatingStyle;
  name: BilingualText;
  description: BilingualText;
}

export interface ApaReference {
  id: string;
  shortCite: string;
  fullCite: string;
  topic: string;
}

export interface GameConfig {
  menuMarkup: number;
  overpriceWalkawayThreshold: number;
  maxDishesPerRestaurant: number;
  costingMethod: CostingMethod;
  costingLocked: boolean;
  startingCashSeller: number;
  startingCashRestaurant: number;
  openingStockTargetValue: number;
  totalRounds: number;
  timers: Record<
    'WHOLESALE' | 'AWAITING_DINER' | 'STRATEGY' | 'B2B_MARKET' | 'COOKING' | 'SERVING' | 'JUDGING',
    number
  >;
  shockMultipliers: Record<ShockStrength, number>;
  platingMultipliers: Record<PlatingReactionKey, number>;
  ingredients: Record<IngredientId, IngredientConfig>;
  events: Record<EventId, MarketEventConfig>;
  diners: Record<DinerId, DinerConfig>;
}

export interface StockLot {
  lotId: string;
  ingredient: IngredientId;
  qtyInitial: number;
  qtyRemaining: number;
  unitCost: number;
  roundPurchased: number;
  timestamp: number;
  source: 'opening' | 'wholesale' | 'b2b' | 'free_gift';
}

export interface LedgerEntry {
  id: string;
  round: number;
  timestamp: number;
  type: 'opening' | 'wholesale_buy' | 'b2b_sale' | 'b2b_buy' | 'cook_cogs' | 'diner_sale';
  description: string;
  cashDelta: number;
  cogs?: number;
  revenue?: number;
  dishId?: DishId;
}

export interface CookedDish {
  cookedId: string;
  round: number;
  dishId: DishId;
  cogs: number;
  whatIfCogs: Record<CostingMethod, number>;
  served: boolean;
  plating?: PlatingStyle;
  askingPrice?: number;
}

export interface TeamState {
  id: string;
  name: string;
  role: TeamRole;
  isBot: boolean;
  members: Array<{ socketId: string; name: string; connected: boolean }>;
  cash: number;
  startingCash: number;
  lots: StockLot[];
  cookedDishes: CookedDish[];
  ledger: LedgerEntry[];
}

export interface MarketListing {
  id: string;
  round: number;
  sellerTeamId: string;
  sellerTeamName: string;
  ingredient: IngredientId;
  qtyAvailable: number;
  unitPrice: number;
  promoType: PromoFrameType;
  promoBuy?: number;
  promoGet?: number;
  freeGiftIngredient?: IngredientId;
  freeGiftQty?: number;
  active: boolean;
  createdAt: number;
}

export interface HaggleOffer {
  id: string;
  listingId: string;
  round: number;
  sellerTeamId: string;
  restaurantTeamId: string;
  restaurantTeamName: string;
  ingredient: IngredientId;
  qty: number;
  proposedUnitPrice: number;
  promoType: PromoFrameType;
  promoBuy?: number;
  promoGet?: number;
  freeGiftIngredient?: IngredientId;
  freeGiftQty?: number;
  lastBy: TeamRole;
  status: 'pending' | 'accepted' | 'rejected';
  updatedAt: number;
}

export interface TradeRecord {
  id: string;
  round: number;
  timestamp: number;
  sellerTeamId: string;
  sellerTeamName: string;
  restaurantTeamId: string;
  restaurantTeamName: string;
  ingredient: IngredientId;
  paidUnits: number;
  freeUnits: number;
  freeGiftIngredient?: IngredientId;
  freeGiftQty?: number;
  unitPrice: number;
  effectiveUnitPrice: number;
  totalPrice: number;
  promoType: PromoFrameType;
  viaHaggle: boolean;
}

export type DinerOutcome = 'buys' | 'not_for_me' | 'too_expensive';

export interface DishJudgement {
  teamId: string;
  teamName: string;
  cookedId: string;
  dishId: DishId;
  plating: PlatingStyle;
  askingPrice: number;
  paidPrice: number;
  overpriced: boolean;
  baseWtp: number;
  eventMultiplier: number;
  platingMultiplier: number;
  effectiveWtp: number;
  budget: number;
  outcome: DinerOutcome;
  revenue: number;
  cogs: number;
  profit: number;
  whatIfProfit: Record<CostingMethod, number>;
  satisfactionScore: number;
  rank: number;
  feedback: BilingualText;
}

export interface RoundSummary {
  round: number;
  eventId: EventId;
  dinerId: DinerId;
  wholesalePrices: Record<IngredientId, number>;
  judgements: DishJudgement[];
  tradesCount: number;
  framingStats: Record<PromoFrameType, { listings: number; trades: number; units: number }>;
  teamSnapshots: Array<{
    teamId: string;
    name: string;
    role: TeamRole;
    cash: number;
    stockValue: number;
    netWorth: number;
    roundRevenue: number;
    roundCogs: number;
    roundProfit: number;
  }>;
}

export interface SurveyResponse {
  id: string;
  playerName: string;
  teamName: string;
  role: TeamRole;
  submittedAt: number;
  ratings: {
    wtp: number;
    supplyDemand: number;
    framing: number;
    cogs: number;
    experience: number;
  };
  comment: string;
}

/** Public Diner info sent to students — strictly omits affinities, spend multipliers, and plating multipliers. */
export interface PublicDinerView {
  id: DinerId;
  name: BilingualText;
  shortRole: BilingualText;
  clues: DinerConfig['clues'];
}

export interface RoomSnapshot {
  roomCode: string;
  phase: Phase;
  round: number;
  timerSeconds: number;
  timerPaused: boolean;
  config: GameConfig;
  currentEventId: EventId | null;
  currentDiner: PublicDinerView | null;
  wholesalePrices: Record<IngredientId, number>;
  teams: TeamState[];
  listings: MarketListing[];
  offers: HaggleOffer[];
  trades: TradeRecord[];
  roundHistory: RoundSummary[];
  surveys: SurveyResponse[];
  /** Populated ONLY for Host clients. Null for Seller/Restaurant clients! */
  hostHiddenData: {
    diners: Record<DinerId, DinerConfig>;
    referencePrices: Record<DishId, { recipeCost: number; referencePrice: number }>;
    wtpMatrix: Record<DinerId, Record<DishId, { baseWtp: number; effectiveWtp: number; affinity: AffinityLevel }>>;
    dinerBudgets: Record<DinerId, number>;
  } | null;
}
