import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createDefaultConfig, DISHES, INGREDIENT_ORDER } from '../shared/gameConfig';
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
} from '../shared/types';
import { botShouldAcceptHaggle, runBotActionsForPhase } from './bots';
import { buildHostHiddenData, judgeServedDishes, type ServedDishInput } from './engine/diner';
import { pickNextDiner, pickNextEvent } from './engine/events';
import {
  consumeIngredient,
  consumeRecipeWithWhatIf,
  generateOpeningStock,
  getStockSummary,
  getTotalStockValue,
} from './engine/lotBook';
import { calcReferencePrice, calcWholesalePrices, roundMoney } from './engine/pricing';
import { calcPromoEffectivePrice, validatePromoListing } from './engine/promo';

export interface RoomInstance {
  roomCode: string;
  hostToken: string;
  hostSocketId: string | null;
  phase: Phase;
  round: number;
  timerSeconds: number;
  timerPaused: boolean;
  config: GameConfig;
  currentEventId: EventId | null;
  lastEventId: EventId | null;
  currentDinerId: DinerId | null;
  usedDiners: DinerId[];
  wholesalePrices: Record<IngredientId, number>;
  teams: TeamState[];
  listings: MarketListing[];
  offers: HaggleOffer[];
  trades: TradeRecord[];
  roundHistory: RoundSummary[];
  surveys: SurveyResponse[];
  createdAt: number;
}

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

function generateRoomCode(existing: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (existing.has(code));
  return code;
}

export class RoomManager {
  private rooms = new Map<string, RoomInstance>();
  private onBroadcast: (roomCode: string) => void;
  private tickInterval: NodeJS.Timeout;

  constructor(onBroadcast: (roomCode: string) => void) {
    this.onBroadcast = onBroadcast;
    this.tickInterval = setInterval(() => this.tickAllRooms(), 1000);
  }

  destroy(): void {
    clearInterval(this.tickInterval);
  }

  createRoom(hostSocketId: string): RoomInstance {
    const code = generateRoomCode(new Set(this.rooms.keys()));
    const config = createDefaultConfig();
    const room: RoomInstance = {
      roomCode: code,
      hostToken: crypto.randomBytes(16).toString('hex'),
      hostSocketId,
      phase: 'LOBBY',
      round: 0,
      timerSeconds: 0,
      timerPaused: false,
      config,
      currentEventId: null,
      lastEventId: null,
      currentDinerId: null,
      usedDiners: [],
      wholesalePrices: calcWholesalePrices(config, null),
      teams: [],
      listings: [],
      offers: [],
      trades: [],
      roundHistory: [],
      surveys: [],
      createdAt: Date.now(),
    };
    this.rooms.set(code, room);
    return room;
  }

  verifyHostToken(roomCode: string, token: string | undefined): boolean {
    if (!token) return false;
    const room = this.getRoom(roomCode);
    if (!room) return false;
    return room.hostToken === token;
  }

  getRoom(roomCode: string): RoomInstance | undefined {
    return this.rooms.get(roomCode.trim().toUpperCase());
  }

  createTeam(roomCode: string, name: string, role: TeamRole, isBot = false): { ok: boolean; team?: TeamState; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    const cleanName = name.trim().slice(0, 32);
    if (!cleanName) return { ok: false, error: 'Team name is required' };
    if (room.teams.some((t) => t.name.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, error: 'Team name already exists' };
    }
    const startingCash =
      role === 'seller' ? room.config.startingCashSeller : room.config.startingCashRestaurant;
    const team: TeamState = {
      id: makeId(role === 'seller' ? 'sel' : 'res'),
      name: cleanName,
      role,
      isBot,
      members: [],
      cash: startingCash,
      startingCash,
      lots: [],
      cookedDishes: [],
      ledger: [],
    };
    // If joining mid-game as a Seller in Round 1+, grant equal opening stock
    if (room.round >= 1 && role === 'seller') {
      team.lots = generateOpeningStock(room.config, team.id);
    }
    room.teams.push(team);
    this.broadcast(room.roomCode);
    return { ok: true, team };
  }

  removeTeam(roomCode: string, teamId: string): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    room.teams = room.teams.filter((t) => t.id !== teamId);
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  joinTeam(
    roomCode: string,
    teamId: string,
    socketId: string,
    playerName: string
  ): { ok: boolean; team?: TeamState; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    const team = room.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'Team not found' };

