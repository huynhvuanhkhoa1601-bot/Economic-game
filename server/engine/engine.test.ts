import { describe, expect, it } from 'vitest';
import { createDefaultConfig } from '../../shared/gameConfig';
import type { StockLot } from '../../shared/types';
import { calcBaseWtp, calcEffectiveWtp, judgeServedDishes } from './diner';
import { pickNextEvent } from './events';
import { consumeIngredient, consumeRecipeWithWhatIf, generateOpeningStock, getTotalStockValue } from './lotBook';
import { calcRecipeCost, calcReferencePrice, calcWholesalePrices } from './pricing';
import { calcPromoEffectivePrice, validatePromoListing } from './promo';

describe('Pricing & Reference Prices (Winer, 1986)', () => {
  it('computes recipe costs and reference prices with one shared menu markup', () => {
    const config = createDefaultConfig();
    // Huế Spicy Beef Noodles: 1 noodles ($2) + 1 beef ($4) + 1 shrimp ($3) + 1 herbs ($1) + 1 garlic ($1) = $11
    expect(calcRecipeCost('hue_beef_noodles', config)).toBe(11);
    expect(calcReferencePrice('hue_beef_noodles', config)).toBe(Math.round(11 * 1.6));

    // Shaking Beef: 2 beef ($8) + 1 rice ($2) + 1 tomato ($1) + 1 herbs ($1) + 1 garlic ($1) = $13
    expect(calcRecipeCost('shaking_beef', config)).toBe(13);
    expect(calcReferencePrice('shaking_beef', config)).toBe(Math.round(13 * 1.6));
  });

  it('applies strong supply shock (+50%) raising Beef from $4 to $6', () => {
    const config = createDefaultConfig();
    const prices = calcWholesalePrices(config, 'foot_and_mouth');
    expect(prices.beef).toBe(6);
    expect(prices.rice).toBe(2);
  });
});

