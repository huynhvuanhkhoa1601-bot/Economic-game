import { describe, expect, it } from 'vitest';
import { LocalMarketEngine } from '../../client/src/localEngine';
import { getStockSummary } from './lotBook';

describe('LocalMarketEngine — 3-Role Unified Instant Play & Security', () => {
  it('supports instant Host tuning, Seller listing/haggling, Restaurant buy/cook/serve, and strict hidden data isolation', () => {
    // 1. Entering as HOST starts in LOBBY so Host can tune config & start Round 1
    const hostEng = new LocalMarketEngine('host', false);
    expect(hostEng.phase).toBe('LOBBY');
    expect(hostEng.getSnapshot('host').hostHiddenData).not.toBeNull();
    expect(hostEng.getSnapshot('seller').hostHiddenData).toBeNull();
    expect(hostEng.getSnapshot('restaurant').hostHiddenData).toBeNull();

    // Host tunes markup & costing before starting
    expect(hostEng.dispatch('host', 'host:update_config', { menuMarkup: 1.7, costingMethod: 'WEIGHTED_AVERAGE' }).ok).toBe(true);
    expect(hostEng.config.menuMarkup).toBe(1.7);
    expect(hostEng.config.costingMethod).toBe('WEIGHTED_AVERAGE');
    hostEng.destroy();

    // 2. Entering as SELLER immediately enters playable B2B_MARKET with Opening Stock & live bot offer on listing
    const sellerEng = new LocalMarketEngine('seller', false);
    expect(sellerEng.phase).toBe('B2B_MARKET');
    const sellerSnap = sellerEng.getSnapshot('seller');
    expect(sellerSnap.hostHiddenData).toBeNull();
    expect(Object.keys(sellerSnap.config.diners)).toHaveLength(0);
    expect(Object.keys(sellerSnap.config.platingMultipliers)).toHaveLength(0);

    const mySeller = sellerEng.teams.find((t) => t.id === sellerEng.humanSellerId)!;
    const stock = getStockSummary(mySeller.lots);
    expect(stock.fresh_herbs).toBeGreaterThanOrEqual(2);

    const posted = sellerEng.dispatch('seller', 'seller:create_listing', {
      ingredient: 'fresh_herbs',
      qtyAvailable: 2,
      unitPrice: 1.5,
      promoType: 'none',
    });
    expect(posted.ok).toBe(true);
    // AI Restaurant Bot reacts with a haggle offer that the human Seller can Accept immediately!
    const offer = sellerEng.offers.find((o) => o.sellerTeamId === mySeller.id && o.status === 'pending');
    expect(offer).toBeDefined();
    expect(sellerEng.dispatch('seller', 'market:respond_offer', { offerId: offer!.id, action: 'accept' }).ok).toBe(true);
    sellerEng.destroy();

    // 3. Entering as RESTAURANT immediately has stocked Seller stalls -> Buy -> Cook -> Serve -> Judge -> Debrief -> Round 2 WHOLESALE
    const restEng = new LocalMarketEngine('restaurant', false);
    expect(restEng.phase).toBe('B2B_MARKET');
    expect(restEng.listings.length).toBeGreaterThanOrEqual(10);

    // Buy exact ingredients for Tofu & Tomato Soup (1 tofu, 2 tomato, 1 fresh_herbs, 1 garlic)
    const buyIngredient = (ing: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const lst = restEng.listings.find((l) => l.active && l.ingredient === ing && l.qtyAvailable > 0)!;
        expect(lst).toBeDefined();
        const qty = lst.promoType !== 'none' && lst.promoBuy ? lst.promoBuy : 1;
        const res = restEng.dispatch('restaurant', 'restaurant:buy_listing', { listingId: lst.id, qty });
        expect(res.ok).toBe(true);
        const curStock = getStockSummary(restEng.teams.find((t) => t.id === restEng.humanRestaurantId)!.lots);
        if (curStock[ing as keyof typeof curStock] >= count) break;
      }
    };
    buyIngredient('tofu', 1);
    buyIngredient('tomato', 2);
    buyIngredient('fresh_herbs', 1);
    buyIngredient('garlic', 1);

    restEng.advancePhase(); // COOKING
    expect(restEng.phase).toBe('COOKING');
    expect(restEng.dispatch('restaurant', 'restaurant:cook_dish', { dishId: 'tofu_soup' }).ok).toBe(true);

    restEng.advancePhase(); // SERVING
    expect(restEng.phase).toBe('SERVING');
    const cooked = restEng.teams.find((t) => t.id === restEng.humanRestaurantId)!.cookedDishes[0];
    expect(
      restEng.dispatch('restaurant', 'restaurant:serve_dish', {
        cookedId: cooked.cookedId,
        plating: 'harmonious',
        askingPrice: 10,
      }).ok
    ).toBe(true);

    restEng.advancePhase(); // JUDGING
    expect(restEng.phase).toBe('JUDGING');
    expect(restEng.roundHistory).toHaveLength(1);
    // During JUDGING student snapshot still hides WTP
    expect(restEng.getSnapshot('restaurant').roundHistory[0].judgements[0].effectiveWtp).toBe(0);

    restEng.advancePhase(); // DEBRIEF
    expect(restEng.phase).toBe('DEBRIEF');

    restEng.advancePhase(); // Round 2 WHOLESALE (Event revealed, Diner still null)
    expect(restEng.round).toBe(2);
    expect(restEng.phase).toBe('WHOLESALE');
    expect(restEng.currentEventId).not.toBeNull();
    expect(restEng.currentDinerId).toBeNull();
    restEng.destroy();
  });
});
