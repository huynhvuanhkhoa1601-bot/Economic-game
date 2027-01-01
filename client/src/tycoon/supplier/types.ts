export type SupplierItemId = 'lemons' | 'sugar' | 'ice' | 'cups' | 'seasonal_fruit';

export interface SupplierItem {
  id: SupplierItemId;
  nameVi: string;
  nameEn: string;
  emoji: string;
  basePrice: number;
  perishable: boolean;
  shelfLifeDays: number;
}

export interface SupplierStock {
  qty: number;
  avgCost: number;
  freshness: number; // 0 to 100%
}

export interface B2BOrder {
  id: string;
  buyerName: string;
  buyerTier: 'stand' | 'cafe' | 'chain';
  itemId: SupplierItemId;
  quantity: number;
  offeredPrice: number;
  counterPrice: number;
  paymentTerms: 'cash' | 'net2';
  status: 'pending' | 'accepted' | 'declined' | 'fulfilled' | 'missed';
}

export interface SupplyContract {
  id: string;
  buyerName: string;
  itemId: SupplierItemId;
  dailyQty: number;
  fixedPrice: number;
  daysRemaining: number;
  bonusCash: number;
  penaltyCash: number;
}

export interface Receivable {
  id: string;
  buyerName: string;
  amount: number;
  daysUntilDue: number;
}

export interface SupplierUpgrade {
  id: string;
  nameVi: string;
  cost: number;
  capacityBonus: number;
  spoilageReduction: number;
  descVi: string;
}

export interface SupplierDaySummary {
  day: number;
  businessName: string;
  marketCondition: string;
  ordersReceived: number;
  ordersAccepted: number;
  ordersFulfilled: number;
  onTimePct: number;
  warehouseUtilPct: number;
  reliabilityDelta: number;
  missedOutOfStock: number;
  missedRejected: number;
  revenueInvoiced: number;
  cogs: number;
  spoilageLoss: number;
  storageRent: number;
  interestPaid: number;
  netProfit: number;
  cashBefore: number;
  cashAfter: number;
  pendingAR: number;
  counterRejectedCount: number;
  contractDefaulted: boolean;
}

export interface SupplierState {
  businessName: string;
  day: number;
  cash: number;
  debt: number;
  reliability: number; // 0.0 to 5.0
  warehouseCapacity: number;
  inventory: Record<SupplierItemId, SupplierStock>;
  marketPrices: Record<SupplierItemId, number>;
  priceTrends: Record<SupplierItemId, number>; // % change
  marketNews: string;
  orders: B2BOrder[];
  contracts: SupplyContract[];
  receivables: Receivable[];
  ownedUpgrades: string[];
}