describe('Diner WTP, Refusals & Plating Sensory Science', () => {
  it('enforces vegan & picky refusals (X) at any price', () => {
    const config = createDefaultConfig();
    expect(calcBaseWtp('student_linh', 'shaking_beef', config)).toBe(0);
    expect(calcBaseWtp('devotee_hang', 'hue_beef_noodles', config)).toBe(0);
    expect(calcBaseWtp('little_minh', 'tofu_soup', config)).toBe(0);
    expect(calcBaseWtp('little_minh', 'hue_beef_noodles', config)).toBe(0);
    expect(calcBaseWtp('little_minh', 'shaking_beef', config)).toBe(0);

    const judged = judgeServedDishes(
      [
        {
          teamId: 'r1',
          teamName: 'Pho Star',
          cookedId: 'c1',
          dishId: 'shaking_beef',
          plating: 'harmonious',
          askingPrice: 5,
          cogs: 13,
          whatIfCogs: { FIFO: 13, LIFO: 13, WEIGHTED_AVERAGE: 13 },
        },
      ],
      'student_linh',
      null,
      config
    );
    expect(judged[0].outcome).toBe('not_for_me');
    expect(judged[0].revenue).toBe(0);
  });

  it('rewards Rustic over Refined for Uncle Tâm & Driver Minh (Fancier is not always pricier)', () => {
    const config = createDefaultConfig();
    const tamRustic = calcEffectiveWtp('uncle_tam', 'hue_beef_noodles', 'rustic', null, config);
    const tamRefined = calcEffectiveWtp('uncle_tam', 'hue_beef_noodles', 'refined', null, config);
    expect(tamRustic).toBeGreaterThan(tamRefined);

    const minhRustic = calcEffectiveWtp('driver_minh', 'shaking_beef', 'rustic', null, config);
    const minhRefined = calcEffectiveWtp('driver_minh', 'shaking_beef', 'refined', null, config);
    expect(minhRustic).toBeGreaterThan(minhRefined);

    // Devotee Hằng prefers Refined over Rustic
    const hangRefined = calcEffectiveWtp('devotee_hang', 'tofu_soup', 'refined', null, config);
    const hangRustic = calcEffectiveWtp('devotee_hang', 'tofu_soup', 'rustic', null, config);
    expect(hangRefined).toBeGreaterThan(hangRustic);
  });

  it('handles 3 Diner Decision branches: fair buy (✓), overpriced buy within 1.20x cap (✓ + penalty), and walkaway (!)', () => {
    const config = createDefaultConfig();
    const effective = calcEffectiveWtp('teacher_ngoc', 'hue_beef_noodles', 'harmonious', null, config);
    // Fair asking = effective - 2; Overpriced within 1.20x = effective + 3; Walkaway (> 1.20x) = Math.ceil(effective * 1.25)
    const overpricedAsk = effective + 3;
    const walkawayAsk = Math.ceil(effective * 1.25);
    const judged = judgeServedDishes(
      [
        {
          teamId: 'r1',
          teamName: 'Fair Kitchen',
          cookedId: 'c1',
          dishId: 'hue_beef_noodles',
          plating: 'harmonious',
          askingPrice: effective - 2,
          cogs: 11,
          whatIfCogs: { FIFO: 11, LIFO: 11, WEIGHTED_AVERAGE: 11 },
        },
        {
          teamId: 'r2',
          teamName: 'Slightly Pricey Kitchen',
          cookedId: 'c2',
          dishId: 'hue_beef_noodles',
          plating: 'harmonious',
          askingPrice: overpricedAsk,
          cogs: 11,
          whatIfCogs: { FIFO: 11, LIFO: 11, WEIGHTED_AVERAGE: 11 },
        },
        {
          teamId: 'r3',
          teamName: 'Greedy Kitchen',
          cookedId: 'c3',
          dishId: 'hue_beef_noodles',
          plating: 'harmonious',
          askingPrice: walkawayAsk,
          cogs: 11,
          whatIfCogs: { FIFO: 11, LIFO: 11, WEIGHTED_AVERAGE: 11 },
        },
      ],
      'teacher_ngoc',
      null,
      config
    );

    const fair = judged.find((j) => j.teamId === 'r1')!;
    const slightlyPricey = judged.find((j) => j.teamId === 'r2')!;
    const greedy = judged.find((j) => j.teamId === 'r3')!;

    expect(fair.outcome).toBe('buys');
    expect(fair.paidPrice).toBe(effective - 2);
    expect(fair.overpriced).toBe(false);
    expect(fair.rank).toBe(1);

    expect(slightlyPricey.outcome).toBe('buys');
    expect(slightlyPricey.paidPrice).toBe(effective);
    expect(slightlyPricey.revenue).toBe(effective);
    expect(slightlyPricey.overpriced).toBe(true);
    expect(slightlyPricey.satisfactionScore).toBeLessThan(fair.satisfactionScore);

    expect(greedy.outcome).toBe('too_expensive');
    expect(greedy.paidPrice).toBe(0);
    expect(greedy.revenue).toBe(0);
  });
});

