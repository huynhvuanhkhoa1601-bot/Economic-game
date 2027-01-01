import type { DishId, IngredientId } from '@shared/types';

export type OnlineRole = 'restaurant' | 'trader';
export type RoomPhase = 'LOBBY' | 'PREP' | 'SELLING' | 'SUMMARY';

export interface WeatherForecast {
  id: string;
  nameVi: string;
  icon: string;
  hintVi: string;
  favoredDishes: DishId[];
  priceMultipliers: Partial<Record<IngredientId, number>>;
}

export interface InvoiceItem {
  ingredientId: IngredientId;
  qty: number;
}

export interface RestaurantInvoice {
  id: string;
  items: InvoiceItem[];
  status: 'draft' | 'sent' | 'fulfilled';
  totalB2BPrice: number;
}

export interface CustomerOrder {
  id: string;
  customerName: string;
  wantedDish: DishId;
  hintVi: string;
  price: number;
  status: 'waiting' | 'served' | 'missed';
}

export interface SystemB2BOrder {
  id: string;
  buyerName: string;
  ingredientId: IngredientId;
  qty: number;
  offerPrice: number;
  status: 'pending' | 'fulfilled';
}

export interface DayResult {
  day: number;
  restaurantRevenue: number;
  restaurantCost: number;
  restaurantProfit: number;
  dishesServed: { everyday: number; premium: number; top: number };
  traderRevenue: number;
  traderCost: number;
  traderProfit: number;
  traderOrdersDone: number;
}

export interface OnlineRoomState {
  roomCode: string;
  day: number;
  phase: RoomPhase;
  timeLeft: number;
  forecast: WeatherForecast;
  systemPrices: Record<IngredientId, number>;
  restaurantName: string;
  restaurantCash: number;
  restaurantInv: Record<IngredientId, number>;
  dishPrices: Record<DishId, number>;
  restaurantReady: boolean;
  traderName: string;
  traderCash: number;
  traderInv: Record<IngredientId, number>;
  traderReady: boolean;
  invoice: RestaurantInvoice;
  customerOrders: CustomerOrder[];
  systemB2BOrders: SystemB2BOrder[];
  dayStats: {
    restRev: number;
    restCost: number;
    served: { everyday: number; premium: number; top: number };
    traderRev: number;
    traderCost: number;
    traderOrdersDone: number;
  };
  history: DayResult[];
}
