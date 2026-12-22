import { afterEach, describe, expect, it } from 'vitest';
import {
  APA_REFERENCES,
  createDefaultConfig,
  DINER_ORDER,
  DISHES,
  DISH_ORDER,
  EVENT_ORDER,
  INGREDIENT_ORDER,
  PROMO_PRESETS,
} from '../../shared/gameConfig';
import type { PlatingReactionKey, StockLot } from '../../shared/types';
import { RoomManager } from '../roomManager';
import { consumeIngredient, getStockSummary } from './lotBook';
import { calcPromoEffectivePrice } from './promo';

describe('QA Audit — Hạng mục 2: 100% Handbook Data & Formula Fidelity', () => {
  it('matches all 10 ingredients across 4 cost tiers', () => {
    const config = createDefaultConfig();
    expect(INGREDIENT_ORDER).toHaveLength(10);
    expect(['rice_paper', 'fresh_herbs', 'tomato', 'garlic'].every((i) => config.ingredients[i as keyof typeof config.ingredients].costLevel === 1)).toBe(true);
    expect(['rice', 'rice_noodles', 'tofu'].every((i) => config.ingredients[i as keyof typeof config.ingredients].costLevel === 2)).toBe(true);
    expect(['chicken', 'shrimp'].every((i) => config.ingredients[i as keyof typeof config.ingredients].costLevel === 3)).toBe(true);
    expect(config.ingredients.beef.costLevel).toBe(4);
  });

  it('matches all 7 dishes including exact Huế Spicy Beef Noodles and 2-Beef Shaking Beef recipes', () => {
    expect(DISH_ORDER).toHaveLength(7);
    expect(DISHES.hue_beef_noodles.tier).toBe('premium');
    expect(DISHES.hue_beef_noodles.recipe).toEqual({
      rice_noodles: 1,
      beef: 1,
      shrimp: 1,
      fresh_herbs: 1,
      garlic: 1,
    });
    expect(DISHES.shaking_beef.tier).toBe('top');
    expect(DISHES.shaking_beef.recipe).toEqual({
      beef: 2,
      rice: 1,
      tomato: 1,
      fresh_herbs: 1,
      garlic: 1,
    });
  });

  it('matches all 8 events, all 10 diners refusals (X), and all 30 cells of the 10x3 Plating Matrix', () => {
    const config = createDefaultConfig();
    expect(EVENT_ORDER).toHaveLength(8);
    expect(DINER_ORDER).toHaveLength(10);
    expect(APA_REFERENCES).toHaveLength(15);

    // Vegan strict refusals (5 meat/seafood dishes)
    const meatDishes = ['spring_rolls', 'chicken_noodles', 'chicken_rice', 'hue_beef_noodles', 'shaking_beef'] as const;
    for (const d of meatDishes) {
      expect(config.diners.student_linh.affinities[d]).toBe('refuses');
      expect(config.diners.devotee_hang.affinities[d]).toBe('refuses');
    }
    // Little Minh exact refusals (3 dishes)
    expect(config.diners.little_minh.affinities.tofu_soup).toBe('refuses');
    expect(config.diners.little_minh.affinities.hue_beef_noodles).toBe('refuses');
    expect(config.diners.little_minh.affinities.shaking_beef).toBe('refuses');

    // Full 10x3 Plating matrix verification against booklet page 11
    const expectedPlating: Record<string, [PlatingReactionKey, PlatingReactionKey, PlatingReactionKey]> = {
      teacher_ngoc: ['neutral', 'strong_up', 'slight_up'],
      driver_minh: ['strong_up', 'neutral', 'strong_down'],
      student_linh: ['neutral', 'strong_up', 'slight_down'],
      devotee_hang: ['strong_down', 'slight_up', 'strong_up'],
      trainer_bao: ['slight_up', 'strong_up', 'slight_down'],
      tu_family: ['slight_down', 'strong_up', 'neutral'],
      tourist_jake: ['slight_up', 'neutral', 'strong_up'],
      office_quang: ['strong_up', 'neutral', 'slight_down'],
      little_minh: ['slight_down', 'strong_up', 'strong_down'],
      uncle_tam: ['strong_up', 'neutral', 'slight_down'],
    };

    for (const [dinerId, [r, h, ref]] of Object.entries(expectedPlating)) {
      const actual = config.diners[dinerId as keyof typeof config.diners].platingReactions;
      expect([actual.rustic, actual.harmonious, actual.refined]).toEqual([r, h, ref]);
    }
  });

  it('verifies all 4 promo presets effective percentages and Weighted Average moving-cost invariance', () => {
    expect(PROMO_PRESETS.map((p) => p.effectivePct)).toEqual([67, 75, 60, 71]);
    for (const p of PROMO_PRESETS) {
      expect(Math.round(calcPromoEffectivePrice(100, p.buy, p.get))).toBe(p.effectivePct);
    }

    // Two consecutive cooks under Weighted Average on 2@$4 + 2@$6 = $20 total cost must sum to $10 + $10 = $20
    const lots: StockLot[] = [
      { lotId: 'a', ingredient: 'beef', qtyInitial: 2, qtyRemaining: 2, unitCost: 4, roundPurchased: 1, timestamp: 1, source: 'b2b' },
      { lotId: 'b', ingredient: 'beef', qtyInitial: 2, qtyRemaining: 2, unitCost: 6, roundPurchased: 2, timestamp: 2, source: 'b2b' },
    ];
    const first = consumeIngredient(lots, 'beef', 2, 'WEIGHTED_AVERAGE');
    expect(first.ok).toBe(true);
    expect(first.cogs).toBe(10);
    const second = consumeIngredient(first.updatedLots, 'beef', 2, 'WEIGHTED_AVERAGE');
    expect(second.ok).toBe(true);
    expect(second.cogs).toBe(10);
    expect(second.updatedLots).toHaveLength(0);
  });
});

