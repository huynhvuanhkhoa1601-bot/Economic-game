import { createDefaultConfig, DINER_ORDER, DISHES } from '@shared/gameConfig';
import type { CostingMethod, IngredientId, StockLot } from '@shared/types';
import { calcEffectiveWtp, judgeServedDishes } from '@engine/diner';
import { consumeIngredient, consumeRecipeWithWhatIf, getStockSummary } from '@engine/lotBook';
import { calcWholesalePrices, roundHalf, roundMoney } from '@engine/pricing';
import { calcPromoEffectivePrice } from '@engine/promo';
import { TYCOON_UPGRADES } from './data';
import type { CustomerBubble, TycoonState } from './types';

const BASE_CONFIG = createDefaultConfig();

export function getEffectiveWholesalePrices(state: TycoonState): Record<IngredientId, number> {
  const base = calcWholesalePrices(BASE_CONFIG, state.currentEventId);
  const hasDiscount = state.ownedUpgrades.includes('wholesale_card');
  if (!hasDiscount) return base;
  const discounted = { ...base };
  for (const k of Object.keys(discounted) as IngredientId[]) {
    discounted[k] = Math.max(0.25, roundHalf(discounted[k] * 0.85));
  }
  return discounted;
}

export function getEstimatedDishCogs(state: TycoonState): number {
  const res = consumeRecipeWithWhatIf(state.lots, state.selectedDish, state.costingMethod);
  if (res.ok) return res.cogs;
  const prices = getEffectiveWholesalePrices(state);
  let est = 0;
  for (const [ing, qty] of Object.entries(DISHES[state.selectedDish].recipe) as Array<[IngredientId, number]>) {
    est += qty * prices[ing];
  }
  return roundMoney(est);
}

export function getDailyCustomerCount(state: TycoonState): number {
  const base = state.difficulty === 'easy' ? 12 : state.difficulty === 'normal' ? 9 : 7;
  const repMult = 0.6 + (state.reputation / 5) * 0.8; // 0.6x to 1.4x
  const capBonus = state.ownedUpgrades.includes('bamboo_cart')
    ? 1 + (TYCOON_UPGRADES.find((u) => u.id === 'bamboo_cart')?.value ?? 0.4)
    : 1;
  const mktBonus = state.activeMarketing ? 1 + state.activeMarketing.trafficBoost : 1;
  const event = BASE_CONFIG.events[state.currentEventId];
  const demandBoost =
    event?.demandShock?.direction === 'up' ? 1.2 : event?.demandShock?.direction === 'down' ? 0.85 : 1.0;

  return Math.max(3, Math.round(base * repMult * capBonus * mktBonus * demandBoost));
}

export interface StepCustomerResult {
  sold: boolean;
  outOfStock: boolean;
  revenue: number;
  cogs: number;
  whatIfCogs: Record<CostingMethod, number>;
  updatedLots: StockLot[];
  bubble: CustomerBubble;
}

