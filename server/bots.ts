import { DISHES, DISH_ORDER, INGREDIENT_ORDER, PROMO_PRESETS } from '../shared/gameConfig';
import type { DishId, IngredientId, PlatingStyle, PromoFrameType, TeamState } from '../shared/types';
import { calcReferencePrice, roundHalf } from './engine/pricing';
import { getStockSummary } from './engine/lotBook';
import type { RoomInstance } from './roomManager';

/** Picks sensible dishes for a Restaurant bot based on the diner's public dietary clues (no cheating on exact WTP). */
function pickCandidateDishes(room: RoomInstance): DishId[] {
  const dinerId = room.currentDinerId;
  if (dinerId === 'student_linh' || dinerId === 'devotee_hang') {
    return ['veg_fried_rice', 'tofu_soup'];
  }
  if (dinerId === 'little_minh') {
    return ['chicken_rice', 'chicken_noodles', 'spring_rolls', 'veg_fried_rice'];
  }
  if (dinerId === 'teacher_ngoc' || dinerId === 'uncle_tam' || dinerId === 'tourist_jake') {
    return ['hue_beef_noodles', 'shaking_beef', 'spring_rolls', 'chicken_noodles'];
  }
  return ['shaking_beef', 'hue_beef_noodles', 'chicken_rice', 'chicken_noodles', 'veg_fried_rice'];
}

function pickBotPlating(room: RoomInstance, botIndex: number): PlatingStyle {
  const dinerId = room.currentDinerId;
  if (dinerId === 'driver_minh' || dinerId === 'office_quang' || dinerId === 'uncle_tam') {
    return botIndex % 2 === 0 ? 'rustic' : 'harmonious';
  }
  if (dinerId === 'devotee_hang' || dinerId === 'tourist_jake') {
    return botIndex % 2 === 0 ? 'refined' : 'harmonious';
  }
  return botIndex % 2 === 0 ? 'harmonious' : 'rustic';
}