describe('Framing & Promotion Validation (Tversky & Kahneman, 1981)', () => {
  it('computes identical effective prices for Buy 2 get 1 and Combo 3 for 2', () => {
    expect(calcPromoEffectivePrice(3, 2, 1)).toBe(2); // 67%
    expect(calcPromoEffectivePrice(4, 3, 1)).toBe(3); // 75%
    expect(calcPromoEffectivePrice(5, 3, 2)).toBe(3); // 60%
  });

  it('enforces floor price and paid + free stock requirements', () => {
    const config = createDefaultConfig();
    const stock = {
      rice_paper: 0,
      fresh_herbs: 5,
      tomato: 5,
      garlic: 5,
      rice: 5,
      rice_noodles: 2,
      tofu: 5,
      chicken: 5,
      shrimp: 5,
      beef: 5,
    };

    // Not enough rice_noodles for buy 2 + get 1 (needs 3, has 2)
    const insufficient = validatePromoListing(
      {
        ingredient: 'rice_noodles',
        unitPrice: 2,
        qtyAvailable: 3,
        promoType: 'free',
        promoBuy: 2,
        promoGet: 1,
      },
      stock,
      config
    );
    expect(insufficient.valid).toBe(false);

    // Beef floor is $2; $2.50 with buy 2 get 1 -> $1.67 < $2 floor
    const belowFloor = validatePromoListing(
      {
        ingredient: 'beef',
        unitPrice: 2.5,
        qtyAvailable: 3,
        promoType: 'combo',
        promoBuy: 2,
        promoGet: 1,
      },
      stock,
      config
    );
    expect(belowFloor.valid).toBe(false);

    // Valid Beef promo: $4 buy 2 get 1 -> $2.67 >= $2 floor, stock 5 >= 3
    const valid = validatePromoListing(
      {
        ingredient: 'beef',
        unitPrice: 4,
        qtyAvailable: 3,
        promoType: 'combo',
        promoBuy: 2,
        promoGet: 1,
      },
      stock,
      config
    );
    expect(valid.valid).toBe(true);
    expect(valid.effectiveUnitPrice).toBe(2.67);
  });
});

describe('Inventory Costing Lot Book (IAS 2 / Circular 200)', () => {
  it('reproduces the handbook Shaking Beef example: FIFO $8 vs WA $10 vs LIFO $12 for 2 Beef', () => {
    const beefLots: StockLot[] = [
      {
        lotId: 'lot-a',
        ingredient: 'beef',
        qtyInitial: 2,
        qtyRemaining: 2,
        unitCost: 4,
        roundPurchased: 1,
        timestamp: 1000,
        source: 'b2b',
      },
      {
        lotId: 'lot-b',
        ingredient: 'beef',
        qtyInitial: 2,
        qtyRemaining: 2,
        unitCost: 6,
        roundPurchased: 2,
        timestamp: 2000,
        source: 'b2b',
      },
    ];

    expect(consumeIngredient(beefLots, 'beef', 2, 'FIFO').cogs).toBe(8);
    expect(consumeIngredient(beefLots, 'beef', 2, 'WEIGHTED_AVERAGE').cogs).toBe(10);
    expect(consumeIngredient(beefLots, 'beef', 2, 'LIFO').cogs).toBe(12);

    // Full Shaking Beef dish (+ $2 rice + $1 tomato + $1 herbs + $1 garlic = +$5)
    const fullLots: StockLot[] = [
      ...beefLots,
      { lotId: 'r', ingredient: 'rice', qtyInitial: 1, qtyRemaining: 1, unitCost: 2, roundPurchased: 1, timestamp: 1001, source: 'b2b' },
      { lotId: 't', ingredient: 'tomato', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 1002, source: 'b2b' },
      { lotId: 'h', ingredient: 'fresh_herbs', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 1003, source: 'b2b' },
      { lotId: 'g', ingredient: 'garlic', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 1004, source: 'b2b' },
    ];
    const cooked = consumeRecipeWithWhatIf(fullLots, 'shaking_beef', 'FIFO');
    expect(cooked.ok).toBe(true);
    expect(cooked.whatIfCogs).toEqual({
      FIFO: 13, // 8 + 5
      WEIGHTED_AVERAGE: 15, // 10 + 5
      LIFO: 17, // 12 + 5
    });
  });

  it('generates equal-value Opening Stock across Seller teams', () => {
    const config = createDefaultConfig();
    const s1 = generateOpeningStock(config, 's1');
    const s2 = generateOpeningStock(config, 's2');
    expect(getTotalStockValue(s1)).toBe(config.openingStockTargetValue);
    expect(getTotalStockValue(s2)).toBe(config.openingStockTargetValue);
  });
});

describe('Market Event Randomizer', () => {
  it('never repeats the same event two rounds in a row', () => {
    const config = createDefaultConfig();
    let prev = pickNextEvent(config, null);
    for (let i = 0; i < 50; i++) {
      const next = pickNextEvent(config, prev);
      expect(next).not.toBe(prev);
      prev = next;
    }
  });
});
