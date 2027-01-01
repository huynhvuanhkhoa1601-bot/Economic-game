import { BUYER_NAMES, MARKET_NEWS_POOL, SUPPLIER_ITEMS } from './supplierData';
import type { B2BOrder, SupplierItemId } from './types';

export function generateDailyMarket(): {
  prices: Record<SupplierItemId, number>;
  trends: Record<SupplierItemId, number>;
  news: string;
} {
  const newsObj = MARKET_NEWS_POOL[Math.floor(Math.random() * MARKET_NEWS_POOL.length)];
  const prices = {} as Record<SupplierItemId, number>;
  const trends = {} as Record<SupplierItemId, number>;

  for (const item of SUPPLIER_ITEMS) {
    const noise = 0.9 + Math.random() * 0.2;
    const newsMult = newsObj.item === item.id ? newsObj.mult : 1.0;
    const p = Math.max(0.03, Math.round(item.basePrice * noise * newsMult * 100) / 100);
    prices[item.id] = p;
    trends[item.id] = Math.round(((p - item.basePrice) / item.basePrice) * 100);
  }

  return { prices, trends, news: newsObj.text };
}

export function generateDailyOrders(
  prices: Record<SupplierItemId, number>,
  reliability: number
): B2BOrder[] {
  const count = reliability >= 4.0 ? 5 : 3 + Math.floor(Math.random() * 2);
  const orders: B2BOrder[] = [];

  for (let i = 0; i < count; i++) {
    const buyer = BUYER_NAMES[Math.floor(Math.random() * BUYER_NAMES.length)];
    const item = SUPPLIER_ITEMS[Math.floor(Math.random() * SUPPLIER_ITEMS.length)];
    const qty = buyer.tier === 'chain' ? 40 + Math.floor(Math.random() * 40) : 15 + Math.floor(Math.random() * 25);
    const markup = 1.25 + Math.random() * 0.25;
    const offered = Math.round(prices[item.id] * markup * 100) / 100;

    orders.push({
      id: `ord-${Date.now()}-${i}`,
      buyerName: buyer.name,
      buyerTier: buyer.tier,
      itemId: item.id,
      quantity: qty,
      offeredPrice: offered,
      counterPrice: offered,
      paymentTerms: buyer.terms,
      status: 'pending',
    });
  }
  return orders;
}

export function calcCounterAcceptanceChance(offered: number, counter: number, reliability: number): number {
  if (counter <= offered) return 100;
  const ratio = (counter - offered) / offered;
  const repBonus = (reliability - 3.0) * 8;
  return Math.max(5, Math.min(95, Math.round(88 - ratio * 160 + repBonus)));
}
