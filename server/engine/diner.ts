import {
  AFFINITY_MULTIPLIERS,
  DINER_ORDER,
  DISH_ORDER,
  SPEND_MULTIPLIERS,
} from '../../shared/gameConfig';
import type {
  AffinityLevel,
  CostingMethod,
  DinerId,
  DishId,
  DishJudgement,
  EventId,
  GameConfig,
  PlatingStyle,
  RoomSnapshot,
} from '../../shared/types';
import { calcAllReferencePrices, calcReferencePrice, roundMoney } from './pricing';

export function calcBaseWtp(dinerId: DinerId, dishId: DishId, config: GameConfig): number {
  const diner = config.diners[dinerId];
  const affinity = AFFINITY_MULTIPLIERS[diner.affinities[dishId]];
  if (affinity === 0) return 0;
  const refPrice = calcReferencePrice(dishId, config);
  const spend = SPEND_MULTIPLIERS[diner.spendTier];
  return Math.round(refPrice * affinity * spend);
}

export function calcDinerBudget(dinerId: DinerId, config: GameConfig): number {
  let maxWtp = 0;
  for (const dishId of DISH_ORDER) {
    const wtp = calcBaseWtp(dinerId, dishId, config);
    if (wtp > maxWtp) maxWtp = wtp;
  }
  return maxWtp;
}

export function calcEventDemandMultiplier(
  eventId: EventId | null,
  dishId: DishId,
  config: GameConfig
): number {
  if (!eventId) return 1;
  const demand = config.events[eventId]?.demandShock;
  if (!demand) return 1;
  const affected = demand.dishes === 'all' || demand.dishes.includes(dishId);
  if (!affected) return 1;
  const delta = config.shockMultipliers[demand.strength];
  return demand.direction === 'up' ? 1 + delta : 1 - delta;
}

export function calcEffectiveWtp(
  dinerId: DinerId,
  dishId: DishId,
  plating: PlatingStyle,
  eventId: EventId | null,
  config: GameConfig
): number {
  const baseWtp = calcBaseWtp(dinerId, dishId, config);
  if (baseWtp === 0) return 0;
  const eventMult = calcEventDemandMultiplier(eventId, dishId, config);
  const reactionKey = config.diners[dinerId].platingReactions[plating];
  const platingMult = config.platingMultipliers[reactionKey];
  return Math.round(baseWtp * eventMult * platingMult);
}

export interface ServedDishInput {
  teamId: string;
  teamName: string;
  cookedId: string;
  dishId: DishId;
  plating: PlatingStyle;
  askingPrice: number;
  cogs: number;
  whatIfCogs: Record<CostingMethod, number>;
}

