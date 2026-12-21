import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChefHat,
  CheckCircle2,
  Handshake,
  Package,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import {
  DISHES,
  DISH_ORDER,
  INGREDIENT_ORDER,
  PLATINGS,
  PROMO_PRESETS,
} from '@shared/gameConfig';
import type {
  DishId,
  IngredientId,
  Language,
  MarketListing,
  PlatingStyle,
  PromoFrameType,
  RoomSnapshot,
  TeamState,
} from '@shared/types';
import { PHASE_LABELS, t } from '../i18n';
import type { ActionDispatcher } from '../localEngine';
import {
  IngredientBadge,
  PlatingIllustration,
  PriceTierBars,
  SupplyDemandSvg,
} from './MarketVisuals';
import {
  DinerClueCard,
  EventBanner,
  getActiveEvent,
  SupplierChalkboard,
  TeamLotBookPanel,
  TryInClassSticky,
} from './SharedPanels';

type PlayerTab = 'action' | 'stock' | 'intel';

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function stockCounts(team: TeamState): Record<IngredientId, number> {
  const map = {} as Record<IngredientId, number>;
  for (const id of INGREDIENT_ORDER) map[id] = 0;
  for (const l of team.lots) map[l.ingredient] += l.qtyRemaining;
  return map;
}

function promoTagText(listing: MarketListing, snapshot: RoomSnapshot, lang: Language): string {
  const mainName = t(snapshot.config.ingredients[listing.ingredient].name, lang);
  if (listing.promoType === 'free' && listing.promoBuy && listing.promoGet) {
    return lang === 'vi'
      ? `Mua ${listing.promoBuy}, tặng ${listing.promoGet} miễn phí`
      : `Buy ${listing.promoBuy}, get ${listing.promoGet} free`;
  }
  if (listing.promoType === 'combo' && listing.promoBuy && listing.promoGet) {
    return lang === 'vi'
      ? `Combo: ${listing.promoBuy + listing.promoGet} tính tiền ${listing.promoBuy}`
      : `Combo: ${listing.promoBuy + listing.promoGet} for the price of ${listing.promoBuy}`;
  }
  if (listing.promoType === 'free_gift' && listing.promoBuy && listing.freeGiftIngredient && listing.freeGiftQty) {
    const giftName = t(snapshot.config.ingredients[listing.freeGiftIngredient].name, lang);
    return lang === 'vi'
      ? `Mua ${listing.promoBuy} ${mainName}, tặng ${listing.freeGiftQty} ${giftName}`
      : `Buy ${listing.promoBuy} ${mainName}, get ${listing.freeGiftQty} ${giftName} free`;
  }
  return '';
}

function phaseContextualTip(role: 'seller' | 'restaurant', phase: RoomSnapshot['phase'], lang: Language): string {
  if (role === 'seller') {
    if (phase === 'WHOLESALE') {
      return lang === 'vi'
        ? 'Hành động: Xem bảng phấn Supplier (đã áp dụng sốc cung) và bấm +1 / +2 để nhập hàng sỉ vào Sổ Lô.'
        : 'Action: Restock from the Supplier chalkboard (+1 / +2). Each purchase becomes a new Lot in your Lot Book.';
    }
    if (phase === 'AWAITING_DINER' || phase === 'STRATEGY') {
      return lang === 'vi'
        ? 'Quan sát & Chuẩn bị: Đọc 4 manh mối Thực khách và 7 công thức món để đoán nguyên liệu nào sắp cháy hàng.'
        : 'Observe & Plan: Read the 4 Diner clues and 7 recipes to predict which ingredients Restaurants will bid up.';
    }
    if (phase === 'B2B_MARKET') {
      return lang === 'vi'
        ? 'Hành động: Đăng gian hàng kèm khuyến mãi (Buy X get Y free / Combo / Free gift) và phản hồi trả giá từ Nhà hàng.'
        : 'Action: Post listings with optional Framing promos, and Accept / Counter / Reject incoming Restaurant offers.';
    }
    if (phase === 'COOKING' || phase === 'SERVING' || phase === 'JUDGING') {
      return lang === 'vi'
        ? 'Quan sát: Các Nhà hàng đang nấu, bày trí và phục vụ Thực khách. Xem kho & sổ cái đội trong lúc chờ kết quả.'
        : 'Observe: Restaurants are cooking and serving. Review your stock value and B2B profit in the Stock & Ledger tab.';
    }
    return lang === 'vi'
      ? 'Tổng kết: Xem lại sổ cái đội và thảo luận bài học kinh tế vòng vừa rồi.'
      : 'Debrief: Review your ledger and reflect on pricing & framing results.';
  }
  if (phase === 'WHOLESALE') {
    return lang === 'vi'
      ? 'Quan sát: Tiểu thương đang nhập sỉ từ Supplier. Ghi nhớ giá sỉ để mặc cả thông minh ở chợ B2B!'
      : 'Observe: Sellers are buying from Supplier. Watch their wholesale cost so you can haggle smartly in B2B!';
  }
  if (phase === 'AWAITING_DINER' || phase === 'STRATEGY') {
    return lang === 'vi'
      ? 'Chuẩn bị: Đọc 4 manh mối Thực khách (đặc biệt lưu ý ăn chay/kiêng cữ) rồi bấm chọn món mục tiêu bên dưới.'
      : 'Plan: Study the 4 Diner clues (watch dietary refusals!) and tap your target dish below to pin its shopping checklist.';
  }
  if (phase === 'B2B_MARKET') {
    return lang === 'vi'
      ? 'Hành động: Lọc nguyên liệu thiếu cho món mục tiêu, bấm Mua ngay hoặc Trả giá trực tiếp với Tiểu thương.'
      : 'Action: Filter stalls by your target dish’s missing ingredients, then Buy Now or Haggle with Sellers.';
  }
  if (phase === 'COOKING') {
    return lang === 'vi'
      ? 'Hành động: Bấm "Nấu món này" cho món đã đủ nguyên liệu để trừ Sổ Lô và chốt COGS thực tế.'
      : 'Action: Tap "Cook Dish" on any dish with all green ingredients to lock in its exact Lot Book COGS.';
  }
  if (phase === 'SERVING') {
    return lang === 'vi'
      ? 'Hành động: Chọn 1 trong 3 kiểu bày trí (Rustic / Harmonious / Refined), đặt Giá bán menu và bấm Dọn món.'
      : 'Action: Pick Rustic, Harmonious, or Refined plating, set your Menu Asking Price, and click Serve Dish.';
  }
  return lang === 'vi'
    ? 'Kết quả: Xem Thực khách đánh giá đĩa món (✓ / ! / ✕), xếp hạng và lợi nhuận vòng này.'
    : 'Results: Check the Diner verdict (✓ / ! / ✕), rank, and profit breakdown.';
}

