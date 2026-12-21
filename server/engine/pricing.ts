import { DISHES, DISH_ORDER, INGREDIENT_ORDER } from '../../shared/gameConfig';
import type { DishId, EventId, GameConfig, IngredientId } from '../../shared/types';

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

export function calcRecipeCost(dishId: DishId, config: GameConfig): number {
  const dish = DISHES[dishId];
  let total = 0;
  for (const [ingId, qty] of Object.entries(dish.recipe) as Array<[IngredientId, number]>) {
    total += qty * config.ingredients[ingId].typicalPrice;
  }
  return roundMoney(total);
}

export function calcReferencePrice(dishId: DishId, config: GameConfig): number {
  return Math.round(calcRecipeCost(dishId, config) * config.menuMarkup);
}

export function calcAllReferencePrices(
  config: GameConfig
): Record<DishId, { recipeCost: number; referencePrice: number }> {
  const result = {} as Record<DishId, { recipeCost: number; referencePrice: number }>;
  for (const dishId of DISH_ORDER) {
    result[dishId] = {
      recipeCost: calcRecipeCost(dishId, config),
      referencePrice: calcReferencePrice(dishId, config),
    };
  }
  return result;
}

/**
 * Quotes Supplier wholesale prices for a round.
 * Uses each ingredient's typical price (or midpoint of its tuned band) and applies
 * any active Supply Shock multiplier, rounded to $0.50 increments so classroom math stays clean.
 */
export function calcWholesalePrices(
  config: GameConfig,
  eventId: EventId | null,
  withBandVariation = false,
  rng: () => number = Math.random
): Record<IngredientId, number> {
  const event = eventId ? config.events[eventId] : null;
  const supply = event?.supplyShock;
  const prices = {} as Record<IngredientId, number>;

  for (const ingId of INGREDIENT_ORDER) {
    const ing = config.ingredients[ingId];
    let base = ing.typicalPrice;
    if (withBandVariation && ing.maxPrice > ing.minPrice) {
      base = ing.minPrice + rng() * (ing.maxPrice - ing.minPrice);
    }

    if (supply && supply.ingredients.includes(ingId)) {
      const delta = config.shockMultipliers[supply.strength];
      base = supply.direction === 'up' ? base * (1 + delta) : base * (1 - delta);
    }

    prices[ingId] = Math.max(ing.floorPrice, roundHalf(base));
  }

  return prices;
}