export function judgeServedDishes(
  servedList: ServedDishInput[],
  dinerId: DinerId,
  eventId: EventId | null,
  config: GameConfig
): DishJudgement[] {
  const diner = config.diners[dinerId];
  const baseBudget = calcDinerBudget(dinerId, config);
  const walkawayThreshold = config.overpriceWalkawayThreshold ?? 1.2;

  const results: DishJudgement[] = servedList.map((item) => {
    const affinityLevel = diner.affinities[item.dishId];
    const baseWtp = calcBaseWtp(dinerId, item.dishId, config);
    const eventMultiplier = calcEventDemandMultiplier(eventId, item.dishId, config);
    const platingMultiplier = config.platingMultipliers[diner.platingReactions[item.plating]];
    const effectiveWtp = calcEffectiveWtp(dinerId, item.dishId, item.plating, eventId, config);
    // Allow positive event & preferred plating boosts on the diner's top dish to take full effect
    const budget = Math.max(baseBudget, effectiveWtp);

    // 1. X (Not for me): refuses at any price
    if (affinityLevel === 'refuses' || baseWtp === 0) {
      return {
        teamId: item.teamId,
        teamName: item.teamName,
        cookedId: item.cookedId,
        dishId: item.dishId,
        plating: item.plating,
        askingPrice: item.askingPrice,
        paidPrice: 0,
        overpriced: false,
        baseWtp: 0,
        eventMultiplier,
        platingMultiplier,
        effectiveWtp: 0,
        budget,
        outcome: 'not_for_me',
        revenue: 0,
        cogs: item.cogs,
        profit: roundMoney(-item.cogs),
        whatIfProfit: {
          FIFO: roundMoney(-item.whatIfCogs.FIFO),
          LIFO: roundMoney(-item.whatIfCogs.LIFO),
          WEIGHTED_AVERAGE: roundMoney(-item.whatIfCogs.WEIGHTED_AVERAGE),
        },
        satisfactionScore: -100,
        rank: 0,
        feedback: {
          en: `${diner.name.en} refused this dish — it clashes with their diet or taste.`,
          vi: `${diner.name.vi} từ chối món này — không hợp chế độ ăn hoặc khẩu vị.`,
        },
      };
    }

    // 2. ! (Too expensive): asking price exceeds walkaway threshold (default 1.20x) -> walks away, revenue = 0
    const walkawayLimit = roundMoney(Math.min(effectiveWtp, budget) * walkawayThreshold);
    if (item.askingPrice > walkawayLimit) {
      const overBy = roundMoney(item.askingPrice - effectiveWtp);
      return {
        teamId: item.teamId,
        teamName: item.teamName,
        cookedId: item.cookedId,
        dishId: item.dishId,
        plating: item.plating,
        askingPrice: item.askingPrice,
        paidPrice: 0,
        overpriced: true,
        baseWtp,
        eventMultiplier,
        platingMultiplier,
        effectiveWtp,
        budget,
        outcome: 'too_expensive',
        revenue: 0,
        cogs: item.cogs,
        profit: roundMoney(-item.cogs),
        whatIfProfit: {
          FIFO: roundMoney(-item.whatIfCogs.FIFO),
          LIFO: roundMoney(-item.whatIfCogs.LIFO),
          WEIGHTED_AVERAGE: roundMoney(-item.whatIfCogs.WEIGHTED_AVERAGE),
        },
        satisfactionScore: Math.round(-25 - overBy * 5),
        rank: 0,
        feedback: {
          en: `Walked away! Asking $${item.askingPrice} was well above ${diner.name.en}'s perceived value ($${effectiveWtp}).`,
          vi: `Khách bỏ đi! Giá $${item.askingPrice} vượt quá xa mức ${diner.name.vi} cảm thấy xứng đáng ($${effectiveWtp}).`,
        },
      };
    }

    // 3. ✓ (Buys): pays min(asking_price, effective_WTP, budget); flags overpriced if asking > effective_WTP
    const paidPrice = roundMoney(Math.min(item.askingPrice, effectiveWtp, budget));
    const overpriced = item.askingPrice > effectiveWtp || item.askingPrice > budget;
    const surplus = effectiveWtp - paidPrice;
    const favouriteBonus = affinityLevel === 'favourite' ? 20 : affinityLevel === 'loves' ? 8 : 0;
    const overpricePenalty = overpriced ? 25 + (item.askingPrice - effectiveWtp) * 3 : 0;
    const satisfactionScore = Math.round(50 + surplus * 3 + favouriteBonus - overpricePenalty);

    return {
      teamId: item.teamId,
      teamName: item.teamName,
      cookedId: item.cookedId,
      dishId: item.dishId,
      plating: item.plating,
      askingPrice: item.askingPrice,
      paidPrice,
      overpriced,
      baseWtp,
      eventMultiplier,
      platingMultiplier,
      effectiveWtp,
      budget,
      outcome: 'buys',
      revenue: paidPrice,
      cogs: item.cogs,
      profit: roundMoney(paidPrice - item.cogs),
      whatIfProfit: {
        FIFO: roundMoney(paidPrice - item.whatIfCogs.FIFO),
        LIFO: roundMoney(paidPrice - item.whatIfCogs.LIFO),
        WEIGHTED_AVERAGE: roundMoney(paidPrice - item.whatIfCogs.WEIGHTED_AVERAGE),
      },
      satisfactionScore,
      rank: 0,
      feedback: overpriced
        ? {
            en: `${diner.name.en} bought it, but felt overpriced! Asked $${item.askingPrice}; paid only up to their limit ($${paidPrice}).`,
            vi: `${diner.name.vi} vẫn mua nhưng thấy hơi đắt! Hỏi $${item.askingPrice}, khách chỉ trả đúng trần giá trị ($${paidPrice}).`,
          }
        : {
            en: `${diner.name.en} happily bought it for $${paidPrice}! (Valued up to $${effectiveWtp} with ${item.plating} plating.)`,
            vi: `${diner.name.vi} hài lòng mua với giá $${paidPrice}! (Đánh giá tới $${effectiveWtp} với kiểu bày trí ${item.plating}.)`,
          },
    };
  });

  const sorted = [...results].sort((a, b) => b.satisfactionScore - a.satisfactionScore);
  sorted.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });

  return sorted;
}

export function buildHostHiddenData(
  config: GameConfig,
  eventId: EventId | null
): NonNullable<RoomSnapshot['hostHiddenData']> {
  const referencePrices = calcAllReferencePrices(config);
  const wtpMatrix = {} as Record<
    DinerId,
    Record<DishId, { baseWtp: number; effectiveWtp: number; affinity: AffinityLevel }>
  >;
  const dinerBudgets = {} as Record<DinerId, number>;

  for (const dinerId of DINER_ORDER) {
    dinerBudgets[dinerId] = calcDinerBudget(dinerId, config);
    wtpMatrix[dinerId] = {} as Record<
      DishId,
      { baseWtp: number; effectiveWtp: number; affinity: AffinityLevel }
    >;
    for (const dishId of DISH_ORDER) {
      const baseWtp = calcBaseWtp(dinerId, dishId, config);
      const eventMult = calcEventDemandMultiplier(eventId, dishId, config);
      wtpMatrix[dinerId][dishId] = {
        baseWtp,
        effectiveWtp: baseWtp === 0 ? 0 : Math.round(baseWtp * eventMult),
        affinity: config.diners[dinerId].affinities[dishId],
      };
    }
  }

  return {
    diners: config.diners,
    referencePrices,
    wtpMatrix,
    dinerBudgets,
  };
}