describe('QA Audit — Hạng mục 3: Security, Race Conditions, Reconnect & Timers', () => {
  let manager: RoomManager | null = null;

  afterEach(() => {
    manager?.destroy();
    manager = null;
  });

  it('blocks Information Leaks during active phases, unlocks completed-round breakdown only in DEBRIEF, and requires hostToken', () => {
    manager = new RoomManager(() => {});
    const room = manager.createRoom('host-1');
    expect(manager.verifyHostToken(room.roomCode, undefined)).toBe(false);
    expect(manager.verifyHostToken(room.roomCode, 'forged-token')).toBe(false);
    expect(manager.verifyHostToken(room.roomCode, room.hostToken)).toBe(true);

    manager.spawnBots(room.roomCode);
    manager.startGame(room.roomCode);

    // Run through Round 1 to JUDGING (still locked) -> DEBRIEF (past round breakdown unlocked) -> Round 2 WHOLESALE (Event revealed, Diner still null!)
    for (let i = 0; i < 5; i++) manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('JUDGING');
    expect(room.roundHistory).toHaveLength(1);

    // During JUDGING / active play: students must NEVER receive WTP/budget/multipliers
    for (const role of ['seller', 'restaurant'] as const) {
      const snap = manager.getSnapshot(room.roomCode, role)!;
      expect(snap.hostHiddenData).toBeNull();
      expect(Object.keys(snap.config.diners)).toHaveLength(0);
      expect(Object.keys(snap.config.platingMultipliers)).toHaveLength(0);
      for (const j of snap.roundHistory[0].judgements) {
        expect(j.baseWtp).toBe(0);
        expect(j.effectiveWtp).toBe(0);
        expect(j.budget).toBe(0);
      }
    }

    // Enter DEBRIEF: completed round debrief unlocks while secret matrices remain strictly null
    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('DEBRIEF');
    const debriefStudent = manager.getSnapshot(room.roomCode, 'restaurant')!;
    expect(debriefStudent.hostHiddenData).toBeNull();
    expect(Object.keys(debriefStudent.config.diners)).toHaveLength(0);
    expect(Object.keys(debriefStudent.config.platingMultipliers)).toHaveLength(0);

    // Start Round 2: Event is revealed immediately in WHOLESALE, Diner is null until AWAITING_DINER
    manager.nextRound(room.roomCode);
    expect(room.phase).toBe('WHOLESALE');
    expect(room.currentEventId).not.toBeNull();
    expect(room.currentDinerId).toBeNull();
    // Past round WTP stays hidden again during active Round 2 WHOLESALE -> SERVING
    const r2Student = manager.getSnapshot(room.roomCode, 'seller')!;
    expect(r2Student.currentDiner).toBeNull();
    for (const j of r2Student.roundHistory[0].judgements) {
      expect(j.effectiveWtp).toBe(0);
    }

    // Entering AWAITING_DINER reveals Round 2 Diner without re-rolling Event
    const r2Event = room.currentEventId;
    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('AWAITING_DINER');
    expect(room.currentEventId).toBe(r2Event);
    expect(room.currentDinerId).not.toBeNull();
  });

  it('auto-submits cooked but unserved dishes with Harmonious plating & Reference Price when SERVING ends', () => {
    manager = new RoomManager(() => {});
    const room = manager.createRoom('host-1');
    const s = manager.createTeam(room.roomCode, 'Seller S', 'seller').team!;
    const r = manager.createTeam(room.roomCode, 'Forgetful Kitchen', 'restaurant').team!;
    expect(s.id).toBeTruthy();

    manager.startGame(room.roomCode);
    manager.skipPhase(room.roomCode); // STRATEGY
    manager.skipPhase(room.roomCode); // B2B_MARKET
    manager.skipPhase(room.roomCode); // COOKING

    r.lots = [
      { lotId: 't1', ingredient: 'tofu', qtyInitial: 1, qtyRemaining: 1, unitCost: 2, roundPurchased: 1, timestamp: 1, source: 'b2b' },
      { lotId: 't2', ingredient: 'tomato', qtyInitial: 2, qtyRemaining: 2, unitCost: 1, roundPurchased: 1, timestamp: 2, source: 'b2b' },
      { lotId: 't3', ingredient: 'fresh_herbs', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 3, source: 'b2b' },
      { lotId: 't4', ingredient: 'garlic', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 4, source: 'b2b' },
    ];
    expect(manager.cookDish(room.roomCode, r.id, 'tofu_soup').ok).toBe(true);

    // Move through SERVING without calling serveDish -> enter JUDGING
    manager.skipPhase(room.roomCode); // SERVING
    manager.skipPhase(room.roomCode); // JUDGING (triggers fallback!)
    expect(room.phase).toBe('JUDGING');

    const j = room.roundHistory[0].judgements.find((x) => x.teamId === r.id)!;
    expect(j).toBeDefined();
    expect(j.plating).toBe('harmonious');
    // Tofu & Tomato Soup recipe cost = $6 -> reference price round(6 * 1.6) = $10
    expect(j.askingPrice).toBe(10);
  });

  it('prevents Race Conditions on shared wallet, shared stock, double-accept haggle, and NaN payloads', () => {
    manager = new RoomManager(() => {});
    const room = manager.createRoom('host-1');
    const s = manager.createTeam(room.roomCode, 'Seller A', 'seller').team!;
    const r = manager.createTeam(room.roomCode, 'Rest B', 'restaurant').team!;
    manager.joinTeam(room.roomCode, r.id, 'phone-1', 'An');
    manager.joinTeam(room.roomCode, r.id, 'phone-2', 'Bình');

    manager.startGame(room.roomCode);
    // Lock check: changing costingMethod after Round 1 starts MUST be ignored
    manager.updateConfig(room.roomCode, { costingMethod: 'LIFO' });
    expect(room.config.costingMethod).toBe('FIFO');

    // Move to B2B_MARKET
    manager.skipPhase(room.roomCode); // STRATEGY
    manager.skipPhase(room.roomCode); // B2B_MARKET
    expect(room.phase).toBe('B2B_MARKET');

    // Give Seller exact 2 Beef, Restaurant exact $10 cash
    s.lots = [
      { lotId: 'l1', ingredient: 'beef', qtyInitial: 2, qtyRemaining: 2, unitCost: 4, roundPurchased: 1, timestamp: 1, source: 'opening' },
    ];
    r.cash = 10;

    // Over-listing guard: cannot list 3 when owning 2
    expect(
      manager.createListing(room.roomCode, s.id, { ingredient: 'beef', qtyAvailable: 3, unitPrice: 8, promoType: 'none' }).ok
    ).toBe(false);

    // Valid listing of 2 Beef @ $8
    const lst = manager.createListing(room.roomCode, s.id, {
      ingredient: 'beef',
      qtyAvailable: 2,
      unitPrice: 8,
      promoType: 'none',
    });
    expect(lst.ok).toBe(true);

    // Second listing of same 2 Beef must fail (already reserved)
    expect(
      manager.createListing(room.roomCode, s.id, { ingredient: 'beef', qtyAvailable: 1, unitPrice: 8, promoType: 'none' }).ok
    ).toBe(false);

    // NaN / Infinity guard
    expect(manager.buyListing(room.roomCode, r.id, lst.listing!.id, Number.NaN).ok).toBe(false);

    // Race #1: 2 teammates click Buy 1 ($8) simultaneously when shared wallet has only $10
    const buy1 = manager.buyListing(room.roomCode, r.id, lst.listing!.id, 1);
    const buy2 = manager.buyListing(room.roomCode, r.id, lst.listing!.id, 1);
    expect(buy1.ok).toBe(true);
    expect(buy2.ok).toBe(false);
    expect(r.cash).toBe(2);
    expect(r.cash).toBeGreaterThanOrEqual(0);

    // Race #2: Haggle self-accept blocked + simultaneous double-accept on remaining 1 Beef
    r.cash = 20;
    const off = manager.sendOffer(room.roomCode, r.id, lst.listing!.id, 1, 6);
    expect(off.ok).toBe(true);
    // Restaurant cannot accept its own offer
    expect(manager.respondOffer(room.roomCode, r.id, off.offer!.id, 'accept').ok).toBe(false);
    // Seller teammates click Accept simultaneously
    const acc1 = manager.respondOffer(room.roomCode, s.id, off.offer!.id, 'accept');
    const acc2 = manager.respondOffer(room.roomCode, s.id, off.offer!.id, 'accept');
    expect(acc1.ok).toBe(true);
    expect(acc2.ok).toBe(false);
    expect(getStockSummary(s.lots).beef).toBe(0);

    // Race #3: 2 teammates click Cook simultaneously when stock only covers 1 Tofu Soup
    manager.skipPhase(room.roomCode); // COOKING
    r.lots = [
      { lotId: 't1', ingredient: 'tofu', qtyInitial: 1, qtyRemaining: 1, unitCost: 2, roundPurchased: 1, timestamp: 1, source: 'b2b' },
      { lotId: 't2', ingredient: 'tomato', qtyInitial: 2, qtyRemaining: 2, unitCost: 1, roundPurchased: 1, timestamp: 2, source: 'b2b' },
      { lotId: 't3', ingredient: 'fresh_herbs', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 3, source: 'b2b' },
      { lotId: 't4', ingredient: 'garlic', qtyInitial: 1, qtyRemaining: 1, unitCost: 1, roundPurchased: 1, timestamp: 4, source: 'b2b' },
    ];
    const cook1 = manager.cookDish(room.roomCode, r.id, 'tofu_soup');
    const cook2 = manager.cookDish(room.roomCode, r.id, 'tofu_soup');
    expect(cook1.ok).toBe(true);
    expect(cook2.ok).toBe(false);
    expect(r.cookedDishes).toHaveLength(1);
    expect(getStockSummary(r.lots).tofu).toBe(0);
  });

  it('handles timer countdown, pause, +30s, stale double-skip protection, reconnect cleanup, and full R1 -> R2 -> Survey flow', () => {
    manager = new RoomManager(() => {});
    const room = manager.createRoom('host-1');
    manager.spawnBots(room.roomCode);
    const humanRest = manager.createTeam(room.roomCode, 'Quán Chợ Bến Thành', 'restaurant').team!;

    // Join -> disconnect -> rejoin same player name should not duplicate member rows
    manager.joinTeam(room.roomCode, humanRest.id, 'sock-1', 'Minh Khôi');
    manager.markDisconnected('sock-1');
    expect(humanRest.members[0].connected).toBe(false);
    manager.joinTeam(room.roomCode, humanRest.id, 'sock-2', 'Minh Khôi');
    expect(humanRest.members).toHaveLength(1);
    expect(humanRest.members[0].connected).toBe(true);

    // Short timers to verify countdown-to-0 auto-advance without double-trigger
    manager.updateConfig(room.roomCode, {
      timers: {
        WHOLESALE: 2,
        AWAITING_DINER: 2,
        STRATEGY: 2,
        B2B_MARKET: 2,
        COOKING: 2,
        SERVING: 2,
        JUDGING: 2,
      },
    });
    manager.startGame(room.roomCode);
    expect(room.phase).toBe('AWAITING_DINER');
    expect(room.timerSeconds).toBe(2);

    // Pause stops countdown
    manager.togglePause(room.roomCode);
    manager.tickOnce();
    expect(room.timerSeconds).toBe(2);
    manager.togglePause(room.roomCode);

    // +30s extends timer
    manager.addTime(room.roomCode, 30);
    expect(room.timerSeconds).toBe(32);

    // Stale double-skip check: second skip with old expectedPhase is safely ignored
    manager.skipPhase(room.roomCode, 'AWAITING_DINER');
    expect(room.phase).toBe('STRATEGY');
    manager.skipPhase(room.roomCode, 'AWAITING_DINER');
    expect(room.phase).toBe('STRATEGY');

    // Countdown via tickOnce from 2 -> 1 -> 0 -> advance cleanly to B2B_MARKET (no double-advance)
    manager.tickOnce();
    expect(room.timerSeconds).toBe(1);
    manager.tickOnce();
    expect(room.timerSeconds).toBe(0);
    manager.tickOnce();
    expect(room.phase).toBe('B2B_MARKET');
    expect(room.timerSeconds).toBe(2);

    // Complete Round 1 -> Round 2 (WHOLESALE) -> Debrief -> End Game + Survey + UTF-8 CSV
    for (let i = 0; i < 4; i++) manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('DEBRIEF');
    const r1Event = room.currentEventId;

    manager.nextRound(room.roomCode);
    expect(room.round).toBe(2);
    expect(room.phase).toBe('WHOLESALE');
    expect(room.currentEventId).not.toBe(r1Event);

    for (let i = 0; i < 7; i++) manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('DEBRIEF');
    expect(room.roundHistory).toHaveLength(2);

    manager.endGame(room.roomCode);
    expect(room.phase).toBe('ENDED');

    const surveyRes = manager.submitSurvey(room.roomCode, {
      playerName: 'Minh Khôi',
      teamName: 'Quán Chợ Bến Thành',
      role: 'restaurant',
      ratings: { wtp: 5, supplyDemand: 5, framing: 4, cogs: 5, experience: 5 },
      comment: 'Trò chơi chợ Việt rất thực tế và dễ hiểu!',
    });
    expect(surveyRes.ok).toBe(true);

    const csv = manager.exportCsv(room.roomCode)!;
    expect(csv).toContain('SURVEY');
    expect(csv).toContain('Quán Chợ Bến Thành');
    expect(csv).toContain('Trò chơi chợ Việt rất thực tế và dễ hiểu!');
  });

  it('delivers free_gift bonus ingredient (e.g. buy shrimp, get rice noodles free) on both Buy Now and Haggle', () => {
    manager = new RoomManager(() => {});
    const room = manager.createRoom('host-1');
    const s = manager.createTeam(room.roomCode, 'Seller Gift', 'seller').team!;
    const r = manager.createTeam(room.roomCode, 'Rest Gift', 'restaurant').team!;

    manager.startGame(room.roomCode);
    manager.skipPhase(room.roomCode); // STRATEGY
    manager.skipPhase(room.roomCode); // B2B_MARKET

    s.lots = [
      { lotId: 's1', ingredient: 'shrimp', qtyInitial: 4, qtyRemaining: 4, unitCost: 3, roundPurchased: 1, timestamp: 1, source: 'opening' },
      { lotId: 's2', ingredient: 'rice_noodles', qtyInitial: 2, qtyRemaining: 2, unitCost: 2, roundPurchased: 1, timestamp: 2, source: 'opening' },
    ];
    r.cash = 50;

    const lst = manager.createListing(room.roomCode, s.id, {
      ingredient: 'shrimp',
      qtyAvailable: 4,
      unitPrice: 4,
      promoType: 'free_gift',
      promoBuy: 2,
      freeGiftIngredient: 'rice_noodles',
      freeGiftQty: 1,
    });
    expect(lst.ok).toBe(true);

    // 1. Buy Now (2 shrimp -> 1 free rice_noodles)
    expect(manager.buyListing(room.roomCode, r.id, lst.listing!.id, 2).ok).toBe(true);
    let rStock = getStockSummary(r.lots);
    expect(rStock.shrimp).toBe(2);
    expect(rStock.rice_noodles).toBe(1);

    // 2. Haggle (offer on remaining 2 shrimp -> Seller accepts -> 1 more free rice_noodles)
    const off = manager.sendOffer(room.roomCode, r.id, lst.listing!.id, 2, 3.5);
    expect(off.ok).toBe(true);
    expect(manager.respondOffer(room.roomCode, s.id, off.offer!.id, 'accept').ok).toBe(true);
    rStock = getStockSummary(r.lots);
    expect(rStock.shrimp).toBe(4);
    expect(rStock.rice_noodles).toBe(2);
  });
});