export function runBotActionsForPhase(
  room: RoomInstance,
  actions: {
    buyWholesale: (teamId: string, ingredient: IngredientId, qty: number) => { ok: boolean };
    createListing: (
      teamId: string,
      payload: {
        ingredient: IngredientId;
        qtyAvailable: number;
        unitPrice: number;
        promoType: PromoFrameType;
        promoBuy?: number;
        promoGet?: number;
        freeGiftIngredient?: IngredientId;
        freeGiftQty?: number;
      }
    ) => { ok: boolean };
    buyListing: (teamId: string, listingId: string, qty: number) => { ok: boolean };
    cookDish: (teamId: string, dishId: DishId) => { ok: boolean };
    serveDish: (teamId: string, cookedId: string, plating: PlatingStyle, askingPrice: number) => { ok: boolean };
  }
): void {
  const sellerBots = room.teams.filter((t) => t.isBot && t.role === 'seller');
  const restaurantBots = room.teams.filter((t) => t.isBot && t.role === 'restaurant');

  if (room.phase === 'WHOLESALE') {
    for (const bot of sellerBots) {
      const targetIngredients: IngredientId[] = ['beef', 'shrimp', 'chicken', 'rice_noodles', 'rice', 'tofu', 'tomato', 'fresh_herbs', 'garlic', 'rice_paper'];
      for (const ing of targetIngredients) {
        const price = room.wholesalePrices[ing];
        if (bot.cash >= price * 2 + 8) {
          actions.buyWholesale(bot.id, ing, 2);
        }
      }
    }
    return;
  }

  if (room.phase === 'B2B_MARKET') {
    // 1. Seller bots publish varied listings including A/B framing promos for rich classroom Debrief data
    const frameCycle: PromoFrameType[] = ['free', 'combo', 'none', 'free_gift'];
    sellerBots.forEach((bot, botIdx) => {
      const stock = getStockSummary(bot.lots);
      let listedCount = 0;
      for (const ing of INGREDIENT_ORDER) {
        const qty = stock[ing];
        if (qty <= 0 || listedCount >= 6) continue;
        const alreadyListed = room.listings.some(
          (l) => l.active && l.round === room.round && l.sellerTeamId === bot.id && l.ingredient === ing
        );
        if (alreadyListed) continue;

        const basePrice = room.wholesalePrices[ing] ?? room.config.ingredients[ing].typicalPrice;
        const listPrice = Math.max(room.config.ingredients[ing].floorPrice + 0.5, roundHalf(basePrice * 1.35));
        const frame = frameCycle[(botIdx + listedCount + room.round) % frameCycle.length];

        if ((frame === 'free' || frame === 'combo') && qty >= 3) {
          const preset = PROMO_PRESETS[0]; // Buy 2 get 1
          const res = actions.createListing(bot.id, {
            ingredient: ing,
            qtyAvailable: qty,
            unitPrice: Math.max(listPrice, roundHalf(room.config.ingredients[ing].floorPrice * 1.6)),
            promoType: frame,
            promoBuy: preset.buy,
            promoGet: preset.get,
          });
          if (res.ok) {
            listedCount++;
            continue;
          }
        }

        if (frame === 'free_gift' && qty >= 2 && ing !== 'garlic' && stock.garlic >= 1) {
          const res = actions.createListing(bot.id, {
            ingredient: ing,
            qtyAvailable: qty,
            unitPrice: listPrice,
            promoType: 'free_gift',
            promoBuy: 2,
            freeGiftIngredient: 'garlic',
            freeGiftQty: 1,
          });
          if (res.ok) {
            listedCount++;
            continue;
          }
        }

        const res = actions.createListing(bot.id, {
          ingredient: ing,
          qtyAvailable: qty,
          unitPrice: listPrice,
          promoType: 'none',
        });
        if (res.ok) listedCount++;
      }
    });

    // 2. Restaurant bots buy ingredients needed for their chosen target dish
    const candidates = pickCandidateDishes(room);
    restaurantBots.forEach((bot, idx) => {
      const targetDish = candidates[idx % candidates.length];
      const recipe = DISHES[targetDish].recipe;
      const stock = getStockSummary(bot.lots);

      for (const [ingId, needed] of Object.entries(recipe) as Array<[IngredientId, number]>) {
        const deficit = needed - (stock[ingId] ?? 0);
        if (deficit <= 0) continue;

        const matchingListings = room.listings
          .filter((l) => l.active && l.round === room.round && l.ingredient === ingId && l.qtyAvailable > 0)
          .sort((a, b) => a.unitPrice - b.unitPrice);

        for (const listing of matchingListings) {
          const refreshedStock = getStockSummary(bot.lots);
          const stillNeed = needed - (refreshedStock[ingId] ?? 0);
          if (stillNeed <= 0) break;

          const buyQty =
            listing.promoType === 'free' || listing.promoType === 'combo'
              ? listing.promoBuy ?? 2
              : listing.promoType === 'free_gift'
                ? listing.promoBuy ?? 2
                : Math.min(stillNeed, listing.qtyAvailable);

          actions.buyListing(bot.id, listing.id, buyQty);
        }
      }
    });
    return;
  }

  if (room.phase === 'COOKING') {
    const candidates = pickCandidateDishes(room);
    for (const bot of restaurantBots) {
      const alreadyCooked = bot.cookedDishes.some((c) => c.round === room.round);
      if (alreadyCooked) continue;

      const tryOrder = [...candidates, ...DISH_ORDER.filter((d) => !candidates.includes(d))];
      for (const dishId of tryOrder) {
        const res = actions.cookDish(bot.id, dishId);
        if (res.ok) break;
      }
    }
    return;
  }

  if (room.phase === 'SERVING') {
    restaurantBots.forEach((bot, idx) => {
      const dish = bot.cookedDishes.find((c) => c.round === room.round && !c.served);
      if (!dish) return;
      const refPrice = calcReferencePrice(dish.dishId, room.config);
      const plating = pickBotPlating(room, idx);
      // Price near reference price (one slightly conservative, one slightly ambitious)
      const askingPrice = Math.max(Math.ceil(dish.cogs + 2), Math.round(refPrice * (idx % 2 === 0 ? 1.0 : 1.15)));
      actions.serveDish(bot.id, dish.cookedId, plating, askingPrice);
    });
  }
}

export function botShouldAcceptHaggle(
  botTeam: TeamState,
  proposedUnitPrice: number,
  ingredient: IngredientId,
  room: RoomInstance
): boolean {
  const floor = room.config.ingredients[ingredient].floorPrice;
  const wholesale = room.wholesalePrices[ingredient] ?? room.config.ingredients[ingredient].typicalPrice;
  if (botTeam.role === 'seller') {
    return proposedUnitPrice >= Math.max(floor, wholesale * 0.95);
  }
  return proposedUnitPrice <= wholesale * 1.6;
}