    const cleanPlayer = playerName.trim().slice(0, 24) || 'Student';
    // Remove socket from any other team and prune stale disconnected entries for the same rejoining player
    for (const t of room.teams) {
      t.members = t.members.filter(
        (m) => m.socketId !== socketId && !(t.id === teamId && !m.connected && m.name === cleanPlayer)
      );
    }
    team.members.push({
      socketId,
      name: cleanPlayer,
      connected: true,
    });
    this.broadcast(room.roomCode);
    return { ok: true, team };
  }

  markDisconnected(socketId: string): void {
    for (const room of this.rooms.values()) {
      let changed = false;
      for (const team of room.teams) {
        for (const m of team.members) {
          if (m.socketId === socketId) {
            m.connected = false;
            changed = true;
          }
        }
      }
      if (changed) this.broadcast(room.roomCode);
    }
  }

  spawnBots(roomCode: string): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };

    const defaults: Array<{ name: string; role: TeamRole }> = [
      { name: 'Cô Ba Market Stall (Bot)', role: 'seller' },
      { name: 'Chú Tư Wholesale (Bot)', role: 'seller' },
      { name: 'Phở Xưa Kitchen (Bot)', role: 'restaurant' },
      { name: 'Bếp Sài Gòn (Bot)', role: 'restaurant' },
    ];

    for (const def of defaults) {
      if (!room.teams.some((t) => t.name === def.name)) {
        this.createTeam(roomCode, def.name, def.role, true);
      }
    }
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  updateConfig(roomCode: string, nextConfig: Partial<GameConfig>): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };

    const lockedCosting = room.config.costingLocked ? room.config.costingMethod : nextConfig.costingMethod ?? room.config.costingMethod;
    room.config = {
      ...room.config,
      ...nextConfig,
      costingMethod: lockedCosting,
      costingLocked: room.config.costingLocked,
      timers: { ...room.config.timers, ...(nextConfig.timers ?? {}) },
      shockMultipliers: { ...room.config.shockMultipliers, ...(nextConfig.shockMultipliers ?? {}) },
      platingMultipliers: { ...room.config.platingMultipliers, ...(nextConfig.platingMultipliers ?? {}) },
      ingredients: nextConfig.ingredients ?? room.config.ingredients,
      events: nextConfig.events ?? room.config.events,
      diners: nextConfig.diners ?? room.config.diners,
    };

    // Update team starting cash if still in Lobby
    if (room.phase === 'LOBBY') {
      for (const t of room.teams) {
        const cash = t.role === 'seller' ? room.config.startingCashSeller : room.config.startingCashRestaurant;
        t.cash = cash;
        t.startingCash = cash;
      }
      room.wholesalePrices = calcWholesalePrices(room.config, null);
    }

    this.broadcast(room.roomCode);
    return { ok: true };
  }

  startGame(roomCode: string): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.teams.filter((t) => t.role === 'seller').length === 0 || room.teams.filter((t) => t.role === 'restaurant').length === 0) {
      return { ok: false, error: 'Need at least 1 Seller team and 1 Restaurant team (or click Spawn Bot Teams).' };
    }

    room.config.costingLocked = true;
    room.round = 1;
    room.listings = [];
    room.offers = [];
    room.trades = [];
    room.roundHistory = [];
    room.usedDiners = [];

    // Round 1 Special Rule: skip WHOLESALE, give each Seller equal-value Opening Stock
    for (const team of room.teams) {
      const startCash =
        team.role === 'seller' ? room.config.startingCashSeller : room.config.startingCashRestaurant;
      team.cash = startCash;
      team.startingCash = startCash;
      team.cookedDishes = [];
      team.ledger = [];
      if (team.role === 'seller') {
        team.lots = generateOpeningStock(room.config, team.id);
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

    this.rollRoundEvent(room);
    // Round 1 skips WHOLESALE and reveals Diner in AWAITING_DINER
    this.enterPhase(room, 'AWAITING_DINER');
    return { ok: true };
  }

  nextRound(roomCode: string): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };

    room.round += 1;
    // Deactivate previous round listings & pending offers
    for (const l of room.listings) l.active = false;
    for (const o of room.offers) {
      if (o.status === 'pending') o.status = 'rejected';
    }

    // Round 2+: reveal Event immediately so Supply Shock hits WHOLESALE chalkboard; Diner waits until AWAITING_DINER
    this.rollRoundEvent(room);
    this.enterPhase(room, 'WHOLESALE');
    return { ok: true };
  }

  endGame(roomCode: string): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    room.phase = 'ENDED';
    room.timerSeconds = 0;
    room.timerPaused = true;
    this.persistRoomLog(room);
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  togglePause(roomCode: string): { ok: boolean } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false };
    room.timerPaused = !room.timerPaused;
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  addTime(roomCode: string, deltaSeconds: number): { ok: boolean } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false };
    room.timerSeconds = Math.max(0, room.timerSeconds + deltaSeconds);
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  skipPhase(roomCode: string, expectedPhase?: Phase): { ok: boolean } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false };
    if (expectedPhase && room.phase !== expectedPhase) return { ok: true };
    this.advancePhase(room);
    return { ok: true };
  }

  buyWholesale(roomCode: string, teamId: string, ingredient: IngredientId, qty: number): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'WHOLESALE') return { ok: false, error: 'Supplier is only open during Wholesale phase' };
    const team = room.teams.find((t) => t.id === teamId && t.role === 'seller');
    if (!team) return { ok: false, error: 'Seller team not found' };
    if (!Number.isFinite(qty)) return { ok: false, error: 'Invalid quantity' };
    const cleanQty = Math.floor(qty);
    if (cleanQty <= 0) return { ok: false, error: 'Quantity must be positive' };

    const unitCost = room.wholesalePrices[ingredient];
    const totalCost = roundMoney(unitCost * cleanQty);
    if (team.cash < totalCost) {
      return { ok: false, error: `Insufficient cash ($${team.cash} < $${totalCost})` };
    }

    team.cash = roundMoney(team.cash - totalCost);
    const lot: StockLot = {
      lotId: makeId('lot'),
      ingredient,
      qtyInitial: cleanQty,
      qtyRemaining: cleanQty,
      unitCost,
      roundPurchased: room.round,
      timestamp: Date.now(),
      source: 'wholesale',
    };
    team.lots.push(lot);
    team.ledger.push({
      id: makeId('led'),
      round: room.round,
      timestamp: Date.now(),
      type: 'wholesale_buy',
      description: `Bought ${cleanQty}× ${room.config.ingredients[ingredient].name.en} @ $${unitCost}`,
      cashDelta: -totalCost,
    });

    this.broadcast(room.roomCode);
    return { ok: true };
  }

  createListing(
    roomCode: string,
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
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is currently closed' };
    const team = room.teams.find((t) => t.id === teamId && t.role === 'seller');
    if (!team) return { ok: false, error: 'Seller team not found' };

    if (!Number.isFinite(payload.unitPrice) || !Number.isFinite(payload.qtyAvailable)) {
      return { ok: false, error: 'Invalid price or quantity' };
    }
    const stock = getStockSummary(team.lots);
    const alreadyListed = room.listings
      .filter((l) => l.active && l.round === room.round && l.sellerTeamId === team.id && l.ingredient === payload.ingredient)
      .reduce((sum, l) => sum + l.qtyAvailable, 0);
    const unreservedStock = { ...stock, [payload.ingredient]: Math.max(0, (stock[payload.ingredient] ?? 0) - alreadyListed) };
    const check = validatePromoListing(payload, unreservedStock, room.config);
    if (!check.valid) return { ok: false, error: check.error };

    const listing: MarketListing = {
      id: makeId('lst'),
      round: room.round,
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
    room.listings.push(listing);
    this.broadcast(room.roomCode);
    return { ok: true, listing };
  }

  cancelListing(roomCode: string, teamId: string, listingId: string): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    const listing = room.listings.find((l) => l.id === listingId && l.sellerTeamId === teamId);
    if (!listing) return { ok: false, error: 'Listing not found' };
    listing.active = false;
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  buyListing(roomCode: string, restaurantTeamId: string, listingId: string, requestedPaidQty: number): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };

    const listing = room.listings.find((l) => l.id === listingId && l.active);
    if (!listing) return { ok: false, error: 'Listing is no longer available' };

    const seller = room.teams.find((t) => t.id === listing.sellerTeamId);
    const buyer = room.teams.find((t) => t.id === restaurantTeamId && t.role === 'restaurant');
    if (!seller || !buyer) return { ok: false, error: 'Invalid trade participants' };

    if (!Number.isFinite(requestedPaidQty) || requestedPaidQty <= 0) {
      return { ok: false, error: 'Quantity must be positive' };
    }
    let paidUnits = Math.max(1, Math.floor(requestedPaidQty));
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

    const res = this.executeTrade(room, {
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

    if (res.ok) this.broadcast(room.roomCode);
    return res;
  }

  sendOffer(
    roomCode: string,
    restaurantTeamId: string,
    listingId: string,
    qty: number,
    proposedUnitPrice: number
  ): { ok: boolean; offer?: HaggleOffer; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };

    const listing = room.listings.find((l) => l.id === listingId && l.active);
    if (!listing) return { ok: false, error: 'Listing not available' };
    const buyer = room.teams.find((t) => t.id === restaurantTeamId && t.role === 'restaurant');
    const seller = room.teams.find((t) => t.id === listing.sellerTeamId);
    if (!buyer || !seller) return { ok: false, error: 'Invalid team' };

    if (!Number.isFinite(qty) || !Number.isFinite(proposedUnitPrice) || qty <= 0 || proposedUnitPrice <= 0) {
      return { ok: false, error: 'Invalid quantity or price' };
    }
    const cleanQty = Math.max(1, Math.floor(qty));
    const cleanPrice = roundMoney(proposedUnitPrice);
    const floor = room.config.ingredients[listing.ingredient].floorPrice;
    if (cleanPrice < floor) {
      return { ok: false, error: `Offer cannot go below floor price ($${floor})` };
    }

    const offer: HaggleOffer = {
      id: makeId('off'),
      listingId: listing.id,
      round: room.round,
      sellerTeamId: seller.id,
      restaurantTeamId: buyer.id,
      restaurantTeamName: buyer.name,
      ingredient: listing.ingredient,
      qty: cleanQty,
      proposedUnitPrice: cleanPrice,
      promoType: listing.promoType,
      promoBuy: listing.promoBuy,
      promoGet: listing.promoGet,
      freeGiftIngredient: listing.freeGiftIngredient,
      freeGiftQty: listing.freeGiftQty,
      lastBy: 'restaurant',
      status: 'pending',
      updatedAt: Date.now(),
    };
    room.offers.push(offer);

    // If Seller is a bot, let it auto-respond smoothly
    if (seller.isBot) {
      if (botShouldAcceptHaggle(seller, cleanPrice, listing.ingredient, room)) {
        this.respondOffer(roomCode, seller.id, offer.id, 'accept');
        return { ok: true, offer };
      } else {
        const counter = roundMoney(Math.max(floor, (listing.unitPrice + cleanPrice) / 2));
        offer.proposedUnitPrice = counter;
        offer.lastBy = 'seller';
        offer.updatedAt = Date.now();
      }
    }

    this.broadcast(room.roomCode);
    return { ok: true, offer };
  }

  respondOffer(
    roomCode: string,
    actorTeamId: string,
    offerId: string,
    action: 'accept' | 'reject' | 'counter',
    counterUnitPrice?: number
  ): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'B2B_MARKET') return { ok: false, error: 'B2B Market is closed' };

    const offer = room.offers.find((o) => o.id === offerId && o.status === 'pending');
    if (!offer) return { ok: false, error: 'Offer is no longer pending' };

    const actor = room.teams.find((t) => t.id === actorTeamId);
    if (!actor || (actor.id !== offer.sellerTeamId && actor.id !== offer.restaurantTeamId)) {
      return { ok: false, error: 'Unauthorized team' };
    }

    if (action === 'reject') {
      offer.status = 'rejected';
      offer.updatedAt = Date.now();
      this.broadcast(room.roomCode);
      return { ok: true };
    }

    if (action === 'counter') {
      if (!Number.isFinite(counterUnitPrice) || !counterUnitPrice || counterUnitPrice <= 0) {
        return { ok: false, error: 'Provide a valid counter price' };
      }
      const floor = room.config.ingredients[offer.ingredient].floorPrice;
      if (counterUnitPrice < floor) {
        return { ok: false, error: `Counter price cannot go below floor ($${floor})` };
      }
      offer.proposedUnitPrice = roundMoney(counterUnitPrice);
      offer.lastBy = actor.role;
      offer.updatedAt = Date.now();
      this.broadcast(room.roomCode);
      return { ok: true };
    }

    if (offer.lastBy === actor.role) {
      return { ok: false, error: 'Wait for the other team to respond to your offer' };
    }

    // Accept offer: settle atomically
    const seller = room.teams.find((t) => t.id === offer.sellerTeamId);
    const buyer = room.teams.find((t) => t.id === offer.restaurantTeamId);
    const listing = room.listings.find((l) => l.id === offer.listingId);
    if (!seller || !buyer) return { ok: false, error: 'Teams not found' };

    const giftPacks =
      offer.promoType === 'free_gift' && offer.promoBuy && offer.freeGiftIngredient && offer.freeGiftQty
        ? Math.floor(offer.qty / offer.promoBuy)
        : 0;

    const tradeRes = this.executeTrade(room, {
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
    if (!tradeRes.ok) return tradeRes;

    offer.status = 'accepted';
    offer.updatedAt = Date.now();
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  cookDish(roomCode: string, teamId: string, dishId: DishId): { ok: boolean; cooked?: CookedDish; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'COOKING') return { ok: false, error: 'Kitchen is only open during Cooking phase' };
    const team = room.teams.find((t) => t.id === teamId && t.role === 'restaurant');
    if (!team) return { ok: false, error: 'Restaurant team not found' };

    const res = consumeRecipeWithWhatIf(team.lots, dishId, room.config.costingMethod);
    if (!res.ok) {
      return { ok: false, error: 'Missing required ingredients for this recipe' };
    }

    team.lots = res.updatedLots;
    const cooked: CookedDish = {
      cookedId: makeId('dish'),
      round: room.round,
      dishId,
      cogs: res.cogs,
      whatIfCogs: res.whatIfCogs,
      served: false,
    };
    team.cookedDishes.push(cooked);
    team.ledger.push({
      id: makeId('led'),
      round: room.round,
      timestamp: Date.now(),
      type: 'cook_cogs',
      description: `Cooked ${DISHES[dishId].name.en} (${room.config.costingMethod} COGS $${res.cogs})`,
      cashDelta: 0,
      cogs: res.cogs,
      dishId,
    });

    this.broadcast(room.roomCode);
    return { ok: true, cooked };
  }

  serveDish(
    roomCode: string,
    teamId: string,
    cookedId: string,
    plating: PlatingStyle,
    askingPrice: number
  ): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'SERVING') return { ok: false, error: 'Serving counter is only open during Serving phase' };
    const team = room.teams.find((t) => t.id === teamId && t.role === 'restaurant');
    if (!team) return { ok: false, error: 'Restaurant team not found' };

    const dish = team.cookedDishes.find((d) => d.cookedId === cookedId && d.round === room.round);
    if (!dish) return { ok: false, error: 'Cooked dish not found for this round' };
    if (!Number.isFinite(askingPrice) || askingPrice <= 0) return { ok: false, error: 'Asking price must be positive' };

    // Respect Host maxDishesPerRestaurant setting (default 1 plate/round)
    const maxDishes = Math.max(1, Math.floor(room.config.maxDishesPerRestaurant ?? 1));
    const currentlyServed = team.cookedDishes.filter((d) => d.round === room.round && d.served && d.cookedId !== dish.cookedId);
    if (maxDishes === 1) {
      for (const d of currentlyServed) d.served = false;
    } else if (currentlyServed.length >= maxDishes) {
      return { ok: false, error: `Maximum ${maxDishes} served dishes per round reached` };
    }
    dish.served = true;
    dish.plating = plating;
    dish.askingPrice = roundMoney(askingPrice);

    this.broadcast(room.roomCode);
    return { ok: true };
  }

  submitSurvey(
    roomCode: string,
    payload: Omit<SurveyResponse, 'id' | 'submittedAt'>
  ): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    room.surveys.push({
      id: makeId('srv'),
      submittedAt: Date.now(),
      ...payload,
    });
    this.persistRoomLog(room);
    this.broadcast(room.roomCode);
    return { ok: true };
  }

  getSnapshot(roomCode: string, role: Role): RoomSnapshot | null {
    const room = this.getRoom(roomCode);
    if (!room) return null;

    const currentDiner: PublicDinerView | null = room.currentDinerId
      ? {
          id: room.currentDinerId,
          name: room.config.diners[room.currentDinerId].name,
          shortRole: room.config.diners[room.currentDinerId].shortRole,
          clues: room.config.diners[room.currentDinerId].clues,
        }
      : null;

    const isHost = role === 'host';
    const unlockCompletedDebrief = room.phase === 'DEBRIEF' || room.phase === 'ENDED';
    // Strip hidden diner affinities/spend/plating multipliers from config for students at all times.
    // Unlock completed-round debrief breakdown ONLY during DEBRIEF / ENDED phases.
    const safeConfig: GameConfig = isHost
      ? room.config
      : {
          ...room.config,
          platingMultipliers: {} as GameConfig['platingMultipliers'],
          diners: {} as GameConfig['diners'],
        };

    const safeHistory: RoundSummary[] =
      isHost || unlockCompletedDebrief
        ? room.roundHistory
        : room.roundHistory.map((r) => ({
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
      roomCode: room.roomCode,
      phase: room.phase,
      round: room.round,
      timerSeconds: room.timerSeconds,
      timerPaused: room.timerPaused,
      config: safeConfig,
      currentEventId: room.currentEventId,
      currentDiner,
      wholesalePrices: room.wholesalePrices,
      teams: room.teams,
      listings: room.listings.filter((l) => l.round === room.round),
      offers: room.offers.filter((o) => o.round === room.round),
      trades: room.trades,
      roundHistory: safeHistory,
      surveys: room.surveys,
      hostHiddenData: isHost ? buildHostHiddenData(room.config, room.currentEventId) : null,
    };
  }

  exportCsv(roomCode: string): string | null {
    const room = this.getRoom(roomCode);
    if (!room) return null;

    const rows: string[] = [
      'section,round,team,role,item,promo_or_plating,asking_or_unit_price,effective_wtp_or_price,revenue,cogs,profit,outcome_or_note',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    for (const t of room.trades) {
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

    for (const r of room.roundHistory) {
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
            `${j.outcome};rank=${j.rank};fifo=${j.whatIfProfit.FIFO};wa=${j.whatIfProfit.WEIGHTED_AVERAGE};lifo=${j.whatIfProfit.LIFO}`,
          ]
            .map(esc)
            .join(',')
        );
      }
    }

    for (const s of room.surveys) {
      rows.push(
        [
          'SURVEY',
          room.round,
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

    return rows.join('\n');
  }

  // ---- Internal helpers ----

  private executeTrade(
    room: RoomInstance,
    params: {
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
    }
  ): { ok: boolean; error?: string } {
    const { seller, buyer, ingredient, paidUnits, freeUnits, unitPrice, promoType, freeGiftIngredient, freeGiftQty, viaHaggle, listing } =
      params;

    const totalUnits = paidUnits + freeUnits;
    const totalPrice = roundMoney(paidUnits * unitPrice);
    const effectiveUnitPrice =
      freeUnits > 0 ? calcPromoEffectivePrice(unitPrice, paidUnits, freeUnits) : roundMoney(unitPrice);

    if (buyer.cash < totalPrice) {
      return { ok: false, error: `Insufficient funds ($${buyer.cash} < $${totalPrice})` };
    }
    if (listing && listing.qtyAvailable < totalUnits) {
      return { ok: false, error: `Listing only has ${listing.qtyAvailable} left` };
    }

    const sellerStock = getStockSummary(seller.lots);
    if ((sellerStock[ingredient] ?? 0) < totalUnits) {
      return { ok: false, error: `Seller does not have ${totalUnits} units in stock` };
    }
    if (freeGiftIngredient && freeGiftQty && (sellerStock[freeGiftIngredient] ?? 0) < freeGiftQty) {
      return { ok: false, error: `Seller is out of free gift stock (${freeGiftIngredient})` };
    }

    // Consume seller stock atomically
    const mainConsumed = consumeIngredient(seller.lots, ingredient, totalUnits, room.config.costingMethod);
    if (!mainConsumed.ok) return { ok: false, error: 'Seller stock deduction failed' };

    let nextSellerLots = mainConsumed.updatedLots;
    let sellerCogs = mainConsumed.cogs;

    if (freeGiftIngredient && freeGiftQty && freeGiftQty > 0) {
      const giftConsumed = consumeIngredient(nextSellerLots, freeGiftIngredient, freeGiftQty, room.config.costingMethod);
      if (!giftConsumed.ok) return { ok: false, error: 'Gift stock deduction failed' };
      nextSellerLots = giftConsumed.updatedLots;
      sellerCogs = roundMoney(sellerCogs + giftConsumed.cogs);
    }

    // Commit atomic transfer
    seller.lots = nextSellerLots;
    seller.cash = roundMoney(seller.cash + totalPrice);
    buyer.cash = roundMoney(buyer.cash - totalPrice);

    const now = Date.now();
    buyer.lots.push({
      lotId: makeId('lot'),
      ingredient,
      qtyInitial: totalUnits,
      qtyRemaining: totalUnits,
      unitCost: effectiveUnitPrice,
      roundPurchased: room.round,
      timestamp: now,
      source: 'b2b',
    });

    if (freeGiftIngredient && freeGiftQty && freeGiftQty > 0) {
      buyer.lots.push({
        lotId: makeId('lot'),
        ingredient: freeGiftIngredient,
        qtyInitial: freeGiftQty,
        qtyRemaining: freeGiftQty,
        unitCost: 0,
        roundPurchased: room.round,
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
        listing.promoType = 'none';
      }
    }

    const ingName = room.config.ingredients[ingredient].name.en;
    seller.ledger.push({
      id: makeId('led'),
      round: room.round,
      timestamp: now,
      type: 'b2b_sale',
      description: `Sold ${totalUnits}× ${ingName} to ${buyer.name} (${promoType})`,
      cashDelta: totalPrice,
      revenue: totalPrice,
      cogs: sellerCogs,
    });
    buyer.ledger.push({
      id: makeId('led'),
      round: room.round,
      timestamp: now,
      type: 'b2b_buy',
      description: `Bought ${totalUnits}× ${ingName} from ${seller.name} @ $${effectiveUnitPrice}/u`,
      cashDelta: -totalPrice,
    });

    room.trades.push({
      id: makeId('trd'),
      round: room.round,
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

  private rollRoundEvent(room: RoomInstance): void {
    const nextEvent = pickNextEvent(room.config, room.lastEventId);
    room.currentEventId = nextEvent;
    room.lastEventId = nextEvent;
    room.currentDinerId = null;
    room.wholesalePrices = calcWholesalePrices(room.config, nextEvent);
  }

  private revealRoundDiner(room: RoomInstance): void {
    if (room.currentDinerId) return;
    const nextDiner = pickNextDiner(room.usedDiners);
    room.currentDinerId = nextDiner;
    room.usedDiners.push(nextDiner);
  }

  private enterPhase(room: RoomInstance, next: Phase): void {
    room.phase = next;
    room.timerPaused = false;
    if (next in room.config.timers) {
      room.timerSeconds = room.config.timers[next as keyof GameConfig['timers']];
    } else {
      room.timerSeconds = 0;
    }

    if (next === 'AWAITING_DINER') {
      this.revealRoundDiner(room);
    }

    if (next === 'JUDGING') {
      this.evaluateRound(room);
    }

    // Trigger bot actions for playable phases
    if (next === 'WHOLESALE' || next === 'B2B_MARKET' || next === 'COOKING' || next === 'SERVING') {
      runBotActionsForPhase(room, {
        buyWholesale: (tid, ing, q) => this.buyWholesale(room.roomCode, tid, ing, q),
        createListing: (tid, p) => this.createListing(room.roomCode, tid, p),
        buyListing: (tid, lid, q) => this.buyListing(room.roomCode, tid, lid, q),
        cookDish: (tid, did) => this.cookDish(room.roomCode, tid, did),
        serveDish: (tid, cid, pl, pr) => this.serveDish(room.roomCode, tid, cid, pl, pr),
      });
    }

    this.broadcast(room.roomCode);
  }

  private advancePhase(room: RoomInstance): void {
    if (room.phase === 'LOBBY' || room.phase === 'ENDED') return;
    if (room.phase === 'DEBRIEF') {
      if (room.round >= room.config.totalRounds) {
        this.endGame(room.roomCode);
      } else {
        this.nextRound(room.roomCode);
      }
      return;
    }
    const idx = PHASE_SEQUENCE.indexOf(room.phase);
    if (idx === -1 || idx >= PHASE_SEQUENCE.length - 1) return;
    this.enterPhase(room, PHASE_SEQUENCE[idx + 1]);
  }

  private evaluateRound(room: RoomInstance): void {
    if (!room.currentDinerId || !room.currentEventId) return;
    if (room.roundHistory.some((r) => r.round === room.round)) return;

    const servedInputs: ServedDishInput[] = [];
    for (const team of room.teams) {
      if (team.role !== 'restaurant') continue;
      const roundCooked = team.cookedDishes.filter((d) => d.round === room.round);
      let servedList = roundCooked.filter((d) => d.served && d.plating && d.askingPrice);

      // Serving Fallback: if a Restaurant cooked but forgot to click Serve before time ran out,
      // auto-submit the first cooked dish with Harmonious plating + Reference Price.
      if (servedList.length === 0 && roundCooked.length > 0) {
        const auto = roundCooked[0];
        auto.served = true;
        auto.plating = 'harmonious';
        auto.askingPrice = calcReferencePrice(auto.dishId, room.config);
        servedList = [auto];
      }

      for (const served of servedList) {
        if (!served.plating || !served.askingPrice) continue;
        servedInputs.push({
          teamId: team.id,
          teamName: team.name,
          cookedId: served.cookedId,
          dishId: served.dishId,
          plating: served.plating,
          askingPrice: served.askingPrice,
          cogs: served.cogs,
          whatIfCogs: served.whatIfCogs,
        });
      }
    }

    const judgements = judgeServedDishes(servedInputs, room.currentDinerId, room.currentEventId, room.config);

    for (const j of judgements) {
      if (j.revenue > 0) {
        const team = room.teams.find((t) => t.id === j.teamId);
        if (team) {
          team.cash = roundMoney(team.cash + j.revenue);
          team.ledger.push({
            id: makeId('led'),
            round: room.round,
            timestamp: Date.now(),
            type: 'diner_sale',
            description: `Sold ${DISHES[j.dishId].name.en} (${j.plating}) to ${room.config.diners[room.currentDinerId].name.en}`,
            cashDelta: j.revenue,
            revenue: j.revenue,
            cogs: j.cogs,
            dishId: j.dishId,
          });
        }
      }
    }

    const roundListings = room.listings.filter((l) => l.round === room.round);
    const roundTrades = room.trades.filter((t) => t.round === room.round);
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

    const teamSnapshots = room.teams.map((t) => {
      const roundLedger = t.ledger.filter((e) => e.round === room.round);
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

    room.roundHistory.push({
      round: room.round,
      eventId: room.currentEventId,
      dinerId: room.currentDinerId,
      wholesalePrices: { ...room.wholesalePrices },
      judgements,
      tradesCount: roundTrades.length,
      framingStats,
      teamSnapshots,
    });

    this.persistRoomLog(room);
  }

  /** Exposed for deterministic timer verification in automated tests. */
  tickOnce(): void {
    this.tickAllRooms();
  }

  private tickAllRooms(): void {
    for (const room of this.rooms.values()) {
      if (room.phase === 'LOBBY' || room.phase === 'DEBRIEF' || room.phase === 'ENDED' || room.timerPaused) {
        continue;
      }
      if (room.timerSeconds > 0) {
        room.timerSeconds -= 1;
        this.broadcast(room.roomCode);
      } else {
        this.advancePhase(room);
      }
    }
  }

  private broadcast(roomCode: string): void {
    this.onBroadcast(roomCode);
  }

  private persistRoomLog(room: RoomInstance): void {
    try {
      const dir = path.resolve(process.cwd(), 'data');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, `room-${room.roomCode}.json`),
        JSON.stringify(
          {
            roomCode: room.roomCode,
            round: room.round,
            phase: room.phase,
            costingMethod: room.config.costingMethod,
            trades: room.trades,
            roundHistory: room.roundHistory,
            surveys: room.surveys,
          },
          null,
          2
        )
      );
    } catch {
      // Non-fatal: in-memory state remains authoritative
    }
  }
}