export function simulateOneCustomer(state: TycoonState, currentLots: StockLot[]): StepCustomerResult {
  const id = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (state.role === 'restaurant') {
    const recipeCheck = consumeRecipeWithWhatIf(currentLots, state.selectedDish, state.costingMethod);
    if (!recipeCheck.ok) {
      return {
        sold: false,
        outOfStock: true,
        revenue: 0,
        cogs: 0,
        whatIfCogs: { FIFO: 0, LIFO: 0, WEIGHTED_AVERAGE: 0 },
        updatedLots: currentLots,
        bubble: {
          id,
          name: state.lang === 'vi' ? 'Hết nguyên liệu!' : 'Out of stock!',
          reaction: state.lang === 'vi' ? 'Quán hết nguyên liệu nấu món này' : 'Missing ingredients',
          outcome: 'refuse',
          amount: 0,
        },
      };
    }

    // 65% featured diner of the day, 35% random passerby diner
    const dinerId =
      Math.random() < 0.65
        ? state.currentDinerId
        : DINER_ORDER[Math.floor(Math.random() * DINER_ORDER.length)];
    const dinerName = BASE_CONFIG.diners[dinerId].name[state.lang];

    const hasPorcelain = state.ownedUpgrades.includes('artisan_tableware');
    const rawEffective = calcEffectiveWtp(
      dinerId,
      state.selectedDish,
      state.selectedPlating,
      state.currentEventId,
      BASE_CONFIG
    );
    const boostedAsking = hasPorcelain ? Math.round(state.askingPrice / 1.1) : state.askingPrice;

    const judged = judgeServedDishes(
      [
        {
          teamId: 'player',
          teamName: state.standName,
          cookedId: id,
          dishId: state.selectedDish,
          plating: state.selectedPlating,
          askingPrice: boostedAsking,
          cogs: recipeCheck.cogs,
          whatIfCogs: recipeCheck.whatIfCogs,
        },
      ],
      dinerId,
      state.currentEventId,
      BASE_CONFIG
    )[0];

    if (judged.outcome === 'buys') {
      const finalRev = hasPorcelain ? Math.min(state.askingPrice, Math.round(rawEffective * 1.1)) : judged.revenue;
      return {
        sold: true,
        outOfStock: false,
        revenue: finalRev,
        cogs: recipeCheck.cogs,
        whatIfCogs: recipeCheck.whatIfCogs,
        updatedLots: recipeCheck.updatedLots,
        bubble: {
          id,
          name: dinerName,
          reaction: judged.overpriced
            ? state.lang === 'vi'
              ? 'Hơi đắt nhưng vẫn mua!'
              : 'A bit pricey, bought!'
            : state.lang === 'vi'
              ? 'Ngon tuyệt!'
              : 'Delicious!',
          outcome: 'buy',
          amount: finalRev,
        },
      };
    }

    return {
      sold: false,
      outOfStock: false,
      revenue: 0,
      cogs: 0,
      whatIfCogs: { FIFO: 0, LIFO: 0, WEIGHTED_AVERAGE: 0 },
      updatedLots: currentLots,
      bubble: {
        id,
        name: dinerName,
        reaction:
          judged.outcome === 'not_for_me'
            ? state.lang === 'vi'
              ? 'Không hợp khẩu vị!'
              : 'Not for me!'
            : state.lang === 'vi'
              ? 'Quá đắt!'
              : 'Too expensive!',
        outcome: judged.outcome === 'not_for_me' ? 'refuse' : 'expensive',
        amount: 0,
      },
    };
  }

  // SELLER ROLE: Restaurant B2B buyers evaluate price + Framing promo
  const stock = getStockSummary(currentLots);
  const isPack = state.promoType === 'free' || state.promoType === 'combo';
  const paidUnits = isPack ? state.promoBuy : 1;
  const freeUnits = isPack ? state.promoGet : 0;
  const totalUnits = paidUnits + freeUnits;

  if ((stock[state.selectedIngredient] ?? 0) < totalUnits) {
    return {
      sold: false,
      outOfStock: true,
      revenue: 0,
      cogs: 0,
      whatIfCogs: { FIFO: 0, LIFO: 0, WEIGHTED_AVERAGE: 0 },
      updatedLots: currentLots,
      bubble: {
        id,
        name: state.lang === 'vi' ? 'Hết hàng!' : 'Out of stock!',
        reaction: state.lang === 'vi' ? 'Kho không đủ hàng giao' : 'Not enough stock',
        outcome: 'refuse',
        amount: 0,
      },
    };
  }

  const wholesale = getEffectiveWholesalePrices(state)[state.selectedIngredient];
  const effectivePrice = isPack
    ? calcPromoEffectivePrice(state.sellerUnitPrice, paidUnits, freeUnits)
    : state.sellerUnitPrice;
  const ratio = effectivePrice / Math.max(0.5, wholesale);
  const framingLift = state.promoType === 'free' ? 0.14 : state.promoType === 'combo' ? 0.08 : 0;
  const buyChance = Math.max(0.08, Math.min(0.95, 1.35 - ratio * 0.5 + framingLift));

  const buyerNames = ['Phở Xưa', 'Bếp Sài Gòn', 'Quán Cô Ba', 'Bún Bò Huế 24h', 'Cơm Tấm 68'];
  const buyerName = buyerNames[Math.floor(Math.random() * buyerNames.length)];

  if (Math.random() <= buyChance) {
    const activeRes = consumeIngredient(currentLots, state.selectedIngredient, totalUnits, state.costingMethod);
    const fifoRes = consumeIngredient(currentLots, state.selectedIngredient, totalUnits, 'FIFO');
    const lifoRes = consumeIngredient(currentLots, state.selectedIngredient, totalUnits, 'LIFO');
    const waRes = consumeIngredient(currentLots, state.selectedIngredient, totalUnits, 'WEIGHTED_AVERAGE');
    const revenue = roundMoney(paidUnits * state.sellerUnitPrice);

    return {
      sold: true,
      outOfStock: false,
      revenue,
      cogs: activeRes.cogs,
      whatIfCogs: { FIFO: fifoRes.cogs, LIFO: lifoRes.cogs, WEIGHTED_AVERAGE: waRes.cogs },
      updatedLots: activeRes.updatedLots,
      bubble: {
        id,
        name: buyerName,
        reaction:
          state.promoType !== 'none'
            ? state.lang === 'vi'
              ? `Chốt gói ${totalUnits}đv!`
              : `Took ${totalUnits}u deal!`
            : state.lang === 'vi'
              ? 'Giá hợp lý, chốt!'
              : 'Fair price, deal!',
        outcome: 'buy',
        amount: revenue,
      },
    };
  }

  return {
    sold: false,
    outOfStock: false,
    revenue: 0,
    cogs: 0,
    whatIfCogs: { FIFO: 0, LIFO: 0, WEIGHTED_AVERAGE: 0 },
    updatedLots: currentLots,
    bubble: {
      id,
      name: buyerName,
      reaction: state.lang === 'vi' ? 'Giá hơi cao, đi quầy khác' : 'Too pricey, skipping',
      outcome: 'expensive',
      amount: 0,
    },
  };
}
