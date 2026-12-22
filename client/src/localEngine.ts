import { createDefaultConfig, DISHES, DISH_ORDER, INGREDIENT_ORDER, PROMO_PRESETS } from '@shared/gameConfig';
import type {
  CookedDish,
  DinerId,
  DishId,
  EventId,
  GameConfig,
  HaggleOffer,
  IngredientId,
  MarketListing,
  Phase,
  PlatingStyle,
  PromoFrameType,
  PublicDinerView,
  Role,
  RoomSnapshot,
  RoundSummary,
  StockLot,
  SurveyResponse,
  TeamRole,
  TeamState,
  TradeRecord,
} from '@shared/types';
import { buildHostHiddenData, judgeServedDishes, type ServedDishInput } from '@engine/diner';
import { pickNextDiner, pickNextEvent } from '@engine/events';
import {
  consumeIngredient,
  consumeRecipeWithWhatIf,
  generateOpeningStock,
  getStockSummary,
  getTotalStockValue,
} from '@engine/lotBook';
import { calcReferencePrice, calcWholesalePrices, roundHalf, roundMoney } from '@engine/pricing';
import { calcPromoEffectivePrice, validatePromoListing } from '@engine/promo';

export type ActionDispatcher = <T = { ok: boolean; error?: string }>(
  event: string,
  payload?: unknown
) => Promise<T>;

const PHASE_SEQUENCE: Phase[] = [
  'WHOLESALE',
  'AWAITING_DINER',
  'STRATEGY',
  'B2B_MARKET',
  'COOKING',
  'SERVING',
  'JUDGING',
  'DEBRIEF',
];

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function pickCandidateDishes(dinerId: DinerId | null): DishId[] {
  if (dinerId === 'student_linh' || dinerId === 'devotee_hang') return ['veg_fried_rice', 'tofu_soup'];
  if (dinerId === 'little_minh') return ['chicken_rice', 'chicken_noodles', 'spring_rolls', 'veg_fried_rice'];
  if (dinerId === 'teacher_ngoc' || dinerId === 'uncle_tam' || dinerId === 'tourist_jake') {
    return ['hue_beef_noodles', 'shaking_beef', 'spring_rolls', 'chicken_noodles'];
  }
  return ['shaking_beef', 'hue_beef_noodles', 'chicken_rice', 'chicken_noodles', 'veg_fried_rice'];
}

export class LocalMarketEngine {
  roomCode = 'LOCAL1';
  phase: Phase = 'LOBBY';
  round = 0;
  timerSeconds = 0;
  timerPaused = false;
  config: GameConfig = createDefaultConfig();
  currentEventId: EventId | null = null;
  lastEventId: EventId | null = null;
  currentDinerId: DinerId | null = null;
  usedDiners: DinerId[] = [];
  wholesalePrices: Record<IngredientId, number> = calcWholesalePrices(this.config, null);
  teams: TeamState[] = [];
  listings: MarketListing[] = [];
  offers: HaggleOffer[] = [];
  trades: TradeRecord[] = [];
  roundHistory: RoundSummary[] = [];
  surveys: SurveyResponse[] = [];

  humanSellerId = '';
  humanRestaurantId = '';
  private listeners = new Set<() => void>();
  private tickHandle: ReturnType<typeof setInterval> | null = null;

  constructor(initialRole: Role, enableTimer = true) {
    const humanSeller = this.addTeamInternal('My Stall (Seller)', 'seller', false);
    this.addTeamInternal('Cô Ba Market Stall (Bot)', 'seller', true);
    const humanRest = this.addTeamInternal('My Kitchen (Restaurant)', 'restaurant', false);
    this.addTeamInternal('Phở Xưa Kitchen (Bot)', 'restaurant', true);

    this.humanSellerId = humanSeller.id;
    this.humanRestaurantId = humanRest.id;
    humanSeller.members.push({ socketId: 'local-s', name: 'You', connected: true });
    humanRest.members.push({ socketId: 'local-r', name: 'You', connected: true });

    // Entering directly as Seller or Restaurant auto-starts Round 1 straight into B2B_MARKET
    // so the player immediately sees active stalls, Opening Stock, Event & Diner clues and can act!
    if (initialRole === 'seller' || initialRole === 'restaurant') {
      this.startGame();
      this.enterPhase('B2B_MARKET');
    }

    if (enableTimer) {
      this.tickHandle = setInterval(() => this.tick(), 1000);
    }
  }

