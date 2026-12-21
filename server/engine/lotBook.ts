import { DISHES, DISH_ORDER, INGREDIENT_ORDER } from '../../shared/gameConfig';
import type { CostingMethod, DishId, GameConfig, IngredientId, StockLot } from '../../shared/types';
import { roundMoney } from './pricing';

export function getStockSummary(lots: StockLot[]): Record<IngredientId, number> {
  const counts = {} as Record<IngredientId, number>;
  for (const id of INGREDIENT_ORDER) counts[id] = 0;
  for (const lot of lots) {
    if (lot.qtyRemaining > 0) {
      counts[lot.ingredient] += lot.qtyRemaining;
    }
  }
  return counts;
}

export function getTotalStockValue(lots: StockLot[]): number {
  let total = 0;
  for (const lot of lots) {
    total += lot.qtyRemaining * lot.unitCost;
  }
  return roundMoney(total);
}

export function consumeIngredient(
  lots: StockLot[],
  ingredient: IngredientId,
  qtyNeeded: number,
  method: CostingMethod
): { ok: boolean; cogs: number; updatedLots: StockLot[] } {
  const cloned = lots.map((l) => ({ ...l }));
  const matching = cloned.filter((l) => l.ingredient === ingredient && l.qtyRemaining > 0);
  const totalAvailable = matching.reduce((sum, l) => sum + l.qtyRemaining, 0);

  if (totalAvailable < qtyNeeded) {
    return { ok: false, cogs: 0, updatedLots: lots };
  }

  if (method === 'WEIGHTED_AVERAGE') {
    const totalCost = matching.reduce((sum, l) => sum + l.qtyRemaining * l.unitCost, 0);
    const avgCost = totalCost / totalAvailable;
    const roundedAvg = roundMoney(avgCost);
    const cogs = roundMoney(avgCost * qtyNeeded);

    // Deduct physical units oldest-first and re-base remaining lots to the moving weighted average cost
    matching.sort((a, b) => a.roundPurchased - b.roundPurchased || a.timestamp - b.timestamp);
    let left = qtyNeeded;
    for (const lot of matching) {
      if (left > 0) {
        const take = Math.min(lot.qtyRemaining, left);
        lot.qtyRemaining -= take;
        left -= take;
      }
      if (lot.qtyRemaining > 0) {
        lot.unitCost = roundedAvg;
      }
    }
    return { ok: true, cogs, updatedLots: cloned.filter((l) => l.qtyRemaining > 0) };
  }

  matching.sort((a, b) =>
    method === 'FIFO'
      ? a.roundPurchased - b.roundPurchased || a.timestamp - b.timestamp
      : b.roundPurchased - a.roundPurchased || b.timestamp - a.timestamp
  );

  let left = qtyNeeded;
  let cogs = 0;
  for (const lot of matching) {
    if (left <= 0) break;
    const take = Math.min(lot.qtyRemaining, left);
    lot.qtyRemaining -= take;
    cogs += take * lot.unitCost;
    left -= take;
  }

  return {
    ok: true,
    cogs: roundMoney(cogs),
    updatedLots: cloned.filter((l) => l.qtyRemaining > 0),
  };
}

export function consumeRecipe(
  lots: StockLot[],
  dishId: DishId,
  method: CostingMethod
): { ok: boolean; cogs: number; updatedLots: StockLot[] } {
  const dish = DISHES[dishId];
  let currentLots = lots;
  let totalCogs = 0;

  for (const [ingId, qty] of Object.entries(dish.recipe) as Array<[IngredientId, number]>) {
    const res = consumeIngredient(currentLots, ingId, qty, method);
    if (!res.ok) return { ok: false, cogs: 0, updatedLots: lots };
    currentLots = res.updatedLots;
    totalCogs += res.cogs;
  }

  return { ok: true, cogs: roundMoney(totalCogs), updatedLots: currentLots };
}

/**
 * Replays the recipe cook under the locked method AND computes What-If COGS across
 * all three costing methods (FIFO, LIFO, Weighted Average) for Kolb Debrief comparisons.
 */