export function PlayerView({
  snapshot,
  teamId,
  playerName,
  dispatch,
  lang,
}: {
  snapshot: RoomSnapshot;
  teamId: string;
  playerName: string;
  dispatch: ActionDispatcher;
  lang: Language;
}) {
  const [tab, setTab] = useState<PlayerTab>('action');
  const [targetDish, setTargetDish] = useState<DishId>('hue_beef_noodles');
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const team = snapshot.teams.find((tm) => tm.id === teamId);
  const activeEvent = getActiveEvent(snapshot.config, snapshot.currentEventId);

  const notify = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    setTimeout(() => setToast(null), 3200);
  };

  if (!team) {
    return (
      <div className="max-w-lg mx-auto p-6 paper-card text-center">
        <p className="text-sm text-muted">
          {lang === 'vi' ? 'Không tìm thấy đội của bạn trong phòng.' : 'Your team was not found in this room.'}
        </p>
      </div>
    );
  }

  const counts = stockCounts(team);
  const onlineCount = team.members.filter((m) => m.connected).length;

  const isMyActionTurn =
    (team.role === 'seller' && (snapshot.phase === 'WHOLESALE' || snapshot.phase === 'B2B_MARKET')) ||
    (team.role === 'restaurant' &&
      (snapshot.phase === 'B2B_MARKET' || snapshot.phase === 'COOKING' || snapshot.phase === 'SERVING'));

  const sevenBeats = [
    { id: 'WHOLESALE', short: lang === 'vi' ? '1.Nhập sỉ' : '1.Wholesale' },
    { id: 'AWAITING_DINER', short: lang === 'vi' ? '2.Khách' : '2.Diner' },
    { id: 'STRATEGY', short: lang === 'vi' ? '3.Chiến lược' : '3.Strategy' },
    { id: 'B2B_MARKET', short: lang === 'vi' ? '4.Chợ B2B' : '4.B2B' },
    { id: 'COOKING', short: lang === 'vi' ? '5.Nấu món' : '5.Cook' },
    { id: 'SERVING', short: lang === 'vi' ? '6.Lên món' : '6.Serve' },
    { id: 'JUDGING', short: lang === 'vi' ? '7.Chấm điểm' : '7.Judge' },
  ] as const;

  return (
    <div className="max-w-3xl mx-auto px-3.5 pb-20 space-y-4">
      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl shadow-lg text-sm font-bold text-white ${
            toast.kind === 'ok' ? 'bg-leaf' : 'bg-brick'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Sticky Mobile-First Team Wallet & Phase Bar */}
      <div className="sticky top-2 z-20 paper-card p-3.5 shadow-md border-b-2 border-b-brick/20">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold text-white ${
                  team.role === 'seller' ? 'bg-brick' : 'bg-indigo'
                }`}
              >
                {team.role === 'seller' ? (lang === 'vi' ? 'Tiểu thương' : 'Seller') : lang === 'vi' ? 'Nhà hàng' : 'Restaurant'}
              </span>
              <span className="font-extrabold text-sm sm:text-base truncate">{team.name}</span>
            </div>
            <div className="text-[11px] text-muted mt-0.5 flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3" /> {onlineCount}
              </span>
              <span>·</span>
              <span>
                R{snapshot.round} · {t(PHASE_LABELS[snapshot.phase], lang)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <div className="text-[10px] text-muted">{lang === 'vi' ? 'Ví chung' : 'Wallet'}</div>
              <div className="font-mono text-xl font-extrabold text-leaf leading-none">${team.cash}</div>
            </div>
            {snapshot.phase !== 'LOBBY' && snapshot.phase !== 'ENDED' && (
              <div
                className={`font-mono text-base font-extrabold px-2.5 py-1.5 rounded-lg border ${
                  snapshot.timerSeconds <= 15 && snapshot.phase !== 'DEBRIEF'
                    ? 'bg-brick/15 border-brick text-brick'
                    : 'bg-paper border-[#D8CFC0]'
                }`}
              >
                {formatTimer(snapshot.timerSeconds)}
              </div>
            )}
          </div>
        </div>

        {/* 7-Beat Progress Bar & Action vs Waiting Status */}
        {snapshot.phase !== 'LOBBY' && snapshot.phase !== 'ENDED' && (
          <div className="mt-2.5 pt-2.5 border-t border-[#E6DFD2] space-y-2">
            <div className="grid grid-cols-7 gap-1">
              {sevenBeats.map((b) => {
                const active = snapshot.phase === b.id;
                const skipped = snapshot.round === 1 && b.id === 'WHOLESALE';
                return (
                  <div
                    key={b.id}
                    className={`text-center py-1.5 px-0.5 rounded text-[11px] sm:text-xs font-bold truncate ${
                      active
                        ? 'bg-brick text-white'
                        : skipped
                          ? 'bg-paper/40 text-muted/50 line-through'
                          : 'bg-paper text-muted'
                    }`}
                  >
                    {b.short}
                  </div>
                );
              })}
            </div>
            <div
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center justify-between ${
                isMyActionTurn
                  ? 'bg-leaf/15 text-leaf border border-leaf/30'
                  : 'bg-paper text-muted border border-[#E2DACB]'
              }`}
            >
              <span>
                {isMyActionTurn
                  ? lang === 'vi'
                    ? '● ĐẾN LƯỢT BẠN HÀNH ĐỘNG'
                    : '● YOUR TURN TO ACT'
                  : lang === 'vi'
                    ? '○ ĐANG CHỜ / QUAN SÁT (Các nút ngoài pha đã khóa)'
                    : '○ WAITING / OBSERVING (Other phase actions locked)'}
              </span>
              <span className="font-mono text-[11px]">{t(PHASE_LABELS[snapshot.phase], lang)}</span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#F5EFE2] border border-[#E2DACB] text-xs sm:text-sm text-ink leading-snug">
              💡 {phaseContextualTip(team.role, snapshot.phase, lang)}
            </div>
          </div>
        )}
      </div>

      {/* Post-Game Survey takes over cleanly when ENDED */}
      {snapshot.phase === 'ENDED' ? (
        <PostGameSurvey snapshot={snapshot} team={team} playerName={playerName} dispatch={dispatch} lang={lang} notify={notify} />
      ) : (
        <>
          {/* Mobile Tab Bar */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'action',
                  label:
                    team.role === 'seller'
                      ? { en: 'Market & Stall', vi: 'Chợ & Quầy bán' }
                      : { en: 'Kitchen & Market', vi: 'Bếp & Chợ B2B' },
                  icon: team.role === 'seller' ? Store : ChefHat,
                },
                { id: 'stock', label: { en: 'Stock & Ledger', vi: 'Kho & Sổ cái' }, icon: Package },
                { id: 'intel', label: { en: 'Diner & Event', vi: 'Khách & Sự kiện' }, icon: Sparkles },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 border ${
                    active ? 'bg-ink text-paper border-ink' : 'bg-card text-ink border-[#DDD4C4]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label[lang]}</span>
                </button>
              );
            })}
          </div>

          {tab === 'stock' && <TeamLotBookPanel team={team} config={snapshot.config} lang={lang} />}

          {tab === 'intel' && (
            <div className="space-y-4">
              {activeEvent ? (
                <EventBanner event={activeEvent} lang={lang} />
              ) : (
                <div className="paper-card p-5 text-sm text-muted text-center">
                  {lang === 'vi' ? 'Chờ Host bắt đầu vòng để xem sự kiện và thực khách.' : 'Waiting for Host to start the round.'}
                </div>
              )}
              {snapshot.currentDiner && <DinerClueCard diner={snapshot.currentDiner} lang={lang} />}
            </div>
          )}

          {tab === 'action' && (
            <div className="space-y-4">
              {snapshot.phase === 'LOBBY' && (
                <div className="paper-card p-6 text-center space-y-2">
                  <h2 className="text-lg font-extrabold text-ink">
                    {lang === 'vi' ? 'Đã sẵn sàng trong phòng chờ!' : 'You are in the Lobby!'}
                  </h2>
                  <p className="text-sm text-muted">
                    {lang === 'vi'
                      ? 'Chờ Giảng viên bắt đầu Vòng 1. Mọi thành viên chung đội sẽ dùng chung Ví tiền và Kho hàng theo thời gian thực.'
                      : 'Wait for your Host to start Round 1. Everyone on your team shares one live wallet and stock room.'}
                  </p>
                </div>
              )}

              {snapshot.phase === 'AWAITING_DINER' && (
                <div className="space-y-4">
                  {snapshot.round === 1 && (
                    <div className="px-4 py-2.5 rounded-xl bg-cinnamon/10 border border-cinnamon/30 text-cinnamon text-xs font-bold">
                      {lang === 'vi'
                        ? 'Vòng 1 bỏ qua pha Wholesale — Các đội Seller bắt đầu với Opening Stock sẵn có.'
                        : 'Round 1 skips Wholesale — Sellers start with equal-value Opening Stock.'}
                    </div>
                  )}
                  {activeEvent && <EventBanner event={activeEvent} lang={lang} />}
                  {snapshot.currentDiner && <DinerClueCard diner={snapshot.currentDiner} lang={lang} />}
                </div>
              )}

              {snapshot.phase === 'STRATEGY' && (
                <div className="space-y-4">
                  {activeEvent && <EventBanner event={activeEvent} lang={lang} />}
                  {snapshot.currentDiner && <DinerClueCard diner={snapshot.currentDiner} lang={lang} />}
                  <RecipeReferenceStrip
                    snapshot={snapshot}
                    selectedDish={targetDish}
                    onSelectDish={team.role === 'restaurant' ? setTargetDish : undefined}
                    lang={lang}
                  />
                  <div className="paper-card p-4 space-y-2.5">
                    <h4 className="font-bold text-sm text-ink">
                      {lang === 'vi' ? '3 Kiểu bày trí cảm quan (Plating)' : '3 Sensory Plating Styles'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      {(['rustic', 'harmonious', 'refined'] as PlatingStyle[]).map((style) => (
                        <div key={style} className="bg-paper p-3 rounded-xl border border-[#E2DACB]">
                          <PlatingIllustration style={style} />
                          <div className="font-bold text-ink mt-1">{t(PLATINGS[style].name, lang)}</div>
                          <p className="text-muted mt-0.5 leading-snug">{t(PLATINGS[style].description, lang)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SELLER ACTIONS */}
              {team.role === 'seller' && snapshot.phase === 'WHOLESALE' && (
                <SupplierChalkboard
                  config={snapshot.config}
                  prices={snapshot.wholesalePrices}
                  activeEvent={activeEvent}
                  lang={lang}
                  canBuy
                  cash={team.cash}
                  onBuy={async (ingredient, qty) => {
                    const res = await dispatch('seller:buy_wholesale', { ingredient, qty });
                    if (!res.ok) notify(res.error ?? 'Error', 'err');
                    else notify(`+${qty} ${t(snapshot.config.ingredients[ingredient].name, lang)}`);
                  }}
                />
              )}

              {team.role === 'seller' && snapshot.phase === 'B2B_MARKET' && (
                <SellerB2BPanel snapshot={snapshot} team={team} counts={counts} dispatch={dispatch} lang={lang} notify={notify} />
              )}

              {team.role === 'seller' &&
                (snapshot.phase === 'COOKING' || snapshot.phase === 'SERVING') && (
                  <div className="paper-card p-5 text-center space-y-2">
                    <h3 className="font-extrabold text-base text-ink">
                      {lang === 'vi' ? 'Các đội Nhà hàng đang nấu & bày trí...' : 'Restaurants are Cooking & Plating...'}
                    </h3>
                    <p className="text-sm text-muted">
                      {lang === 'vi'
                        ? 'Kiểm tra lại kho & sổ cái đội của bạn trong lúc chờ Thực khách chấm điểm!'
                        : 'Review your stock & ledger while waiting for the Diner to judge this round.'}
                    </p>
                  </div>
                )}

              {/* RESTAURANT ACTIONS */}
              {team.role === 'restaurant' && snapshot.phase === 'WHOLESALE' && (
                <div className="space-y-4">
                  <div className="paper-card p-4 text-sm text-muted">
                    {lang === 'vi'
                      ? 'Các Tiểu thương đang nhập hàng sỉ từ Supplier. Hãy xem bảng giá sỉ bên dưới để ước lượng chi phí vốn của họ khi trả giá!'
                      : 'Sellers are restocking from the Supplier. Watch the wholesale chalkboard below so you know their input cost when haggling!'}
                  </div>
                  <SupplierChalkboard
                    config={snapshot.config}
                    prices={snapshot.wholesalePrices}
                    activeEvent={activeEvent}
                    lang={lang}
                  />
                </div>
              )}

              {team.role === 'restaurant' && snapshot.phase === 'B2B_MARKET' && (
                <RestaurantB2BPanel
                  snapshot={snapshot}
                  team={team}
                  counts={counts}
                  targetDish={targetDish}
                  onChangeTargetDish={setTargetDish}
                  dispatch={dispatch}
                  lang={lang}
                  notify={notify}
                />
              )}

              {team.role === 'restaurant' && snapshot.phase === 'COOKING' && (
                <RestaurantCookingPanel snapshot={snapshot} team={team} counts={counts} dispatch={dispatch} lang={lang} notify={notify} />
              )}

              {team.role === 'restaurant' && snapshot.phase === 'SERVING' && (
                <RestaurantServingPanel snapshot={snapshot} team={team} dispatch={dispatch} lang={lang} notify={notify} />
              )}

              {/* JUDGING & DEBRIEF RESULTS */}
              {(snapshot.phase === 'JUDGING' || snapshot.phase === 'DEBRIEF') && (
                <RoundResultCard snapshot={snapshot} team={team} lang={lang} />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ==================== SELLER B2B STALL & FRAMING ==================== */
function SellerB2BPanel({
  snapshot,
  team,
  counts,
  dispatch,
  lang,
  notify,
}: {
  snapshot: RoomSnapshot;
  team: TeamState;
  counts: Record<IngredientId, number>;
  dispatch: ActionDispatcher;
  lang: Language;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}) {
  const inStockList = INGREDIENT_ORDER.filter((id) => counts[id] > 0);
  const [ingredient, setIngredient] = useState<IngredientId>(inStockList[0] ?? 'fresh_herbs');
  const [qtyAvailable, setQtyAvailable] = useState<number>(() => Math.min(2, counts[inStockList[0] ?? 'fresh_herbs'] || 1));
  const [unitPrice, setUnitPrice] = useState<number>(() => (snapshot.wholesalePrices[inStockList[0] ?? 'fresh_herbs'] ?? 1) + 1);
  const [promoType, setPromoType] = useState<PromoFrameType>('none');
  const [promoBuy, setPromoBuy] = useState(2);
  const [promoGet, setPromoGet] = useState(1);
  const [freeGiftIng, setFreeGiftIng] = useState<IngredientId>(() =>
    INGREDIENT_ORDER.find((i) => i !== (inStockList[0] ?? 'fresh_herbs') && counts[i] > 0) ?? 'garlic'
  );
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});

  // Auto-switch to an available in-stock ingredient whenever the selected item sells out
  useEffect(() => {
    if (counts[ingredient] <= 0 && inStockList.length > 0) {
      const next = inStockList[0];
      setIngredient(next);
      setQtyAvailable(Math.min(2, counts[next]));
      setUnitPrice(Math.max(snapshot.config.ingredients[next].floorPrice, (snapshot.wholesalePrices[next] ?? 1) + 1));
    } else if (counts[ingredient] > 0 && qtyAvailable > counts[ingredient]) {
      setQtyAvailable(counts[ingredient]);
    }
    if (freeGiftIng === ingredient) {
      const alt = inStockList.find((i) => i !== ingredient) ?? INGREDIENT_ORDER.find((i) => i !== ingredient) ?? 'garlic';
      setFreeGiftIng(alt);
    }
  }, [counts, ingredient, inStockList, qtyAvailable, freeGiftIng, snapshot.config.ingredients, snapshot.wholesalePrices]);

  const selectedIngConfig = snapshot.config.ingredients[ingredient];
  const effectivePreview =
    promoType === 'free' || promoType === 'combo'
      ? Math.round(((unitPrice * promoBuy) / (promoBuy + promoGet)) * 100) / 100
      : unitPrice;

  const publishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await dispatch('seller:create_listing', {
      ingredient,
      qtyAvailable,
      unitPrice,
      promoType,
      promoBuy: promoType === 'none' ? undefined : promoBuy,
      promoGet: promoType === 'free' || promoType === 'combo' ? promoGet : undefined,
      freeGiftIngredient: promoType === 'free_gift' ? freeGiftIng : undefined,
      freeGiftQty: promoType === 'free_gift' ? 1 : undefined,
    });
    if (!res.ok) notify(res.error ?? 'Failed to publish', 'err');
    else notify(lang === 'vi' ? 'Đã đăng bán lên chợ B2B!' : 'Listing published to B2B market!');
  };

  const myListings = snapshot.listings.filter((l) => l.sellerTeamId === team.id && l.active);
  const incomingOffers = snapshot.offers.filter((o) => o.sellerTeamId === team.id && o.status === 'pending');

  return (
    <div className="space-y-4">
      {/* Incoming Haggle Offers */}
      {incomingOffers.length > 0 && (
        <div className="paper-card p-4 border-l-4 border-l-lantern space-y-3">
          <h3 className="font-extrabold text-sm flex items-center gap-1.5">
            <Handshake className="w-4 h-4 text-cinnamon" />
            {lang === 'vi' ? `Đề nghị trả giá đang chờ (${incomingOffers.length})` : `Incoming Haggle Offers (${incomingOffers.length})`}
          </h3>
          {incomingOffers.map((offer) => (
            <div key={offer.id} className="bg-paper p-3 rounded-xl border border-[#E2DACB] space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-bold">{offer.restaurantTeamName}</span>
                <span className="font-mono font-extrabold text-brick">
                  {offer.qty}× {t(snapshot.config.ingredients[offer.ingredient].name, lang)} @ ${offer.proposedUnitPrice}
                </span>
              </div>
              {offer.lastBy === 'seller' ? (
                <div className="text-xs text-muted italic">
                  {lang === 'vi' ? 'Đang chờ Nhà hàng phản hồi giá bạn đưa ra...' : 'Waiting for Restaurant to respond to your counter...'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await dispatch('market:respond_offer', { offerId: offer.id, action: 'accept' });
                      if (!r.ok) notify(r.error ?? 'Error', 'err');
                      else notify(lang === 'vi' ? 'Đã chốt đơn!' : 'Deal closed!');
                    }}
                    className="flex-1 py-2 rounded-lg bg-leaf text-white text-xs font-bold"
                  >
                    {lang === 'vi' ? 'Chấp nhận' : 'Accept'}
                  </button>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="0.5"
                      placeholder="$"
                      value={counterDrafts[offer.id] ?? String(offer.proposedUnitPrice + 0.5)}
                      onChange={(e) => setCounterDrafts({ ...counterDrafts, [offer.id]: e.target.value })}
                      className="w-16 px-2 py-1.5 rounded-lg border border-[#D4CBB8] bg-card font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const price = Number(counterDrafts[offer.id] ?? offer.proposedUnitPrice + 0.5);
                        const r = await dispatch('market:respond_offer', {
                          offerId: offer.id,
                          action: 'counter',
                          counterUnitPrice: price,
                        });
                        if (!r.ok) notify(r.error ?? 'Error', 'err');
                        else notify(lang === 'vi' ? 'Đã gửi giá ngược!' : 'Counter sent!');
                      }}
                      className="px-3 py-2 rounded-lg bg-lantern text-ink text-xs font-bold"
                    >
                      {lang === 'vi' ? 'Trả ngược' : 'Counter'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch('market:respond_offer', { offerId: offer.id, action: 'reject' })}
                    className="px-3 py-2 rounded-lg border border-brick/40 text-brick text-xs font-bold"
                  >
                    {lang === 'vi' ? 'Từ chối' : 'Reject'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Listing + Framing Form */}
      <form onSubmit={publishListing} className="paper-card p-4 space-y-3.5">
        <h3 className="font-extrabold text-base flex items-center gap-1.5">
          <Tag className="w-4 h-4 text-brick" />
          {lang === 'vi' ? 'Đăng bán hàng & Khuyến mãi (Framing)' : 'Post a Listing & Framing Promotion'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="text-xs">
            <span className="font-semibold text-muted">{lang === 'vi' ? 'Nguyên liệu' : 'Ingredient'}</span>
            <select
              value={ingredient}
              onChange={(e) => {
                const next = e.target.value as IngredientId;
                setIngredient(next);
                setQtyAvailable(Math.min(2, Math.max(1, counts[next])));
                setUnitPrice(Math.max(snapshot.config.ingredients[next].floorPrice, snapshot.wholesalePrices[next] + 1));
              }}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper font-semibold text-sm"
            >
              {INGREDIENT_ORDER.map((id) => (
                <option key={id} value={id} disabled={counts[id] <= 0}>
                  {t(snapshot.config.ingredients[id].name, lang)} ({counts[id]}{' '}
                  {lang === 'vi' ? 'trong kho' : 'in stock'})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="font-semibold text-muted">{lang === 'vi' ? 'Số lượng bán' : 'Qty Listed'}</span>
            <input
              type="number"
              min="1"
              max={Math.max(1, counts[ingredient])}
              value={qtyAvailable}
              onChange={(e) => setQtyAvailable(Number(e.target.value) || 1)}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper font-mono font-bold text-sm"
            />
          </label>
          <label className="text-xs">
            <span className="font-semibold text-muted">
              {lang === 'vi' ? `Giá niêm yết (Sàn $${selectedIngConfig.floorPrice})` : `List Price (Floor $${selectedIngConfig.floorPrice})`}
            </span>
            <input
              type="number"
              step="0.5"
              min={selectedIngConfig.floorPrice}
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value) || 1)}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper font-mono font-bold text-sm"
            />
          </label>
        </div>

        {/* Framing Mode Picker */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-cinnamon">
            {lang === 'vi' ? 'Chọn khung khuyến mãi (A/B Framing):' : 'Promotion Framing:'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'none', label: lang === 'vi' ? 'Giá thường' : 'Plain Price' },
                { id: 'free', label: lang === 'vi' ? 'Frame A: Tặng miễn phí' : 'Frame A: "Get Free"' },
                { id: 'combo', label: lang === 'vi' ? 'Frame B: Combo gói' : 'Frame B: "Combo"' },
                { id: 'free_gift', label: lang === 'vi' ? 'Quà tặng kèm' : 'Free Gift' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPromoType(opt.id)}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold border ${
                  promoType === opt.id
                    ? 'bg-cinnamon text-white border-cinnamon'
                    : 'bg-paper text-ink border-[#D8CFC0]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(promoType === 'free' || promoType === 'combo') && (
            <div className="bg-paper p-3 rounded-xl border border-[#E2DACB] space-y-2">
              <div className="text-xs font-bold text-muted">
                {lang === 'vi' ? 'Mẫu khuyến mãi bấm nhanh:' : 'One-Tap Presets:'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PROMO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPromoBuy(p.buy);
                      setPromoGet(p.get);
                      if (qtyAvailable < p.buy + p.get) setQtyAvailable(p.buy + p.get);
                    }}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border ${
                      promoBuy === p.buy && promoGet === p.get
                        ? 'bg-ink text-paper border-ink'
                        : 'bg-card border-[#D8CFC0]'
                    }`}
                  >
                    {lang === 'vi'
                      ? `Mua ${p.buy} tặng ${p.get} (${p.effectivePct}%)`
                      : `Buy ${p.buy} get ${p.get} (${p.effectivePct}%)`}
                  </button>
                ))}
              </div>
              <div className="text-xs flex flex-wrap justify-between gap-2 pt-1">
                <span className="font-semibold text-cinnamon">
                  {promoType === 'free'
                    ? lang === 'vi'
                      ? `"Mua ${promoBuy}, tặng ${promoGet} miễn phí"`
                      : `"Buy ${promoBuy}, get ${promoGet} free"`
                    : lang === 'vi'
                      ? `"Combo: ${promoBuy + promoGet} với giá của ${promoBuy}"`
                      : `"Combo: ${promoBuy + promoGet} for the price of ${promoBuy}"`}
                </span>
                <span className={`font-mono font-bold ${effectivePreview < selectedIngConfig.floorPrice ? 'text-brick' : 'text-leaf'}`}>
                  {lang === 'vi' ? 'Giá thực:' : 'Effective:'} ${effectivePreview}/u ({lang === 'vi' ? 'sàn' : 'floor'} ${selectedIngConfig.floorPrice})
                </span>
              </div>
            </div>
          )}

          {promoType === 'free_gift' && (
            <div className="bg-paper p-3 rounded-xl border border-[#E2DACB] flex flex-wrap items-center gap-2 text-xs">
              <span>{lang === 'vi' ? 'Mua' : 'Buy'}</span>
              <input
                type="number"
                min="1"
                value={promoBuy}
                onChange={(e) => setPromoBuy(Number(e.target.value) || 2)}
                className="w-14 px-2 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-center"
              />
              <span>
                {t(selectedIngConfig.name, lang)}, {lang === 'vi' ? 'tặng 1 miễn phí:' : 'get 1 free:'}
              </span>
              <select
                value={freeGiftIng}
                onChange={(e) => setFreeGiftIng(e.target.value as IngredientId)}
                className="px-2 py-1 rounded border border-[#D4CBB8] bg-card font-semibold"
              >
                {INGREDIENT_ORDER.filter((i) => i !== ingredient).map((i) => (
                  <option key={i} value={i}>
                    {t(snapshot.config.ingredients[i].name, lang)} ({counts[i]})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={inStockList.length === 0}
          className="w-full py-3 rounded-xl bg-brick text-white font-extrabold text-sm hover:brightness-110 disabled:opacity-40"
        >
          {lang === 'vi' ? 'Đăng lên quầy Chợ B2B' : 'Publish to B2B Market'}
        </button>
      </form>

      {/* Active Listings */}
      <div className="paper-card p-4 space-y-2.5">
        <h4 className="font-bold text-sm text-ink">
          {lang === 'vi' ? `Hàng đang bày bán của đội (${myListings.length})` : `Your Active Listings (${myListings.length})`}
        </h4>
        {myListings.length === 0 ? (
          <p className="text-xs text-muted">{lang === 'vi' ? 'Chưa có mặt hàng nào đang đăng bán.' : 'No active listings yet.'}</p>
        ) : (
          myListings.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-paper border border-[#E2DACB]">
              <div className="flex items-center gap-2">
                <IngredientBadge id={l.ingredient} size="sm" />
                <div>
                  <div className="text-sm font-bold">
                    {l.qtyAvailable}× {t(snapshot.config.ingredients[l.ingredient].name, lang)} @{' '}
                    <span className="font-mono text-brick">${l.unitPrice}</span>
                  </div>
                  {l.promoType !== 'none' && (
                    <div className="text-[11px] font-semibold text-cinnamon">{promoTagText(l, snapshot, lang)}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatch('seller:cancel_listing', { listingId: l.id })}
                className="px-2.5 py-1.5 rounded-lg border border-brick/40 text-brick text-xs font-bold"
              >
                {lang === 'vi' ? 'Gỡ' : 'Cancel'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ==================== RESTAURANT B2B BUYING & HAGGLING ==================== */
function RestaurantB2BPanel({
  snapshot,
  team,
  counts,
  targetDish,
  onChangeTargetDish,
  dispatch,
  lang,
  notify,
}: {
  snapshot: RoomSnapshot;
  team: TeamState;
  counts: Record<IngredientId, number>;
  targetDish: DishId;
  onChangeTargetDish: (d: DishId) => void;
  dispatch: ActionDispatcher;
  lang: Language;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}) {
  const [filterIng, setFilterIng] = useState<IngredientId | 'all' | 'missing'>('all');
  const [haggleListingId, setHaggleListingId] = useState<string | null>(null);
  const [haggleQty, setHaggleQty] = useState(1);
  const [hagglePrice, setHagglePrice] = useState(2);

  const recipeNeeds = Object.entries(DISHES[targetDish].recipe) as Array<[IngredientId, number]>;
  const missingSet = new Set(recipeNeeds.filter(([id, qty]) => counts[id] < qty).map(([id]) => id));

  const activeListings = snapshot.listings.filter(
    (l) =>
      l.active &&
      l.qtyAvailable > 0 &&
      (filterIng === 'all' ||
        (filterIng === 'missing' ? missingSet.has(l.ingredient) : l.ingredient === filterIng))
  );
  const myOffers = snapshot.offers.filter((o) => o.restaurantTeamId === team.id && o.status === 'pending');

  return (
    <div className="space-y-4">
      {/* Recipe Shopping Checklist + 1-Tap Ingredient Filter */}
      <div className="paper-card p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-indigo">
            {lang === 'vi' ? 'Món dự định nấu (bấm nguyên liệu để lọc chợ):' : 'Target Recipe Checklist (tap ingredient to filter):'}
          </span>
          <select
            value={targetDish}
            onChange={(e) => {
              onChangeTargetDish(e.target.value as DishId);
              setFilterIng('all');
            }}
            className="px-2.5 py-1 rounded-lg border border-[#D4CBB8] bg-paper text-xs font-bold"
          >
            {DISH_ORDER.map((d) => (
              <option key={d} value={d}>
                {t(DISHES[d].name, lang)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterIng('all')}
            className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
              filterIng === 'all' ? 'bg-ink text-paper border-ink' : 'bg-paper border-[#D8CFC0] text-ink'
            }`}
          >
            {lang === 'vi' ? 'Tất cả' : 'All'}
          </button>
          <button
            type="button"
            onClick={() => setFilterIng(filterIng === 'missing' ? 'all' : 'missing')}
            className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
              filterIng === 'missing' ? 'bg-brick text-white border-brick' : 'bg-brick/10 border-brick/30 text-brick'
            }`}
          >
            {lang === 'vi' ? `Chỉ nguyên liệu thiếu (${missingSet.size})` : `Missing Only (${missingSet.size})`}
          </button>
          {recipeNeeds.map(([ingId, qty]) => {
            const have = counts[ingId];
            const ok = have >= qty;
            const selected = filterIng === ingId;
            return (
              <button
                key={ingId}
                type="button"
                onClick={() => setFilterIng(selected ? 'all' : ingId)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  selected
                    ? 'bg-indigo text-white border-indigo'
                    : ok
                      ? 'bg-leaf/15 border-leaf/30 text-leaf'
                      : 'bg-brick/10 border-brick/25 text-brick'
                }`}
              >
                {t(snapshot.config.ingredients[ingId].name, lang)}: {have}/{qty}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pending Haggle Offers */}
      {myOffers.length > 0 && (
        <div className="paper-card p-4 border-l-4 border-l-lantern space-y-2.5">
          <h4 className="font-bold text-sm">{lang === 'vi' ? 'Đang thương lượng trả giá' : 'Active Haggles'}</h4>
          {myOffers.map((o) => (
            <div key={o.id} className="bg-paper p-3 rounded-xl border border-[#E2DACB] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong>
                  {o.qty}× {t(snapshot.config.ingredients[o.ingredient].name, lang)}
                </strong>{' '}
                @ <span className="font-mono font-bold text-brick">${o.proposedUnitPrice}</span>
                <div className="text-muted">
                  {o.lastBy === 'restaurant'
                    ? lang === 'vi'
                      ? 'Đang chờ Seller trả lời...'
                      : 'Waiting for Seller...'
                    : lang === 'vi'
                      ? 'Seller đã trả giá ngược!'
                      : 'Seller sent a counter-offer!'}
                </div>
              </div>
              {o.lastBy === 'seller' && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await dispatch('market:respond_offer', { offerId: o.id, action: 'accept' });
                      if (!r.ok) notify(r.error ?? 'Error', 'err');
                      else notify(lang === 'vi' ? 'Đã chốt đơn!' : 'Bought via haggle!');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-leaf text-white font-bold"
                  >
                    {lang === 'vi' ? 'Chấp nhận' : 'Accept'}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch('market:respond_offer', { offerId: o.id, action: 'reject' })}
                    className="px-2.5 py-1.5 rounded-lg border border-brick/40 text-brick font-bold"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* B2B Stalls Feed */}
      <div className="space-y-3">
        {activeListings.length === 0 ? (
          <div className="paper-card p-6 text-center text-sm text-muted">
            {lang === 'vi'
              ? 'Chưa có quầy Seller nào đăng hàng. Chờ một chút hoặc nhắn Tiểu thương mở quầy!'
              : 'No Seller stalls have posted listings yet. Watch this space live!'}
          </div>
        ) : (
          activeListings.map((l) => {
            const promoLabel = promoTagText(l, snapshot, lang);
            const isPromoPack = l.promoType !== 'none' && l.promoBuy;
            const buyNowUnits = isPromoPack ? l.promoBuy! : 1;
            const buyNowCost = Math.round(buyNowUnits * l.unitPrice * 100) / 100;
            const isHaggling = haggleListingId === l.id;

            return (
              <div key={l.id} className="paper-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <IngredientBadge id={l.ingredient} />
                    <div>
                      <div className="font-extrabold text-base text-ink">
                        {t(snapshot.config.ingredients[l.ingredient].name, lang)}
                      </div>
                      <div className="text-xs text-muted">
                        {l.sellerTeamName} · {l.qtyAvailable} {lang === 'vi' ? 'còn lại' : 'left'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xl font-extrabold text-brick">${l.unitPrice}</div>
                    <div className="text-[11px] text-muted">/{lang === 'vi' ? 'đơn vị' : 'unit'}</div>
                  </div>
                </div>

                {promoLabel && (
                  <div className="px-3 py-1.5 rounded-lg bg-[#F5E9C8] border border-[#DEC887] text-xs font-extrabold text-[#6E4514]">
                    🏷 {promoLabel}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={team.cash < buyNowCost}
                    onClick={async () => {
                      const r = await dispatch('restaurant:buy_listing', { listingId: l.id, qty: buyNowUnits });
                      if (!r.ok) notify(r.error ?? 'Error', 'err');
                      else notify(lang === 'vi' ? 'Mua thành công!' : 'Purchased!');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-leaf text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {isPromoPack
                      ? lang === 'vi'
                        ? `Mua gói ($${buyNowCost})`
                        : `Buy Deal ($${buyNowCost})`
                      : lang === 'vi'
                        ? `Mua 1 ($${buyNowCost})`
                        : `Buy 1 ($${buyNowCost})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isHaggling) {
                        setHaggleListingId(null);
                      } else {
                        setHaggleListingId(l.id);
                        setHaggleQty(1);
                        setHagglePrice(Math.max(snapshot.config.ingredients[l.ingredient].floorPrice, l.unitPrice - 0.5));
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-paper border border-[#D4CBB8] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                  >
                    <Handshake className="w-4 h-4 text-cinnamon" />
                    {lang === 'vi' ? 'Trả giá' : 'Haggle'}
                  </button>
                </div>

                {isHaggling && (
                  <div className="bg-paper p-3 rounded-xl border border-[#E2DACB] space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1">
                        Qty:
                        <input
                          type="number"
                          min="1"
                          max={l.qtyAvailable}
                          value={haggleQty}
                          onChange={(e) => setHaggleQty(Math.max(1, Math.min(l.qtyAvailable, Number(e.target.value) || 1)))}
                          className="w-14 px-2 py-1.5 rounded-lg border border-[#D4CBB8] bg-card font-mono text-center"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        $/u:
                        <input
                          type="number"
                          step="0.5"
                          min={snapshot.config.ingredients[l.ingredient].floorPrice}
                          value={hagglePrice}
                          onChange={(e) => setHagglePrice(Number(e.target.value))}
                          onBlur={() =>
                            setHagglePrice((v) =>
                              Math.max(snapshot.config.ingredients[l.ingredient].floorPrice, Number.isFinite(v) ? v : l.unitPrice)
                            )
                          }
                          className="w-16 px-2 py-1.5 rounded-lg border border-[#D4CBB8] bg-card font-mono text-center"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await dispatch('market:send_offer', {
                            listingId: l.id,
                            qty: haggleQty,
                            proposedUnitPrice: hagglePrice,
                          });
                          if (!r.ok) notify(r.error ?? 'Error', 'err');
                          else {
                            notify(lang === 'vi' ? 'Đã gửi đề nghị trả giá!' : 'Offer sent!');
                            setHaggleListingId(null);
                          }
                        }}
                        className="ml-auto px-3.5 py-2 rounded-lg bg-cinnamon text-white font-bold"
                      >
                        {lang === 'vi' ? 'Gửi giá' : 'Send Offer'}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={snapshot.config.ingredients[l.ingredient].floorPrice}
                      max={Math.max(l.unitPrice * 1.5, snapshot.config.ingredients[l.ingredient].floorPrice + 2)}
                      step="0.5"
                      value={hagglePrice}
                      onChange={(e) => setHagglePrice(Number(e.target.value))}
                      className="w-full accent-[#8C532A]"
                      aria-label="Haggle unit price slider"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ==================== RESTAURANT COOKING ==================== */
function RestaurantCookingPanel({
  snapshot,
  team,
  counts,
  dispatch,
  lang,
  notify,
}: {
  snapshot: RoomSnapshot;
  team: TeamState;
  counts: Record<IngredientId, number>;
  dispatch: ActionDispatcher;
  lang: Language;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}) {
  const cookedThisRound = team.cookedDishes.filter((d) => d.round === snapshot.round);

  return (
    <div className="space-y-4">
      {cookedThisRound.length > 0 && (
        <div className="paper-card p-4 border-l-4 border-l-leaf space-y-2">
          <div className="font-extrabold text-sm text-leaf flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {lang === 'vi' ? 'Món đã nấu xong trong vòng này:' : 'Cooked Dishes Ready for Serving:'}
          </div>
          {cookedThisRound.map((c) => (
            <div key={c.cookedId} className="flex justify-between text-sm bg-paper px-3 py-2 rounded-lg border border-[#E2DACB]">
              <span className="font-bold">{t(DISHES[c.dishId].name, lang)}</span>
              <span className="font-mono text-xs text-cinnamon font-bold">
                {snapshot.config.costingMethod} COGS: ${c.cogs}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {DISH_ORDER.map((dishId) => {
          const dish = DISHES[dishId];
          const entries = Object.entries(dish.recipe) as Array<[IngredientId, number]>;
          const canCook = entries.every(([ingId, qty]) => counts[ingId] >= qty);
          return (
            <div key={dishId} className="paper-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-extrabold text-base text-ink">{t(dish.name, lang)}</h4>
                    <div className="text-[11px] text-muted">{t(dish.dietaryTags, lang)}</div>
                  </div>
                  <PriceTierBars bars={dish.tierBars} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entries.map(([ingId, qty]) => {
                    const ok = counts[ingId] >= qty;
                    return (
                      <span
                        key={ingId}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                          ok ? 'bg-leaf/15 border-leaf/30 text-leaf' : 'bg-brick/10 border-brick/25 text-brick'
                        }`}
                      >
                        {qty}× {t(snapshot.config.ingredients[ingId].name, lang)} ({counts[ingId]})
                      </span>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={!canCook}
                onClick={async () => {
                  const res = await dispatch('restaurant:cook_dish', { dishId });
                  if (!res.ok) notify(res.error ?? 'Error', 'err');
                  else notify(lang === 'vi' ? `Đã nấu ${dish.name.vi}!` : `Cooked ${dish.name.en}!`);
                }}
                className="w-full py-2.5 rounded-xl bg-indigo text-white text-sm font-extrabold disabled:opacity-35"
              >
                {canCook
                  ? lang === 'vi'
                    ? 'Nấu món này'
                    : 'Cook Dish'
                  : lang === 'vi'
                    ? 'Thiếu nguyên liệu'
                    : 'Missing Ingredients'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== RESTAURANT SERVING & PLATING ==================== */
function RestaurantServingPanel({
  snapshot,
  team,
  dispatch,
  lang,
  notify,
}: {
  snapshot: RoomSnapshot;
  team: TeamState;
  dispatch: ActionDispatcher;
  lang: Language;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}) {
  const cookedThisRound = team.cookedDishes.filter((d) => d.round === snapshot.round);
  const [selectedCookedId, setSelectedCookedId] = useState(cookedThisRound[0]?.cookedId ?? '');
  const [plating, setPlating] = useState<PlatingStyle>('harmonious');
  const currentDish = cookedThisRound.find((d) => d.cookedId === selectedCookedId) ?? cookedThisRound[0];
  const refPrice = currentDish
    ? Math.round(
        (Object.entries(DISHES[currentDish.dishId].recipe) as Array<[IngredientId, number]>).reduce(
          (sum, [i, q]) => sum + q * snapshot.config.ingredients[i].typicalPrice,
          0
        ) * snapshot.config.menuMarkup
      )
    : 15;
  const [askingPrice, setAskingPrice] = useState<number>(() => refPrice);

  if (cookedThisRound.length === 0) {
    return (
      <div className="paper-card p-6 text-center text-sm text-muted">
        {lang === 'vi'
          ? 'Đội bạn chưa nấu món nào trong giai đoạn Cooking vòng này.'
          : 'Your team did not cook a dish during Cooking this round.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="paper-card p-4 space-y-3">
        <h3 className="font-extrabold text-base flex items-center gap-1.5">
          <Utensils className="w-4 h-4 text-leaf" />
          {lang === 'vi' ? 'Chọn món, kiểu bày trí & giá bán menu' : 'Pick Plating Style & Menu Price'}
        </h3>

        {cookedThisRound.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {cookedThisRound.map((c) => (
              <button
                key={c.cookedId}
                type="button"
                onClick={() => {
                  setSelectedCookedId(c.cookedId);
                  setAskingPrice(Math.ceil(c.cogs * 1.6));
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                  currentDish?.cookedId === c.cookedId
                    ? 'bg-ink text-paper border-ink'
                    : 'bg-paper border-[#D8CFC0]'
                }`}
              >
                {t(DISHES[c.dishId].name, lang)} (COGS ${c.cogs})
              </button>
            ))}
          </div>
        )}

        {currentDish && (
          <div className="bg-paper px-3.5 py-2.5 rounded-xl border border-[#E2DACB] flex flex-wrap justify-between items-center gap-2 text-sm">
            <span className="font-bold">{t(DISHES[currentDish.dishId].name, lang)}</span>
            <div className="flex items-center gap-3 font-mono text-xs">
              <span className="text-cinnamon font-bold">COGS: ${currentDish.cogs}</span>
              <span className="text-indigo font-bold">
                {lang === 'vi' ? 'Giá tham chiếu:' : 'Ref Price:'} ${refPrice}
              </span>
            </div>
          </div>
        )}

        {/* 3 Sensory Plating Cards (exact booklet descriptions, NO hidden multipliers!) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(['rustic', 'harmonious', 'refined'] as PlatingStyle[]).map((style) => {
            const p = PLATINGS[style];
            const active = plating === style;
            return (
              <button
                key={style}
                type="button"
                onClick={() => setPlating(style)}
                className={`text-left p-3 rounded-xl border-2 transition-colors ${
                  active ? 'border-leaf bg-leaf/5' : 'border-[#E2DACB] bg-paper hover:border-leaf/40'
                }`}
              >
                <PlatingIllustration style={style} />
                <div className="font-extrabold text-sm mt-1.5 text-ink">{t(p.name, lang)}</div>
                <p className="text-xs text-muted mt-1 leading-snug">{t(p.description, lang)}</p>
              </button>
            );
          })}
        </div>

        {/* Asking Price Picker (Slider + Numeric Input) */}
        <div className="bg-paper p-3.5 rounded-xl border border-[#E2DACB] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-ink">{lang === 'vi' ? 'Giá bán trên thực đơn ($)' : 'Menu Asking Price ($)'}</div>
              {currentDish && (
                <div className="text-[11px] text-muted">
                  {lang === 'vi' ? 'Lợi nhuận dự kiến nếu khách mua:' : 'Projected margin if bought:'}{' '}
                  <strong className={askingPrice - currentDish.cogs >= 0 ? 'text-leaf' : 'text-brick'}>
                    ${Math.round((askingPrice - currentDish.cogs) * 100) / 100}
                  </strong>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAskingPrice((v) => Math.max(1, v - 1))}
                className="w-10 h-10 rounded-xl bg-card border border-[#D4CBB8] font-bold text-lg"
              >
                −
              </button>
              <input
                type="number"
                min="1"
                value={askingPrice}
                onChange={(e) => setAskingPrice(Number(e.target.value))}
                onBlur={() => setAskingPrice((v) => Math.max(1, Number.isFinite(v) ? v : refPrice))}
                className="w-20 py-2 rounded-xl border border-[#D4CBB8] bg-card font-mono text-xl font-extrabold text-center"
              />
              <button
                type="button"
                onClick={() => setAskingPrice((v) => v + 1)}
                className="w-10 h-10 rounded-xl bg-card border border-[#D4CBB8] font-bold text-lg"
              >
                +
              </button>
            </div>
          </div>
          <input
            type="range"
            min={1}
            max={Math.max(55, refPrice * 2)}
            step={1}
            value={Math.min(Math.max(1, askingPrice || 1), Math.max(55, refPrice * 2))}
            onChange={(e) => setAskingPrice(Number(e.target.value))}
            className="w-full accent-[#2D6A4F]"
            aria-label="Menu asking price slider"
          />
        </div>

        <button
          type="button"
          onClick={async () => {
            if (!currentDish) return;
            const res = await dispatch('restaurant:serve_dish', {
              cookedId: currentDish.cookedId,
              plating,
              askingPrice,
            });
            if (!res.ok) notify(res.error ?? 'Error', 'err');
            else notify(lang === 'vi' ? 'Đã dọn món lên bàn phục vụ!' : 'Dish served to the Diner!');
          }}
          className="w-full py-3.5 rounded-xl bg-leaf text-white font-extrabold text-base hover:brightness-110"
        >
          {currentDish?.served
            ? lang === 'vi'
              ? 'Cập nhật món đã phục vụ'
              : 'Update Served Dish'
            : lang === 'vi'
              ? 'Dọn món lên cho Thực khách'
              : 'Serve Dish to Diner'}
        </button>
      </div>
    </div>
  );
}

function RecipeReferenceStrip({
  snapshot,
  selectedDish,
  onSelectDish,
  lang,
}: {
  snapshot: RoomSnapshot;
  selectedDish?: DishId;
  onSelectDish?: (dishId: DishId) => void;
  lang: Language;
}) {
  return (
    <div className="paper-card p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold text-sm text-ink">
          {lang === 'vi' ? 'Thực đơn 7 món & Công thức nguyên liệu' : '7 Dishes & Exact Recipes'}
        </h4>
        {onSelectDish && (
          <span className="text-[11px] font-semibold text-indigo">
            {lang === 'vi' ? 'Bấm chọn món mục tiêu cho chợ B2B' : 'Tap to pin target dish for B2B'}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {DISH_ORDER.map((id) => {
          const d = DISHES[id];
          const isPicked = selectedDish === id;
          return (
            <button
              key={id}
              type="button"
              disabled={!onSelectDish}
              onClick={() => onSelectDish?.(id)}
              className={`text-left p-2.5 rounded-lg border transition-colors ${
                isPicked && onSelectDish
                  ? 'bg-indigo/10 border-indigo ring-1 ring-indigo'
                  : 'bg-paper border-[#E2DACB] hover:border-indigo/40'
              }`}
            >
              <div className="flex justify-between items-center font-bold text-ink mb-1">
                <span>
                  {t(d.name, lang)} {isPicked && onSelectDish ? '★' : ''}
                </span>
                <PriceTierBars bars={d.tierBars} />
              </div>
              <div className="text-muted">
                {(Object.entries(d.recipe) as Array<[IngredientId, number]>)
                  .map(([i, q]) => `${q}× ${t(snapshot.config.ingredients[i].name, lang)}`)
                  .join(' · ')}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RoundResultCard({
  snapshot,
  team,
  lang,
}: {
  snapshot: RoomSnapshot;
  team: TeamState;
  lang: Language;
}) {
  const latest = snapshot.roundHistory.find((r) => r.round === snapshot.round);
  if (!latest) {
    return (
      <div className="paper-card p-6 text-center text-sm text-muted">
        {lang === 'vi' ? 'Thực khách đang thưởng thức và chấm điểm...' : 'The Diner is tasting and deciding...'}
      </div>
    );
  }
  const myJudgement = latest.judgements.find((j) => j.teamId === team.id);
  const mySnap = latest.teamSnapshots.find((s) => s.teamId === team.id);
  const isDebrief = snapshot.phase === 'DEBRIEF';
  const roundEvent = snapshot.config.events[latest.eventId];
  const myRoundTrades = snapshot.trades.filter(
    (tr) => tr.round === latest.round && (tr.sellerTeamId === team.id || tr.restaurantTeamId === team.id)
  );
  const peerLeaderboard = [...latest.teamSnapshots]
    .filter((s) => s.role === team.role)
    .sort((a, b) => b.netWorth - a.netWorth);
  const myPeerRank = peerLeaderboard.findIndex((s) => s.teamId === team.id) + 1;

  // Personalized business takeaway tailored to this player's exact role & outcome this round
  const personalTakeaway = (() => {
    if (team.role === 'restaurant') {
      if (!myJudgement) {
        return lang === 'vi'
          ? 'Đội bạn chưa phục vụ đĩa món nào ở vòng này. Ở vòng sau hãy chốt đủ nguyên liệu trong pha Chợ B2B (ưu tiên món hợp khẩu vị thực khách) để không bị bỏ lỡ doanh thu.'
          : 'Your kitchen did not serve a dish this round. Lock in recipe ingredients earlier during B2B Market so you never miss revenue.';
      }
      if (myJudgement.outcome === 'not_for_me') {
        return lang === 'vi'
          ? 'Bài học Phân khúc Khách hàng (Pruitt & Grudin, 2003): Thực khách từ chối tuyệt đối (✕) vì món xung đột chế độ ăn/khẩu vị — giảm giá sâu đến đâu cũng bằng $0 doanh thu. Vòng tới hãy đọc kỹ manh mối Y tế & Khẩu vị trước khi mua nguyên liệu!'
          : 'Persona Segmentation Lesson (Pruitt & Grudin, 2003): When a dish clashes with a diner’s diet/taste (✕), no discount can save the sale. Check medical & taste clues before buying ingredients!';
      }
      if (myJudgement.outcome === 'too_expensive') {
        return lang === 'vi'
          ? `Bài học Mức sẵn lòng chi trả WTP (Breidert et al., 2006): Giá $${myJudgement.askingPrice} vượt quá ngưỡng bỏ đi so với giá trị cảm nhận $${myJudgement.effectiveWtp} của khách. Thà hạ giá gần WTP để có lãi dương còn hơn mất trắng tiền nguyên liệu ($${myJudgement.cogs}).`
          : `WTP Ceiling Lesson (Breidert et al., 2006): Asking $${myJudgement.askingPrice} crossed the walkaway threshold above the diner’s $${myJudgement.effectiveWtp} perceived value, turning COGS ($${myJudgement.cogs}) into a full loss.`;
      }
      if (myJudgement.overpriced) {
        return lang === 'vi'
          ? `Bài học Định giá vượt trần: Khách vẫn mua nhưng chỉ trả đúng trần $${myJudgement.paidPrice} (thấp hơn giá hỏi $${myJudgement.askingPrice}) và trừ điểm hài lòng mạnh. Chọn đúng kiểu bày trí hợp khách (hệ số hiện tại ${myJudgement.platingMultiplier.toFixed(2)}×) giúp nâng WTP hiệu dụng một cách tự nhiên.`
          : `Overpricing Penalty: The diner capped payment at $${myJudgement.paidPrice} (below your $${myJudgement.askingPrice} ask) and docked your rank. Matching plating style (current ${myJudgement.platingMultiplier.toFixed(2)}×) lifts effective WTP cleanly.`;
      }
      const leftOnTable = Math.max(0, myJudgement.effectiveWtp - myJudgement.paidPrice);
      return leftOnTable >= 4
        ? lang === 'vi'
          ? `Bài học Thặng dư tiêu dùng (Consumer Surplus): Bạn bán thành công và ghi điểm hài lòng cao, nhưng khách thực tế sẵn lòng trả tới $${myJudgement.effectiveWtp} — bạn còn khoảng trống ~$${leftOnTable} biên lợi nhuận có thể khai thác thêm ở vòng sau!`
          : `Consumer Surplus Insight: Great sale and satisfaction score, though this diner valued the plate up to $${myJudgement.effectiveWtp} — leaving ~$${leftOnTable} of potential margin on the table.`
        : lang === 'vi'
          ? `Định giá rất sắc bén! Giá $${myJudgement.askingPrice} bám sát mức sẵn lòng chi trả $${myJudgement.effectiveWtp} của thực khách với hệ số bày trí ${myJudgement.platingMultiplier.toFixed(2)}× (Michel et al., 2014).`
          : `Sharp pricing! Asking $${myJudgement.askingPrice} closely captured the diner’s $${myJudgement.effectiveWtp} effective WTP with a ${myJudgement.platingMultiplier.toFixed(2)}× plating effect (Michel et al., 2014).`;
    }
    // Seller personalized takeaway
    if (myRoundTrades.length === 0) {
      return lang === 'vi'
        ? 'Đội bạn chưa chốt đơn B2B nào vòng này. Hãy quan sát 4 manh mối Thực khách để đăng bán đúng nguyên liệu đang "hot" (VD: đậu hũ/cà chua khi gặp khách chay; bò/bún khi gặp khách mê bún bò) và chủ động gửi giá ngược khi thương lượng.'
        : 'No B2B deals closed this round. Read the 4 Diner clues to spotlight high-demand ingredients and counter-offer actively during haggling.';
    }
    return lang === 'vi'
      ? `Đội bạn chốt ${myRoundTrades.length} đơn B2B (doanh thu $${mySnap?.roundRevenue ?? 0}, lãi vòng $${mySnap?.roundProfit ?? 0}). Hãy so sánh xem khung "Mua X tặng Y" hay "Combo" thu hút Nhà hàng hơn dù giá thực trả bằng nhau (Tversky & Kahneman, 1981).`
      : `You closed ${myRoundTrades.length} B2B trade(s) ($${mySnap?.roundRevenue ?? 0} revenue, $${mySnap?.roundProfit ?? 0} round profit). Compare whether "Buy X, get Y free" or "Combo" pulled more buyers at the same effective price (Tversky & Kahneman, 1981).`;
  })();

  return (
    <div className="space-y-4">
      {/* 1. Restaurant Dish Verdict OR Seller B2B Round Scorecard */}
      {myJudgement && (
        <div
          className={`paper-card p-5 border-l-4 ${
            myJudgement.outcome === 'buys'
              ? 'border-l-leaf'
              : myJudgement.outcome === 'too_expensive'
                ? 'border-l-lantern'
                : 'border-l-brick'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-extrabold text-lg">
              {myJudgement.outcome === 'buys' && (lang === 'vi' ? '✓ Khách đã mua!' : '✓ Diner Bought Your Dish!')}
              {myJudgement.outcome === 'too_expensive' && (lang === 'vi' ? '! Quá đắt — Khách bỏ đi' : '! Too Expensive — Walked Away')}
              {myJudgement.outcome === 'not_for_me' && (lang === 'vi' ? '✕ Không hợp khẩu vị / chế độ ăn' : '✕ Not For Me — Refused')}
            </span>
            <span className="font-mono font-bold text-sm px-2.5 py-1 rounded-full bg-paper border border-[#D8CFC0]">
              Rank #{myJudgement.rank}
            </span>
          </div>
          <p className="text-sm text-ink mb-3">{t(myJudgement.feedback, lang)}</p>
          {isDebrief && myJudgement.baseWtp > 0 && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#DDD4C4] text-xs font-mono flex flex-wrap items-center justify-between gap-2">
              <span>
                Base WTP ${myJudgement.baseWtp} × Event {myJudgement.eventMultiplier.toFixed(2)} × Plating{' '}
                {myJudgement.platingMultiplier.toFixed(2)} = <strong>${myJudgement.effectiveWtp}</strong>
              </span>
              {myJudgement.overpriced && (
                <span className="px-2 py-0.5 rounded bg-brick/15 text-brick font-bold">overpriced</span>
              )}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 text-center bg-paper p-3 rounded-xl border border-[#E2DACB] font-mono">
            <div>
              <div className="text-xs text-muted">{lang === 'vi' ? 'Doanh thu' : 'Revenue'}</div>
              <div className="font-bold text-leaf">${myJudgement.revenue}</div>
            </div>
            <div>
              <div className="text-xs text-muted">
                {lang === 'vi' ? `Giá vốn (${snapshot.config.costingMethod})` : `COGS (${snapshot.config.costingMethod})`}
              </div>
              <div className="font-bold text-muted">${myJudgement.cogs}</div>
            </div>
            <div>
              <div className="text-xs text-muted">{lang === 'vi' ? 'Lợi nhuận' : 'Profit'}</div>
              <div className={`font-extrabold ${myJudgement.profit >= 0 ? 'text-leaf' : 'text-brick'}`}>
                ${myJudgement.profit}
              </div>
            </div>
          </div>
        </div>
      )}

      {team.role === 'seller' && mySnap && (
        <div className="paper-card p-5 border-l-4 border-l-cinnamon space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-base text-ink">
              {lang === 'vi' ? `Tổng kết bán hàng B2B — Vòng ${latest.round}` : `Seller B2B Scorecard — Round ${latest.round}`}
            </h3>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-cinnamon/15 text-cinnamon">
              {myRoundTrades.length} {lang === 'vi' ? 'đơn chốt' : 'deals'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center bg-paper p-3 rounded-xl border border-[#E2DACB] font-mono">
            <div>
              <div className="text-xs text-muted">{lang === 'vi' ? 'Doanh thu B2B' : 'B2B Revenue'}</div>
              <div className="font-bold text-leaf">${mySnap.roundRevenue}</div>
            </div>
            <div>
              <div className="text-xs text-muted">{lang === 'vi' ? 'Giá vốn kho' : 'Stock COGS'}</div>
              <div className="font-bold text-muted">${mySnap.roundCogs}</div>
            </div>
            <div>
              <div className="text-xs text-muted">{lang === 'vi' ? 'Lợi nhuận vòng' : 'Round Profit'}</div>
              <div className={`font-extrabold ${mySnap.roundProfit >= 0 ? 'text-leaf' : 'text-brick'}`}>
                ${mySnap.roundProfit}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Team Standing & Peer Leaderboard */}
      {mySnap && (
        <div className="paper-card p-4 space-y-3">
          <div className="flex justify-between items-center text-sm">
            <div>
              <div className="font-bold">
                {lang === 'vi'
                  ? `Xếp hạng đội bạn (#${myPeerRank}/${peerLeaderboard.length} phe ${team.role === 'seller' ? 'Tiểu thương' : 'Nhà hàng'})`
                  : `Your Standing (#${myPeerRank}/${peerLeaderboard.length} ${team.role}s)`}
              </div>
              <div className="text-xs text-muted">
                {lang === 'vi' ? 'Tiền mặt' : 'Cash'} ${mySnap.cash} + {lang === 'vi' ? 'Kho' : 'Stock'} ${mySnap.stockValue}
              </div>
            </div>
            <div className="font-mono text-xl font-extrabold text-indigo">${mySnap.netWorth}</div>
          </div>
          {isDebrief && peerLeaderboard.length > 1 && (
            <div className="pt-2 border-t border-[#E6DFD2] space-y-1">
              {peerLeaderboard.map((peer, idx) => (
                <div
                  key={peer.teamId}
                  className={`flex justify-between text-xs px-2.5 py-1.5 rounded-lg ${
                    peer.teamId === team.id ? 'bg-indigo/10 font-bold text-indigo' : 'bg-paper text-ink'
                  }`}
                >
                  <span>
                    #{idx + 1} {peer.name}
                  </span>
                  <span className="font-mono">${peer.netWorth}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. FULL PLAYER ECONOMICS & BUSINESS DEBRIEF (Unlocked for EVERY player in DEBRIEF!) */}
      {isDebrief && (
        <div className="space-y-4">
          {/* Personalized Actionable Business Takeaway */}
          <div className="science-box p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo">
              <BookOpen className="w-4 h-4" />
              {lang === 'vi'
                ? `Đánh giá & Bài học Kinh doanh dành riêng cho đội ${team.name}`
                : `Personalized Business Debrief for ${team.name}`}
            </div>
            <p className="text-sm text-ink leading-relaxed">{personalTakeaway}</p>
          </div>

          {/* Restaurant What-If COGS Comparison (FIFO vs WA vs LIFO) */}
          {team.role === 'restaurant' && myJudgement && (
            <div className="paper-card p-4 space-y-2.5">
              <div className="font-extrabold text-sm text-ink">
                {lang === 'vi'
                  ? 'Đối chiếu Kế toán Giá vốn đĩa ăn của bạn (FIFO vs Bình quân vs LIFO)'
                  : 'Your Dish’s What-If Inventory Costing (FIFO vs Weighted Avg vs LIFO)'}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">FIFO</div>
                  <div className="font-extrabold text-leaf text-sm mt-0.5">${myJudgement.whatIfProfit.FIFO}</div>
                </div>
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">{lang === 'vi' ? 'Bình quân' : 'Weighted Avg'}</div>
                  <div className="font-extrabold text-indigo text-sm mt-0.5">${myJudgement.whatIfProfit.WEIGHTED_AVERAGE}</div>
                </div>
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">LIFO</div>
                  <div className="font-extrabold text-brick text-sm mt-0.5">${myJudgement.whatIfProfit.LIFO}</div>
                </div>
              </div>
              <p className="text-xs text-muted leading-snug">
                {lang === 'vi'
                  ? 'Cùng 1 món, cùng giá bán nhưng lợi nhuận báo cáo có thể khác nhau khi giá nguyên liệu biến động giữa các vòng. Lưu ý: chuẩn IFRS IAS 2 (2003) và Thông tư 200/2014/TT-BTC của Việt Nam không cho phép dùng LIFO.'
                  : 'Same dish and sale price, yet reported profit shifts when input prices move across rounds. Note: IFRS IAS 2 (2003) and Vietnam Circular 200 (2014) prohibit LIFO.'}
              </p>
            </div>
          )}

          {/* Seller Framing A/B Market Insight */}
          {team.role === 'seller' && (
            <div className="paper-card p-4 space-y-2.5">
              <div className="font-extrabold text-sm text-ink">
                {lang === 'vi'
                  ? 'Thống kê Hiệu ứng Đóng khung (Framing A/B) toàn chợ vòng này'
                  : 'Market-Wide B2B Framing Results (This Round)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">Buy X get Y free</div>
                  <div className="font-extrabold text-cinnamon text-sm mt-0.5">
                    {latest.framingStats.free.trades}/{latest.framingStats.free.listings}
                  </div>
                </div>
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">Combo (X+Y for X)</div>
                  <div className="font-extrabold text-indigo text-sm mt-0.5">
                    {latest.framingStats.combo.trades}/{latest.framingStats.combo.listings}
                  </div>
                </div>
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">{lang === 'vi' ? 'Quà tặng kèm' : 'Free Gift'}</div>
                  <div className="font-extrabold text-leaf text-sm mt-0.5">
                    {latest.framingStats.free_gift.trades}/{latest.framingStats.free_gift.listings}
                  </div>
                </div>
                <div className="bg-paper p-2.5 rounded-xl border border-[#E2DACB]">
                  <div className="text-muted">{lang === 'vi' ? 'Giá thường' : 'Plain Price'}</div>
                  <div className="font-extrabold text-ink text-sm mt-0.5">
                    {latest.framingStats.none.trades}/{latest.framingStats.none.listings}
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted leading-snug">
                {lang === 'vi'
                  ? 'Tỷ số = Số đơn chốt / Số tin đăng. Theo Tversky & Kahneman (1981) và Thaler (1985), chữ "miễn phí" (free) thường tạo cảm giác hời mạnh hơn giảm giá tương đương.'
                  : 'Ratio = Trades Closed / Listings Posted. Per Tversky & Kahneman (1981) & Thaler (1985), framing a unit as "free" often outperforms mathematically identical discounts.'}
              </p>
            </div>
          )}

          {/* Supply & Demand Curve + Economic Lesson of This Round's Shock */}
          {roundEvent && (
            <div className="paper-card p-4 space-y-3">
              <div className="flex items-center gap-1.5 font-extrabold text-sm text-ink">
                <TrendingUp className="w-4 h-4 text-brick" />
                {lang === 'vi'
                  ? `Bài học Cung – Cầu vòng ${latest.round}: ${roundEvent.name.vi}`
                  : `Round ${latest.round} Supply & Demand Lesson: ${roundEvent.name.en}`}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <SupplyDemandSvg event={roundEvent} lang={lang} />
                <div className="space-y-2 text-xs text-ink leading-relaxed">
                  <p>{t(roundEvent.summary, lang)}</p>
                  <p className="text-muted">
                    {roundEvent.supplyShock && !roundEvent.demandShock
                      ? lang === 'vi'
                        ? 'Cú sốc chỉ tác động phía Cung (S → S1), còn mức sẵn lòng trả (WTP) của Thực khách không đổi — biên lợi nhuận phụ thuộc vào việc Seller hay Restaurant chịu phần chi phí tăng/giảm (Mankiw, 2021).'
                        : 'This shock moved Supply only (S → S1) while Diner WTP stayed fixed — profits depended on whether Sellers or Restaurants absorbed the cost shift (Mankiw, 2021).'
                      : !roundEvent.supplyShock && roundEvent.demandShock
                        ? lang === 'vi'
                          ? 'Cú sốc làm dịch chuyển phía Cầu (D → D1) trong khi giá sỉ Supplier đứng yên — đội nào nhận ra sự tăng/giảm WTP sớm sẽ định giá tối ưu nhất (Mankiw, 2021; Winer, 1986).'
                          : 'This shock shifted Demand (D → D1) with flat wholesale costs — teams who spotted the WTP shift early captured the surplus (Mankiw, 2021; Winer, 1986).'
                        : lang === 'vi'
                          ? 'Cú sốc kép đánh đồng thời cả Cung (S → S1) và Cầu (D → D1) — cần tính lại đồng thời chi phí đầu vào lẫn nhóm món phù hợp với khách!'
                          : 'A dual shock shifted both Supply (S → S1) and Demand (D → D1) at once — forcing teams to rethink both input costs and menu selection!'}
                  </p>
                </div>
              </div>
              <TryInClassSticky question={t(roundEvent.tryInClass, lang)} lang={lang} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== POST-GAME SURVEY (LIKERT 1-5) ==================== */
function PostGameSurvey({
  snapshot,
  team,
  playerName,
  dispatch,
  lang,
  notify,
}: {
  snapshot: RoomSnapshot;
  team: TeamState;
  playerName: string;
  dispatch: ActionDispatcher;
  lang: Language;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}) {
  const sellerChamp = [...snapshot.teams]
    .filter((tm) => tm.role === 'seller')
    .sort((a, b) => b.cash - a.cash)[0];
  const restChamp = [...snapshot.teams]
    .filter((tm) => tm.role === 'restaurant')
    .sort((a, b) => b.cash - a.cash)[0];
  const scoreMap = new Map<string, { name: string; sum: number; cnt: number }>();
  for (const r of snapshot.roundHistory) {
    for (const j of r.judgements) {
      const c = scoreMap.get(j.teamId) ?? { name: j.teamName, sum: 0, cnt: 0 };
      c.sum += j.satisfactionScore;
      c.cnt += 1;
      scoreMap.set(j.teamId, c);
    }
  }
  const dinersChoice = [...scoreMap.values()].sort((a, b) => b.sum / b.cnt - a.sum / a.cnt)[0];
  const [ratings, setRatings] = useState({
    wtp: 5,
    supplyDemand: 5,
    framing: 4,
    cogs: 4,
    experience: 5,
  });
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const questions: Array<{ key: keyof typeof ratings; label: { en: string; vi: string } }> = [
    { key: 'wtp', label: { en: '1. Understanding Willingness to Pay (WTP) & Diner Personas', vi: '1. Hiểu rõ Mức sẵn lòng chi trả (WTP) & phân tích thực khách' } },
    { key: 'supplyDemand', label: { en: '2. Understanding Supply & Demand Shocks', vi: '2. Hiểu tác động của Cú sốc Cung – Cầu' } },
    { key: 'framing', label: { en: '3. Seeing how Promotion Framing shifts buying choices', vi: '3. Nhận ra Hiệu ứng đóng khung (Framing) ảnh hưởng quyết định mua' } },
    { key: 'cogs', label: { en: '4. Understanding Inventory Costing (FIFO / WA / LIFO)', vi: '4. Hiểu kế toán giá vốn tồn kho (FIFO / Bình quân / LIFO)' } },
    { key: 'experience', label: { en: '5. Overall experiential learning experience', vi: '5. Đánh giá chung trải nghiệm học tập qua trò chơi' } },
  ];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await dispatch('player:submit_survey', {
      playerName,
      teamName: team.name,
      role: team.role,
      ratings,
      comment,
    });
    if (!res.ok) notify(res.error ?? 'Error', 'err');
    else setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="paper-card p-8 text-center space-y-2">
        <CheckCircle2 className="w-10 h-10 text-leaf mx-auto" />
        <h2 className="text-xl font-extrabold text-ink">
          {lang === 'vi' ? 'Cảm ơn bạn đã hoàn thành khảo sát!' : 'Thank you for your reflection!'}
        </h2>
        <p className="text-sm text-muted">
          {lang === 'vi'
            ? 'Phản hồi của bạn đã được đồng bộ trực tiếp lên bảng tổng kết của Giảng viên.'
            : 'Your response is now live on the Host’s classroom summary.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="paper-card p-4 border-2 border-lantern bg-[#FBF4DF] space-y-2">
        <div className="font-extrabold text-sm text-ink">
          {lang === 'vi' ? '🏆 Vinh danh chung cuộc' : '🏆 Final Market Champions'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="bg-card p-2.5 rounded-lg border border-[#DFD7C8]">
            <div className="text-brick font-bold">
              {lang === 'vi' ? 'Vô địch Tiểu thương' : 'Seller Champion'}
            </div>
            <div className="font-extrabold text-sm">{sellerChamp?.name ?? '—'}</div>
          </div>
          <div className="bg-card p-2.5 rounded-lg border border-[#DFD7C8]">
            <div className="text-indigo font-bold">
              {lang === 'vi' ? 'Vô địch Nhà hàng' : 'Restaurant Champion'}
            </div>
            <div className="font-extrabold text-sm">{restChamp?.name ?? '—'}</div>
          </div>
          <div className="bg-card p-2.5 rounded-lg border border-[#DFD7C8]">
            <div className="text-plum font-bold">
              {lang === 'vi' ? 'Thực khách yêu thích' : "Diner's Choice"}
            </div>
            <div className="font-extrabold text-sm">{dinersChoice?.name ?? '—'}</div>
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="paper-card p-5 space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-ink">
          {lang === 'vi' ? 'Khảo sát trải nghiệm sau trò chơi' : 'Post-Game Learning Survey'}
        </h2>
        <p className="text-xs text-muted">
          {lang === 'vi' ? 'Đánh giá theo thang Likert 1 (Rất ít) → 5 (Rất rõ ràng)' : 'Rate from 1 (Low) to 5 (Very High)'}
        </p>
      </div>

      {questions.map((q) => (
        <div key={q.key} className="space-y-1.5">
          <div className="text-sm font-semibold text-ink">{q.label[lang]}</div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setRatings({ ...ratings, [q.key]: val })}
                className={`py-2 rounded-xl font-mono font-bold text-sm border ${
                  ratings[q.key] === val
                    ? 'bg-indigo text-white border-indigo'
                    : 'bg-paper border-[#D8CFC0] text-ink'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>
      ))}

      <label className="block text-sm">
        <span className="font-semibold text-ink">
          {lang === 'vi' ? 'Nhận xét mở (Điều bạn nhớ nhất sau buổi chơi):' : 'Open Reflection (Biggest takeaway from the market):'}
        </span>
        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="mt-1.5 w-full p-3 rounded-xl border border-[#D4CBB8] bg-paper text-sm"
          placeholder={lang === 'vi' ? 'VD: Bất ngờ nhất khi chú Tâm thích hộp giấy hơn đĩa cao cấp...' : 'e.g. Surprised how Rustic plating beat Refined for Uncle Tâm...'}
        />
      </label>

      <button type="submit" className="w-full py-3.5 rounded-xl bg-brick text-white font-extrabold text-base">
        {lang === 'vi' ? 'Gửi khảo sát' : 'Submit Reflection'}
      </button>
    </form>
    </div>
  );
}