  destroy(): void {
    if (this.tickHandle) clearInterval(this.tickHandle);
    this.listeners.clear();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private addTeamInternal(name: string, role: TeamRole, isBot: boolean): TeamState {
    const startCash = role === 'seller' ? this.config.startingCashSeller : this.config.startingCashRestaurant;
    const team: TeamState = {
      id: makeId(role === 'seller' ? 'sel' : 'res'),
      name,
      role,
      isBot,
      members: [],
      cash: startCash,
      startingCash: startCash,
      lots: [],
      cookedDishes: [],
      ledger: [],
    };
    this.teams.push(team);
    return team;
  }

  getTeamIdForRole(role: Role): string | null {
    if (role === 'seller') return this.humanSellerId;
    if (role === 'restaurant') return this.humanRestaurantId;
    return null;
  }

  getSnapshot(role: Role): RoomSnapshot {
    const currentDiner: PublicDinerView | null = this.currentDinerId
      ? {
          id: this.currentDinerId,
          name: this.config.diners[this.currentDinerId].name,
          shortRole: this.config.diners[this.currentDinerId].shortRole,
          clues: this.config.diners[this.currentDinerId].clues,
        }
      : null;

    const isHost = role === 'host';
    const unlockCompletedDebrief = this.phase === 'DEBRIEF' || this.phase === 'ENDED';

    const safeConfig: GameConfig = isHost
      ? structuredClone(this.config)
      : {
          ...structuredClone(this.config),
          platingMultipliers: {} as GameConfig['platingMultipliers'],
          diners: {} as GameConfig['diners'],
        };

    const safeHistory: RoundSummary[] =
      isHost || unlockCompletedDebrief
        ? structuredClone(this.roundHistory)
        : this.roundHistory.map((r) => ({
            ...r,
            judgements: r.judgements.map((j) => ({
              ...j,
              baseWtp: 0,
              eventMultiplier: 0,
              platingMultiplier: 0,
              effectiveWtp: 0,
              budget: 0,
              feedback:
                j.outcome === 'buys'
                  ? {
                      en: `Diner bought your dish for $${j.revenue}!`,
                      vi: `Thực khách đã mua món của bạn với giá $${j.revenue}!`,
                    }
                  : j.outcome === 'too_expensive'
                    ? {
                        en: `Walked away! Asking $${j.askingPrice} was above what this diner felt the dish was worth.`,
                        vi: `Khách bỏ đi! Giá $${j.askingPrice} cao hơn mức thực khách cảm thấy xứng đáng.`,
                      }
                    : j.feedback,
            })),
          }));

    return {
      roomCode: this.roomCode,
      phase: this.phase,
      round: this.round,
      timerSeconds: this.timerSeconds,
      timerPaused: this.timerPaused,
      config: safeConfig,
      currentEventId: this.currentEventId,
      currentDiner,
      wholesalePrices: { ...this.wholesalePrices },
      teams: structuredClone(this.teams),
      listings: structuredClone(this.listings.filter((l) => l.round === this.round)),
      offers: structuredClone(this.offers.filter((o) => o.round === this.round)),
      trades: structuredClone(this.trades),
      roundHistory: safeHistory,
      surveys: structuredClone(this.surveys),
      hostHiddenData: isHost ? buildHostHiddenData(this.config, this.currentEventId) : null,
    };
  }

  dispatch(role: Role, event: string, payload?: unknown): { ok: boolean; error?: string } {
    const p = (payload ?? {}) as Record<string, unknown>;
    const actorTeamId = this.getTeamIdForRole(role);

    switch (event) {
      case 'host:add_team': {
        const name = String(p.name ?? '').trim();
        const tRole = p.role as TeamRole;
        if (!name) return { ok: false, error: 'Team name is required' };
        this.addTeamInternal(name, tRole, false);
        this.emit();
        return { ok: true };
      }
      case 'host:remove_team': {
        this.teams = this.teams.filter((t) => t.id !== String(p.teamId));
        this.emit();
        return { ok: true };
      }
      case 'host:spawn_bots': {
        const defaults: Array<{ name: string; role: TeamRole }> = [
          { name: 'Chú Tư Wholesale (Bot)', role: 'seller' },
          { name: 'Bếp Sài Gòn (Bot)', role: 'restaurant' },
        ];
        for (const d of defaults) {
          if (!this.teams.some((t) => t.name === d.name)) this.addTeamInternal(d.name, d.role, true);
        }
        this.emit();
        return { ok: true };
      }
      case 'host:update_config': {
        const next = p as Partial<GameConfig>;
        const lockedCosting = this.config.costingLocked
          ? this.config.costingMethod
          : next.costingMethod ?? this.config.costingMethod;
        this.config = {
          ...this.config,
          ...next,
          costingMethod: lockedCosting,
          costingLocked: this.config.costingLocked,
          timers: { ...this.config.timers, ...(next.timers ?? {}) },
          shockMultipliers: { ...this.config.shockMultipliers, ...(next.shockMultipliers ?? {}) },
          platingMultipliers: { ...this.config.platingMultipliers, ...(next.platingMultipliers ?? {}) },
          ingredients: next.ingredients ?? this.config.ingredients,
          events: next.events ?? this.config.events,
          diners: next.diners ?? this.config.diners,
        };
        if (this.phase === 'LOBBY') {
          for (const t of this.teams) {
            const c = t.role === 'seller' ? this.config.startingCashSeller : this.config.startingCashRestaurant;
            t.cash = c;
            t.startingCash = c;
          }
          this.wholesalePrices = calcWholesalePrices(this.config, null);
        }
        this.emit();
        return { ok: true };
      }
      case 'host:start_game':
        return this.startGame();
      case 'host:toggle_pause':
        this.timerPaused = !this.timerPaused;
        this.emit();
        return { ok: true };
      case 'host:add_time':
        this.timerSeconds = Math.max(0, this.timerSeconds + (Number(p.seconds) || 0));
        this.emit();
        return { ok: true };
      case 'host:skip_phase':
        this.advancePhase(p.expectedPhase as Phase | undefined);
        return { ok: true };
      case 'host:next_round':
        return this.nextRound();
      case 'host:end_game':
        this.phase = 'ENDED';
        this.timerSeconds = 0;
        this.timerPaused = true;
        this.emit();
        return { ok: true };
      case 'seller:buy_wholesale':
        return this.buyWholesale(actorTeamId!, p.ingredient as IngredientId, Number(p.qty));
      case 'seller:create_listing':
        return this.createListing(actorTeamId!, p as Parameters<LocalMarketEngine['createListing']>[1]);
      case 'seller:cancel_listing': {
        const l = this.listings.find((x) => x.id === String(p.listingId) && x.sellerTeamId === actorTeamId);
        if (!l) return { ok: false, error: 'Listing not found' };
        l.active = false;
        this.emit();
        return { ok: true };
      }
      case 'restaurant:buy_listing':
        return this.buyListing(actorTeamId!, String(p.listingId), Number(p.qty));
      case 'market:send_offer':
        return this.sendOffer(actorTeamId!, String(p.listingId), Number(p.qty), Number(p.proposedUnitPrice));
      case 'market:respond_offer':
        return this.respondOffer(
          actorTeamId!,
          String(p.offerId),
          p.action as 'accept' | 'reject' | 'counter',
          p.counterUnitPrice !== undefined ? Number(p.counterUnitPrice) : undefined
        );
      case 'restaurant:cook_dish':
        return this.cookDish(actorTeamId!, p.dishId as DishId);
      case 'restaurant:serve_dish':
        return this.serveDish(actorTeamId!, String(p.cookedId), p.plating as PlatingStyle, Number(p.askingPrice));
      case 'player:submit_survey': {
        this.surveys.push({
          id: makeId('srv'),
          submittedAt: Date.now(),
          ...(p as Omit<SurveyResponse, 'id' | 'submittedAt'>),
        });
        this.emit();
        return { ok: true };
      }
      default:
        return { ok: false, error: `Unknown action: ${event}` };
    }
  }

  exportFile(format: 'csv' | 'json'): void {
    const filename = `market-frenzy-${this.roomCode}.${format}`;
    let blob: Blob;
    if (format === 'json') {
      blob = new Blob([JSON.stringify(this.getSnapshot('host'), null, 2)], { type: 'application/json;charset=utf-8' });
    } else {
      const rows = [
        'section,round,team,role,item,promo_or_plating,asking_or_unit_price,effective_wtp_or_price,revenue,cogs,profit,outcome_or_note',
      ];
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      for (const t of this.trades) {
        rows.push(
          [
            'B2B_TRADE',
            t.round,
            `${t.sellerTeamName} -> ${t.restaurantTeamName}`,
            'b2b',
            t.ingredient,
            t.promoType,
            t.unitPrice,
            t.effectiveUnitPrice,
            t.totalPrice,
            '',
            '',
            `paid=${t.paidUnits};free=${t.freeUnits};haggle=${t.viaHaggle}`,
          ]
            .map(esc)
            .join(',')
        );
      }
      for (const r of this.roundHistory) {
        for (const j of r.judgements) {
          rows.push(
            [
              'DINER_JUDGE',
              r.round,
              j.teamName,
              'restaurant',
              j.dishId,
              j.plating,
              j.askingPrice,
              j.effectiveWtp,
              j.revenue,
              j.cogs,
              j.profit,
              `${j.outcome};overpriced=${j.overpriced};rank=${j.rank};fifo=${j.whatIfProfit.FIFO};wa=${j.whatIfProfit.WEIGHTED_AVERAGE};lifo=${j.whatIfProfit.LIFO}`,
            ]
              .map(esc)
              .join(',')
          );
        }
      }
      for (const s of this.surveys) {
        rows.push(
          [
            'SURVEY',
            this.round,
            `${s.playerName} (${s.teamName})`,
            s.role,
            'post_game',
            `wtp=${s.ratings.wtp};sd=${s.ratings.supplyDemand};framing=${s.ratings.framing};cogs=${s.ratings.cogs};exp=${s.ratings.experience}`,
            '',
            '',
            '',
            '',
            '',
            s.comment,
          ]
            .map(esc)
            .join(',')
        );
      }
      blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private startGame(): { ok: boolean; error?: string } {
    this.config.costingLocked = true;
    this.round = 1;
    this.listings = [];
    this.offers = [];
    this.trades = [];
    this.roundHistory = [];
    this.usedDiners = [];

    for (const team of this.teams) {
      const startCash = team.role === 'seller' ? this.config.startingCashSeller : this.config.startingCashRestaurant;
      team.cash = startCash;
      team.startingCash = startCash;
      team.cookedDishes = [];
      team.ledger = [];
      if (team.role === 'seller') {
        team.lots = generateOpeningStock(this.config, team.id);
        team.ledger.push({
          id: makeId('led'),
          round: 1,
          timestamp: Date.now(),
          type: 'opening',
          description: `Opening stock granted (value $${getTotalStockValue(team.lots)})`,
          cashDelta: 0,
        });
      } else {
        team.lots = [];
      }
    }

    this.rollRoundEvent();
    this.enterPhase('AWAITING_DINER');
    return { ok: true };
  }

  private nextRound(): { ok: boolean; error?: string } {
    this.round += 1;
    for (const l of this.listings) l.active = false;
    for (const o of this.offers) if (o.status === 'pending') o.status = 'rejected';
    this.rollRoundEvent();
    this.enterPhase('WHOLESALE');
    return { ok: true };
  }

  private rollRoundEvent(): void {
    const nextEvent = pickNextEvent(this.config, this.lastEventId);
    this.currentEventId = nextEvent;
    this.lastEventId = nextEvent;
    this.currentDinerId = null;
    this.wholesalePrices = calcWholesalePrices(this.config, nextEvent);
  }

  private revealRoundDiner(): void {
    if (this.currentDinerId) return;
    const nextDiner = pickNextDiner(this.usedDiners);
    this.currentDinerId = nextDiner;
    this.usedDiners.push(nextDiner);
  }

  private enterPhase(next: Phase): void {
    this.phase = next;
    this.timerPaused = false;
    this.timerSeconds = next in this.config.timers ? this.config.timers[next as keyof GameConfig['timers']] : 0;

    if (next === 'AWAITING_DINER') this.revealRoundDiner();
    if (next === 'JUDGING') this.evaluateRound();

    this.runLocalBots(next);
    this.emit();
  }

  advancePhase(expectedPhase?: Phase): void {
    if (expectedPhase && this.phase !== expectedPhase) return;
    if (this.phase === 'LOBBY') {
      this.startGame();
      return;
    }
    if (this.phase === 'ENDED') return;
    if (this.phase === 'DEBRIEF') {
      if (this.round >= this.config.totalRounds) {
        this.phase = 'ENDED';
        this.timerSeconds = 0;
        this.emit();
      } else {
        this.nextRound();
      }
      return;
    }
    const idx = PHASE_SEQUENCE.indexOf(this.phase);
    if (idx === -1 || idx >= PHASE_SEQUENCE.length - 1) return;
    this.enterPhase(PHASE_SEQUENCE[idx + 1]);
  }

  private buyWholesale(teamId: string, ingredient: IngredientId, qty: number): { ok: boolean; error?: string } {
    if (this.phase !== 'WHOLESALE') return { ok: false, error: 'Supplier is only open during Wholesale phase' };
    const team = this.teams.find((t) => t.id === teamId && t.role === 'seller');
    if (!team) return { ok: false, error: 'Seller team not found' };
    if (!Number.isFinite(qty) || Math.floor(qty) <= 0) return { ok: false, error: 'Invalid quantity' };
    const cleanQty = Math.floor(qty);
    const unitCost = this.wholesalePrices[ingredient];
    const total = roundMoney(unitCost * cleanQty);
    if (team.cash < total) return { ok: false, error: `Insufficient cash ($${team.cash} < $${total})` };

    team.cash = roundMoney(team.cash - total);
    team.lots.push({
      lotId: makeId('lot'),
      ingredient,
      qtyInitial: cleanQty,
      qtyRemaining: cleanQty,
      unitCost,
      roundPurchased: this.round,
      timestamp: Date.now(),
      source: 'wholesale',
    });
    team.ledger.push({
      id: makeId('led'),
      round: this.round,
      timestamp: Date.now(),
      type: 'wholesale_buy',
      description: `Bought ${cleanQty}× ${this.config.ingredients[ingredient].name.en} @ $${unitCost}`,
      cashDelta: -total,
    });
    this.emit();
    return { ok: true };
  }

  private createListing(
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
  ): { ok: boolean; listing?: MarketListing; error?: string } {
    if (this.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };
    const team = this.teams.find((t) => t.id === teamId && t.role === 'seller');
    if (!team) return { ok: false, error: 'Seller not found' };
    if (!Number.isFinite(payload.unitPrice) || !Number.isFinite(payload.qtyAvailable)) {
      return { ok: false, error: 'Invalid price or quantity' };
    }
    const stock = getStockSummary(team.lots);
    const alreadyListed = this.listings
      .filter((l) => l.active && l.round === this.round && l.sellerTeamId === team.id && l.ingredient === payload.ingredient)
      .reduce((s, l) => s + l.qtyAvailable, 0);
    const unreserved = { ...stock, [payload.ingredient]: Math.max(0, stock[payload.ingredient] - alreadyListed) };
    const check = validatePromoListing(payload, unreserved, this.config);
    if (!check.valid) return { ok: false, error: check.error };

    const listing: MarketListing = {
      id: makeId('lst'),
      round: this.round,
      sellerTeamId: team.id,
      sellerTeamName: team.name,
      ingredient: payload.ingredient,
      qtyAvailable: Math.floor(payload.qtyAvailable),
      unitPrice: roundMoney(payload.unitPrice),
      promoType: payload.promoType,
      promoBuy: payload.promoBuy,
      promoGet: payload.promoGet,
      freeGiftIngredient: payload.freeGiftIngredient,
      freeGiftQty: payload.freeGiftQty,
      active: true,
      createdAt: Date.now(),
    };
    this.listings.push(listing);

    // When a human Seller posts in Local Mode, an AI Restaurant Bot sends a live haggle offer immediately
    if (!team.isBot) {
      const botRest = this.teams.find((t) => t.isBot && t.role === 'restaurant');
      if (botRest && botRest.cash >= listing.unitPrice) {
        const offerPrice = Math.max(
          this.config.ingredients[listing.ingredient].floorPrice,
          roundHalf(listing.unitPrice * 0.9)
        );
        this.offers.push({
          id: makeId('off'),
          listingId: listing.id,
          round: this.round,
          sellerTeamId: team.id,
          restaurantTeamId: botRest.id,
          restaurantTeamName: botRest.name,
          ingredient: listing.ingredient,
          qty: Math.min(2, listing.qtyAvailable),
          proposedUnitPrice: offerPrice,
          promoType: listing.promoType,
          lastBy: 'restaurant',
          status: 'pending',
          updatedAt: Date.now(),
        });
      }
    }

    this.emit();
    return { ok: true, listing };
  }

  private buyListing(buyerId: string, listingId: string, reqQty: number): { ok: boolean; error?: string } {
    if (this.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };
    const listing = this.listings.find((l) => l.id === listingId && l.active);
    if (!listing) return { ok: false, error: 'Listing unavailable' };
    const seller = this.teams.find((t) => t.id === listing.sellerTeamId);
    const buyer = this.teams.find((t) => t.id === buyerId && t.role === 'restaurant');
    if (!seller || !buyer) return { ok: false, error: 'Invalid teams' };
    if (!Number.isFinite(reqQty) || reqQty <= 0) return { ok: false, error: 'Invalid quantity' };

    let paidUnits = Math.max(1, Math.floor(reqQty));
    let freeUnits = 0;
    let giftIng: IngredientId | undefined;
    let giftQty = 0;

    if ((listing.promoType === 'free' || listing.promoType === 'combo') && listing.promoBuy && listing.promoGet) {
      const packs = Math.max(1, Math.floor(paidUnits / listing.promoBuy));
      paidUnits = packs * listing.promoBuy;
      freeUnits = packs * listing.promoGet;
    } else if (listing.promoType === 'free_gift' && listing.promoBuy && listing.freeGiftIngredient && listing.freeGiftQty) {
      const packs = Math.max(1, Math.floor(paidUnits / listing.promoBuy));
      paidUnits = packs * listing.promoBuy;
      giftIng = listing.freeGiftIngredient;
      giftQty = packs * listing.freeGiftQty;
    }

    const res = this.executeTrade({
      seller,
      buyer,
      ingredient: listing.ingredient,
      paidUnits,
      freeUnits,
      unitPrice: listing.unitPrice,
      promoType: listing.promoType,
      freeGiftIngredient: giftIng,
      freeGiftQty: giftQty,
      viaHaggle: false,
      listing,
    });
    if (res.ok) this.emit();
    return res;
  }

  private sendOffer(buyerId: string, listingId: string, qty: number, proposedUnitPrice: number): { ok: boolean; error?: string } {
    if (this.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };
    const listing = this.listings.find((l) => l.id === listingId && l.active);
    if (!listing) return { ok: false, error: 'Listing unavailable' };
    const buyer = this.teams.find((t) => t.id === buyerId && t.role === 'restaurant');
    const seller = this.teams.find((t) => t.id === listing.sellerTeamId);
    if (!buyer || !seller) return { ok: false, error: 'Invalid team' };
    if (!Number.isFinite(qty) || !Number.isFinite(proposedUnitPrice) || qty <= 0 || proposedUnitPrice <= 0) {
      return { ok: false, error: 'Invalid offer' };
    }
    const floor = this.config.ingredients[listing.ingredient].floorPrice;
    if (proposedUnitPrice < floor) return { ok: false, error: `Offer cannot go below floor ($${floor})` };

    const offer: HaggleOffer = {
      id: makeId('off'),
      listingId: listing.id,
      round: this.round,
      sellerTeamId: seller.id,
      restaurantTeamId: buyer.id,
      restaurantTeamName: buyer.name,
      ingredient: listing.ingredient,
      qty: Math.max(1, Math.floor(qty)),
      proposedUnitPrice: roundMoney(proposedUnitPrice),
      promoType: listing.promoType,
      promoBuy: listing.promoBuy,
      promoGet: listing.promoGet,
      freeGiftIngredient: listing.freeGiftIngredient,
      freeGiftQty: listing.freeGiftQty,
      lastBy: 'restaurant',
      status: 'pending',
      updatedAt: Date.now(),
    };
    this.offers.push(offer);

    if (seller.isBot) {
      const wholesale = this.wholesalePrices[listing.ingredient] ?? this.config.ingredients[listing.ingredient].typicalPrice;
      if (proposedUnitPrice >= Math.max(floor, wholesale * 0.95)) {
        this.respondOffer(seller.id, offer.id, 'accept');
        return { ok: true };
      } else {
        offer.proposedUnitPrice = roundHalf(Math.max(floor, (listing.unitPrice + proposedUnitPrice) / 2));
        offer.lastBy = 'seller';
      }
    }
    this.emit();
    return { ok: true };
  }

  private respondOffer(
    actorId: string,
    offerId: string,
    action: 'accept' | 'reject' | 'counter',
    counterPrice?: number
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };
    const offer = this.offers.find((o) => o.id === offerId && o.status === 'pending');
    if (!offer) return { ok: false, error: 'Offer no longer pending' };
    const actor = this.teams.find((t) => t.id === actorId);
    if (!actor || (actor.id !== offer.sellerTeamId && actor.id !== offer.restaurantTeamId)) {
      return { ok: false, error: 'Unauthorized' };
    }
    if (action === 'reject') {
      offer.status = 'rejected';
      this.emit();
      return { ok: true };
    }
    if (action === 'counter') {
      const floor = this.config.ingredients[offer.ingredient].floorPrice;
      if (!Number.isFinite(counterPrice) || !counterPrice || counterPrice < floor) {
        return { ok: false, error: `Counter must be at least $${floor}` };
      }
      offer.proposedUnitPrice = roundMoney(counterPrice);
      offer.lastBy = actor.role;
      const other = this.teams.find((t) => t.id === (actor.role === 'seller' ? offer.restaurantTeamId : offer.sellerTeamId));
      if (other?.isBot) {
        const wholesale = this.wholesalePrices[offer.ingredient] ?? 2;
        if (other.role === 'restaurant' && counterPrice <= wholesale * 1.65) {
          return this.respondOffer(other.id, offer.id, 'accept');
        }
      }
      this.emit();
      return { ok: true };
    }
    if (offer.lastBy === actor.role) return { ok: false, error: 'Wait for the other side to respond' };

    const seller = this.teams.find((t) => t.id === offer.sellerTeamId)!;
    const buyer = this.teams.find((t) => t.id === offer.restaurantTeamId)!;
    const listing = this.listings.find((l) => l.id === offer.listingId);
    const giftPacks =
      offer.promoType === 'free_gift' && offer.promoBuy && offer.freeGiftIngredient && offer.freeGiftQty
        ? Math.floor(offer.qty / offer.promoBuy)
        : 0;

    const res = this.executeTrade({
      seller,
      buyer,
      ingredient: offer.ingredient,
      paidUnits: offer.qty,
      freeUnits: 0,
      unitPrice: offer.proposedUnitPrice,
      promoType: offer.promoType,
      freeGiftIngredient: giftPacks > 0 ? offer.freeGiftIngredient : undefined,
      freeGiftQty: giftPacks > 0 ? giftPacks * (offer.freeGiftQty ?? 1) : undefined,
      viaHaggle: true,
      listing,
    });
    if (!res.ok) return res;
    offer.status = 'accepted';
    this.emit();
    return { ok: true };
  }

  private cookDish(teamId: string, dishId: DishId): { ok: boolean; error?: string } {
    if (this.phase !== 'COOKING') return { ok: false, error: 'Kitchen only open during Cooking' };
    const team = this.teams.find((t) => t.id === teamId && t.role === 'restaurant');
    if (!team) return { ok: false, error: 'Restaurant not found' };
    const res = consumeRecipeWithWhatIf(team.lots, dishId, this.config.costingMethod);
    if (!res.ok) return { ok: false, error: 'Missing required ingredients for this recipe' };

    team.lots = res.updatedLots;
    const cooked: CookedDish = {
      cookedId: makeId('dish'),
      round: this.round,
      dishId,
      cogs: res.cogs,
      whatIfCogs: res.whatIfCogs,
      served: false,
    };
    team.cookedDishes.push(cooked);
    team.ledger.push({
      id: makeId('led'),
      round: this.round,
      timestamp: Date.now(),
      type: 'cook_cogs',
      description: `Cooked ${DISHES[dishId].name.en} (${this.config.costingMethod} COGS $${res.cogs})`,
      cashDelta: 0,
      cogs: res.cogs,
      dishId,
    });
    this.emit();
    return { ok: true };
  }

  private serveDish(teamId: string, cookedId: string, plating: PlatingStyle, askingPrice: number): { ok: boolean; error?: string } {
    if (this.phase !== 'SERVING') return { ok: false, error: 'Serving only open during Serving phase' };
    const team = this.teams.find((t) => t.id === teamId && t.role === 'restaurant');
    if (!team) return { ok: false, error: 'Restaurant not found' };
    const dish = team.cookedDishes.find((d) => d.cookedId === cookedId && d.round === this.round);
    if (!dish) return { ok: false, error: 'Cooked dish not found' };
    if (!Number.isFinite(askingPrice) || askingPrice <= 0) return { ok: false, error: 'Invalid asking price' };

    const maxDishes = Math.max(1, Math.floor(this.config.maxDishesPerRestaurant ?? 1));
    const others = team.cookedDishes.filter((d) => d.round === this.round && d.served && d.cookedId !== dish.cookedId);
    if (maxDishes === 1) {
      for (const d of others) d.served = false;
    } else if (others.length >= maxDishes) {
      return { ok: false, error: `Max ${maxDishes} dishes per round reached` };
    }
    dish.served = true;
    dish.plating = plating;
    dish.askingPrice = roundMoney(askingPrice);
    this.emit();
    return { ok: true };
  }

  private executeTrade(params: {
    seller: TeamState;
    buyer: TeamState;
    ingredient: IngredientId;
    paidUnits: number;
    freeUnits: number;
    unitPrice: number;
    promoType: PromoFrameType;
    freeGiftIngredient?: IngredientId;
    freeGiftQty?: number;
    viaHaggle: boolean;
    listing?: MarketListing;
  }): { ok: boolean; error?: string } {
    const { seller, buyer, ingredient, paidUnits, freeUnits, unitPrice, promoType, freeGiftIngredient, freeGiftQty, viaHaggle, listing } =
      params;
    const totalUnits = paidUnits + freeUnits;
    const totalPrice = roundMoney(paidUnits * unitPrice);
    const effectiveUnitPrice = freeUnits > 0 ? calcPromoEffectivePrice(unitPrice, paidUnits, freeUnits) : roundMoney(unitPrice);

    if (buyer.cash < totalPrice) return { ok: false, error: `Insufficient funds ($${buyer.cash} < $${totalPrice})` };
    if (listing && listing.qtyAvailable < totalUnits) return { ok: false, error: `Only ${listing.qtyAvailable} left` };

    const sellerStock = getStockSummary(seller.lots);
    if (sellerStock[ingredient] < totalUnits) return { ok: false, error: 'Seller out of stock' };
    if (freeGiftIngredient && freeGiftQty && sellerStock[freeGiftIngredient] < freeGiftQty) {
      return { ok: false, error: 'Seller out of free gift stock' };
    }

    const main = consumeIngredient(seller.lots, ingredient, totalUnits, this.config.costingMethod);
    if (!main.ok) return { ok: false, error: 'Stock deduction failed' };
    let nextLots = main.updatedLots;
    let sellerCogs = main.cogs;

    if (freeGiftIngredient && freeGiftQty) {
      const g = consumeIngredient(nextLots, freeGiftIngredient, freeGiftQty, this.config.costingMethod);
      if (!g.ok) return { ok: false, error: 'Gift deduction failed' };
      nextLots = g.updatedLots;
      sellerCogs = roundMoney(sellerCogs + g.cogs);
    }

    seller.lots = nextLots;
    seller.cash = roundMoney(seller.cash + totalPrice);
    buyer.cash = roundMoney(buyer.cash - totalPrice);

    const now = Date.now();
    buyer.lots.push({
      lotId: makeId('lot'),
      ingredient,
      qtyInitial: totalUnits,
      qtyRemaining: totalUnits,
      unitCost: effectiveUnitPrice,
      roundPurchased: this.round,
      timestamp: now,
      source: 'b2b',
    });
    if (freeGiftIngredient && freeGiftQty) {
      buyer.lots.push({
        lotId: makeId('lot'),
        ingredient: freeGiftIngredient,
        qtyInitial: freeGiftQty,
        qtyRemaining: freeGiftQty,
        unitCost: 0,
        roundPurchased: this.round,
        timestamp: now + 1,
        source: 'free_gift',
      });
    }
    if (listing) {
      listing.qtyAvailable -= totalUnits;
      if (listing.qtyAvailable <= 0) {
        listing.active = false;
      } else if (
        (listing.promoType === 'free' || listing.promoType === 'combo') &&
        listing.promoBuy &&
        listing.promoGet &&
        listing.qtyAvailable < listing.promoBuy + listing.promoGet
      ) {
        // Downgrade leftover units below 1 promo pack to plain single-unit sale so buyers never hit a dead promo button
        listing.promoType = 'none';
      }
    }

    const ingName = this.config.ingredients[ingredient].name.en;
    seller.ledger.push({
      id: makeId('led'),
      round: this.round,
      timestamp: now,
      type: 'b2b_sale',
      description: `Sold ${totalUnits}× ${ingName} to ${buyer.name} (${promoType})`,
      cashDelta: totalPrice,
      revenue: totalPrice,
      cogs: sellerCogs,
    });
    buyer.ledger.push({
      id: makeId('led'),
      round: this.round,
      timestamp: now,
      type: 'b2b_buy',
      description: `Bought ${totalUnits}× ${ingName} from ${seller.name} @ $${effectiveUnitPrice}/u`,
      cashDelta: -totalPrice,
    });
    this.trades.push({
      id: makeId('trd'),
      round: this.round,
      timestamp: now,
      sellerTeamId: seller.id,
      sellerTeamName: seller.name,
      restaurantTeamId: buyer.id,
      restaurantTeamName: buyer.name,
      ingredient,
      paidUnits,
      freeUnits,
      freeGiftIngredient,
      freeGiftQty,
      unitPrice,
      effectiveUnitPrice,
      totalPrice,
      promoType,
      viaHaggle,
    });
    return { ok: true };
  }

  private evaluateRound(): void {
    if (!this.currentDinerId || !this.currentEventId) return;
    if (this.roundHistory.some((r) => r.round === this.round)) return;

    const servedInputs: ServedDishInput[] = [];
    for (const team of this.teams) {
      if (team.role !== 'restaurant') continue;
      const roundCooked = team.cookedDishes.filter((d) => d.round === this.round);
      let servedList = roundCooked.filter((d) => d.served && d.plating && d.askingPrice);
      if (servedList.length === 0 && roundCooked.length > 0) {
        const auto = roundCooked[0];
        auto.served = true;
        auto.plating = 'harmonious';
        auto.askingPrice = calcReferencePrice(auto.dishId, this.config);
        servedList = [auto];
      }
      for (const s of servedList) {
        if (!s.plating || !s.askingPrice) continue;
        servedInputs.push({
          teamId: team.id,
          teamName: team.name,
          cookedId: s.cookedId,
          dishId: s.dishId,
          plating: s.plating,
          askingPrice: s.askingPrice,
          cogs: s.cogs,
          whatIfCogs: s.whatIfCogs,
        });
      }
    }

    const judgements = judgeServedDishes(servedInputs, this.currentDinerId, this.currentEventId, this.config);
    for (const j of judgements) {
      if (j.revenue > 0) {
        const team = this.teams.find((t) => t.id === j.teamId);
        if (team) {
          team.cash = roundMoney(team.cash + j.revenue);
          team.ledger.push({
            id: makeId('led'),
            round: this.round,
            timestamp: Date.now(),
            type: 'diner_sale',
            description: `Sold ${DISHES[j.dishId].name.en} (${j.plating}) to ${this.config.diners[this.currentDinerId].name.en}`,
            cashDelta: j.revenue,
            revenue: j.revenue,
            cogs: j.cogs,
            dishId: j.dishId,
          });
        }
      }
    }

    const roundListings = this.listings.filter((l) => l.round === this.round);
    const roundTrades = this.trades.filter((t) => t.round === this.round);
    const framingStats: RoundSummary['framingStats'] = {
      none: { listings: 0, trades: 0, units: 0 },
      free: { listings: 0, trades: 0, units: 0 },
      combo: { listings: 0, trades: 0, units: 0 },
      free_gift: { listings: 0, trades: 0, units: 0 },
    };
    for (const l of roundListings) framingStats[l.promoType].listings += 1;
    for (const t of roundTrades) {
      framingStats[t.promoType].trades += 1;
      framingStats[t.promoType].units += t.paidUnits + t.freeUnits;
    }

    const teamSnapshots = this.teams.map((t) => {
      const roundLedger = t.ledger.filter((e) => e.round === this.round);
      const roundRevenue = roundMoney(roundLedger.reduce((s, e) => s + (e.revenue ?? 0), 0));
      const roundCogs = roundMoney(roundLedger.reduce((s, e) => s + (e.cogs ?? 0), 0));
      const stockValue = getTotalStockValue(t.lots);
      return {
        teamId: t.id,
        name: t.name,
        role: t.role,
        cash: t.cash,
        stockValue,
        netWorth: roundMoney(t.cash + stockValue),
        roundRevenue,
        roundCogs,
        roundProfit: roundMoney(roundRevenue - roundCogs),
      };
    });

    this.roundHistory.push({
      round: this.round,
      eventId: this.currentEventId,
      dinerId: this.currentDinerId,
      wholesalePrices: { ...this.wholesalePrices },
      judgements,
      tradesCount: roundTrades.length,
      framingStats,
      teamSnapshots,
    });
  }

  private runLocalBots(phase: Phase): void {
    const sellerBots = this.teams.filter((t) => t.isBot && t.role === 'seller');
    const restBots = this.teams.filter((t) => t.isBot && t.role === 'restaurant');

    if (phase === 'WHOLESALE') {
      for (const bot of sellerBots) {
        for (const ing of INGREDIENT_ORDER) {
          const price = this.wholesalePrices[ing];
          if (bot.cash >= price * 2 + 6) this.buyWholesale(bot.id, ing, 2);
        }
      }
      return;
    }

    if (phase === 'B2B_MARKET') {
      const frames: PromoFrameType[] = ['free', 'combo', 'none', 'free_gift'];
      sellerBots.forEach((bot, bIdx) => {
        // Ensure AI Seller bots always carry ample stock of all 10 ingredients so human Restaurants can freely buy & cook ANY of the 7 dishes
        const stock = getStockSummary(bot.lots);
        for (const ing of INGREDIENT_ORDER) {
          if (stock[ing] < 6) {
            bot.lots.push({
              lotId: makeId('bot'),
              ingredient: ing,
              qtyInitial: 6 - stock[ing],
              qtyRemaining: 6 - stock[ing],
              unitCost: this.wholesalePrices[ing] ?? this.config.ingredients[ing].typicalPrice,
              roundPurchased: this.round,
              timestamp: Date.now(),
              source: 'wholesale',
            });
          }
        }
        const fullStock = getStockSummary(bot.lots);
        INGREDIENT_ORDER.forEach((ing, iIdx) => {
          const qty = fullStock[ing];
          if (qty <= 0) return;
          if (this.listings.some((l) => l.active && l.round === this.round && l.sellerTeamId === bot.id && l.ingredient === ing)) {
            return;
          }
          const base = this.wholesalePrices[ing] ?? this.config.ingredients[ing].typicalPrice;
          const listPrice = Math.max(this.config.ingredients[ing].floorPrice + 0.5, roundHalf(base * 1.3));
          const frame = frames[(bIdx + iIdx + this.round) % frames.length];
          if ((frame === 'free' || frame === 'combo') && qty >= 3) {
            const pr = PROMO_PRESETS[0];
            const r = this.createListing(bot.id, {
              ingredient: ing,
              qtyAvailable: qty,
              unitPrice: Math.max(listPrice, roundHalf(this.config.ingredients[ing].floorPrice * 1.6)),
              promoType: frame,
              promoBuy: pr.buy,
              promoGet: pr.get,
            });
            if (r.ok) return;
          }
          this.createListing(bot.id, { ingredient: ing, qtyAvailable: qty, unitPrice: listPrice, promoType: 'none' });
        });
      });

      const candidates = pickCandidateDishes(this.currentDinerId);
      restBots.forEach((bot, idx) => {
        const dish = candidates[idx % candidates.length];
        const recipe = DISHES[dish].recipe;
        for (const [ingId, need] of Object.entries(recipe) as Array<[IngredientId, number]>) {
          const stock = getStockSummary(bot.lots);
          if (stock[ingId] >= need) continue;
          const lst = this.listings.find((l) => l.active && l.round === this.round && l.ingredient === ingId && l.qtyAvailable > 0);
          if (lst) {
            const q = lst.promoType !== 'none' && lst.promoBuy ? lst.promoBuy : Math.min(need - stock[ingId], lst.qtyAvailable);
            this.buyListing(bot.id, lst.id, q);
          }
        }
      });
      return;
    }

    if (phase === 'COOKING') {
      const candidates = pickCandidateDishes(this.currentDinerId);
      for (const bot of restBots) {
        if (bot.cookedDishes.some((c) => c.round === this.round)) continue;
        for (const d of [...candidates, ...DISH_ORDER]) {
          if (this.cookDish(bot.id, d).ok) break;
        }
      }
      return;
    }

    if (phase === 'SERVING') {
      restBots.forEach((bot, idx) => {
        const dish = bot.cookedDishes.find((c) => c.round === this.round && !c.served);
        if (!dish) return;
        const ref = calcReferencePrice(dish.dishId, this.config);
        const plating: PlatingStyle = idx % 2 === 0 ? 'harmonious' : 'rustic';
        this.serveDish(bot.id, dish.cookedId, plating, Math.max(Math.ceil(dish.cogs + 2), ref));
      });
    }
  }

  private tick(): void {
    if (this.phase === 'LOBBY' || this.phase === 'DEBRIEF' || this.phase === 'ENDED' || this.timerPaused) return;
    if (this.timerSeconds > 0) {
      this.timerSeconds -= 1;
      this.emit();
    } else {
      this.advancePhase();
    }
  }
}