export function consumeRecipeWithWhatIf(
  lots: StockLot[],
  dishId: DishId,
  activeMethod: CostingMethod
): {
  ok: boolean;
  cogs: number;
  whatIfCogs: Record<CostingMethod, number>;
  updatedLots: StockLot[];
} {
  const active = consumeRecipe(lots, dishId, activeMethod);
  if (!active.ok) {
    return {
      ok: false,
      cogs: 0,
      whatIfCogs: { FIFO: 0, LIFO: 0, WEIGHTED_AVERAGE: 0 },
      updatedLots: lots,
    };
  }
  const fifo = activeMethod === 'FIFO' ? active : consumeRecipe(lots, dishId, 'FIFO');
  const lifo = activeMethod === 'LIFO' ? active : consumeRecipe(lots, dishId, 'LIFO');
  const wa =
    activeMethod === 'WEIGHTED_AVERAGE' ? active : consumeRecipe(lots, dishId, 'WEIGHTED_AVERAGE');

  return {
    ok: true,
    cogs: active.cogs,
    whatIfCogs: {
      FIFO: fifo.cogs,
      LIFO: lifo.cogs,
      WEIGHTED_AVERAGE: wa.cogs,
    },
    updatedLots: active.updatedLots,
  };
}

/**
 * Generates Round 1 opening stock for a Seller team:
 * weighted by recipe frequency & inversely by unit cost (herbs/garlic plentiful, rice paper scarce)
 * while hitting the exact openingStockTargetValue so every Seller starts on equal footing.
 */
export function generateOpeningStock(
  config: GameConfig,
  teamPrefix: string,
  rng: () => number = Math.random
): StockLot[] {
  const recipeFreq = {} as Record<IngredientId, number>;
  for (const id of INGREDIENT_ORDER) recipeFreq[id] = 0;
  for (const dishId of DISH_ORDER) {
    for (const [ingId, qty] of Object.entries(DISHES[dishId].recipe) as Array<[IngredientId, number]>) {
      recipeFreq[ingId] += qty;
    }
  }

  const weights = INGREDIENT_ORDER.map((id) => {
    const price = config.ingredients[id].typicalPrice;
    // Higher recipe frequency and lower unit cost yield higher draw probability
    return { id, price, weight: (recipeFreq[id] + 0.5) / Math.pow(price, 0.75) };
  });

  const target = Math.max(10, Math.round(config.openingStockTargetValue));
  const counts = {} as Record<IngredientId, number>;
  for (const id of INGREDIENT_ORDER) counts[id] = 0;

  let remaining = target;
  // Seed 2 herbs & 2 garlic upfront so essentials are always plentiful
  for (const staple of ['fresh_herbs', 'garlic'] as IngredientId[]) {
    const cost = config.ingredients[staple].typicalPrice;
    if (remaining >= cost * 2) {
      counts[staple] += 2;
      remaining -= cost * 2;
    }
  }

  let guard = 0;
  while (remaining > 0 && guard < 200) {
    guard++;
    const affordable = weights.filter((w) => w.price <= remaining);
    if (affordable.length === 0) break;
    const totalWeight = affordable.reduce((s, w) => s + w.weight, 0);
    let pick = rng() * totalWeight;
    let chosen = affordable[affordable.length - 1];
    for (const item of affordable) {
      pick -= item.weight;
      if (pick <= 0) {
        chosen = item;
        break;
      }
    }
    counts[chosen.id] += 1;
    remaining = roundMoney(remaining - chosen.price);
  }

  const now = Date.now();
  const lots: StockLot[] = [];
  let seq = 0;
  for (const id of INGREDIENT_ORDER) {
    if (counts[id] > 0) {
      lots.push({
        lotId: `${teamPrefix}-open-${++seq}`,
        ingredient: id,
        qtyInitial: counts[id],
        qtyRemaining: counts[id],
        unitCost: config.ingredients[id].typicalPrice,
        roundPurchased: 1,
        timestamp: now + seq,
        source: 'opening',
      });
    }
  }
  return lots;
}
