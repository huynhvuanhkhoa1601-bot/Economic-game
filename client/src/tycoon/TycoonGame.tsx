import React, { useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  ChefHat,
  Download,
  FastForward,
  Globe,
  HelpCircle,
  Landmark,
  Megaphone,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Store,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { createDefaultConfig, DISHES, DISH_ORDER, INGREDIENT_ORDER, PLATINGS, PROMO_PRESETS } from '@shared/gameConfig';
import type { CostingMethod, DishId, IngredientId, PlatingStyle, PromoFrameType } from '@shared/types';
import { getStockSummary } from '@engine/lotBook';
import { calcPromoEffectivePrice } from '@engine/promo';
import { DinerAvatar, IngredientBadge, MarketEmblem, PlatingIllustration, SupplyDemandSvg } from '../components/MarketVisuals';
import { HowToPlayModal, ScienceDrawer } from '../components/SharedPanels';
import { TYCOON_ACHIEVEMENTS, TYCOON_MARKETING, TYCOON_UPGRADES } from './data';
import { getEffectiveWholesalePrices, getEstimatedDishCogs } from './simulation';
import type { Difficulty, TycoonRole } from './types';
import { useTycoonState } from './useTycoonState';

const BASE_CONFIG = createDefaultConfig();

type ActiveModal = 'upgrades' | 'marketing' | 'loans' | 'achievements' | 'new_game' | null;

export function TycoonGame({ onOpenMultiplayer }: { onOpenMultiplayer: () => void }) {
  const {
    state,
    isSimulating,
    simSpeed,
    setSimSpeed,
    simProgress,
    bubbles,
    daySummary,
    setDaySummary,
    updateState,
    buyIngredient,
    buyUpgrade,
    buyMarketing,
    borrowLoan,
    repayLoan,
    switchRole,
    startNewGame,
    exportSave,
    importSave,
    startDay,
  } = useTycoonState();

  const [modal, setModal] = useState<ActiveModal>(null);
  const [scienceOpen, setScienceOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [newDiff, setNewDiff] = useState<Difficulty>(state.difficulty);
  const [newRole, setNewRole] = useState<TycoonRole>(state.role);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lang = state.lang;
  const stock = getStockSummary(state.lots);
  const wholesalePrices = getEffectiveWholesalePrices(state);
  const activeEvent = BASE_CONFIG.events[state.currentEventId];
  const activeDiner = BASE_CONFIG.diners[state.currentDinerId];

  const estCogs = getEstimatedDishCogs(state);
  const dishMargin = Math.round((state.askingPrice - estCogs) * 100) / 100;
  const dishMarginPct = state.askingPrice > 0 ? Math.round((dishMargin / state.askingPrice) * 100) : 0;

  const isPack = state.promoType === 'free' || state.promoType === 'combo';
  const sellerEffectivePrice = isPack
    ? calcPromoEffectivePrice(state.sellerUnitPrice, state.promoBuy, state.promoGet)
    : state.sellerUnitPrice;
  const sellerCost = wholesalePrices[state.selectedIngredient];
  const sellerMargin = Math.round((sellerEffectivePrice - sellerCost) * 100) / 100;

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importSave(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="market-awning" />

      {/* TOP HEADER BAR */}
      <header className="max-w-7xl w-full mx-auto px-3 sm:px-4 pt-3 pb-2 space-y-2.5">
        <div className="paper-card p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <MarketEmblem size={40} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-ink leading-none">
                  {lang === 'vi' ? 'Chợ Việt Tycoon' : 'Market Frenzy Tycoon'}
                </h1>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brick/10 text-brick">BUMA 2026</span>
              </div>
              <div className="text-xs text-muted mt-0.5">
                {lang === 'vi' ? `Ngày ${state.day}` : `Day ${state.day}`} · {activeEvent.name[lang]}
              </div>
            </div>
          </div>

          {/* Key Stats Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <div className="px-2.5 py-1.5 rounded-xl bg-paper border border-[#DDD4C4]">
              <span className="text-muted mr-1">{lang === 'vi' ? 'Tiền:' : 'Cash:'}</span>
              <strong className="text-leaf text-sm">${state.cash.toFixed(2)}</strong>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-paper border border-[#DDD4C4]">
              <span className="text-muted mr-1">{lang === 'vi' ? 'Nợ:' : 'Debt:'}</span>
              <strong className={state.debt > 0 ? 'text-brick' : 'text-ink'}>${state.debt.toFixed(2)}</strong>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-paper border border-[#DDD4C4] inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-lantern fill-lantern" />
              <strong>{state.reputation.toFixed(1)}</strong>
              <span className="text-muted">/5.0</span>
            </div>
            <select
              value={state.costingMethod}
              disabled={isSimulating}
              onChange={(e) => updateState((p) => ({ ...p, costingMethod: e.target.value as CostingMethod }))}
              className="px-2.5 py-1.5 rounded-xl bg-paper border border-[#DDD4C4] font-bold text-cinnamon"
              title="Inventory Costing Method"
            >
              <option value="FIFO">FIFO</option>
              <option value="WEIGHTED_AVERAGE">Weighted Avg</option>
              <option value="LIFO">LIFO</option>
            </select>
          </div>

          {/* Role Switcher (Restaurant <-> Seller) + Language */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-paper p-1 border border-[#D4CBB8]">
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => switchRole('restaurant')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 ${
                  state.role === 'restaurant' ? 'bg-indigo text-white' : 'text-ink'
                }`}
              >
                <ChefHat className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Nhà hàng' : 'Restaurant'}
              </button>
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => switchRole('seller')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 ${
                  state.role === 'seller' ? 'bg-cinnamon text-white' : 'text-ink'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Tiểu thương' : 'Seller'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => updateState((p) => ({ ...p, lang: p.lang === 'vi' ? 'en' : 'vi' }))}
              className="px-2.5 py-1.5 rounded-xl bg-ink text-paper text-xs font-bold inline-flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'VI' : 'EN'}
            </button>
          </div>
        </div>

        {/* Quick-Action Modal Bar */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button type="button" onClick={() => setModal('upgrades')} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 hover:border-brick">
            <Sparkles className="w-3.5 h-3.5 text-lantern" />
            {lang === 'vi' ? 'Nâng cấp' : 'Upgrades'} ({state.ownedUpgrades.length}/{TYCOON_UPGRADES.length})
          </button>
          <button type="button" onClick={() => setModal('marketing')} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 hover:border-brick">
            <Megaphone className="w-3.5 h-3.5 text-cinnamon" />
            Marketing
          </button>
          <button type="button" onClick={() => setModal('loans')} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 hover:border-brick">
            <Landmark className="w-3.5 h-3.5 text-indigo" />
            {lang === 'vi' ? 'Vay vốn' : 'Loans'}
          </button>
          <button type="button" onClick={() => setModal('achievements')} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 hover:border-brick">
            <Award className="w-3.5 h-3.5 text-leaf" />
            {lang === 'vi' ? 'Thành tích' : 'Achievements'} ({state.unlockedAchievements.length}/{TYCOON_ACHIEVEMENTS.length})
          </button>
          <button type="button" onClick={() => setScienceOpen(true)} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 text-indigo">
            <BookOpen className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Khoa học (15 APA)' : 'Science (15 APA)'}
          </button>
          <button type="button" onClick={() => setGuideOpen(true)} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 text-brick">
            <HelpCircle className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Hướng dẫn' : 'Guide'}
          </button>
          <button type="button" onClick={exportSave} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Xuất JSON' : 'Export'}
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1">
            <Upload className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Nhập JSON' : 'Import'}
          </button>
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          <button type="button" onClick={onOpenMultiplayer} className="px-3 py-1.5 rounded-xl paper-card font-bold inline-flex items-center gap-1 text-leaf">
            <Users className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Chế độ Lớp học' : 'Classroom Mode'}
          </button>
          <button
            type="button"
            onClick={() => setModal('new_game')}
            className="ml-auto px-3 py-1.5 rounded-xl bg-brick text-white font-bold inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Chơi mới' : 'New Game'}
          </button>
        </div>
      </header>

      {/* 3-COLUMN LEMONADE-TYCOON STYLE WORKSPACE */}
      <main className="max-w-7xl w-full mx-auto px-3 sm:px-4 pb-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: OPERATIONS, RECIPE/LISTING & PRICING */}
        <section className="lg:col-span-4 paper-card p-4 space-y-4">
          {state.role === 'restaurant' ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-base text-ink">
                  {lang === 'vi' ? '1. Chọn món & Bày trí' : '1. Dish & Plating'}
                </h2>
                <div className="flex gap-1">
                  {[0, 1, 2].map((idx) => {
                    const preset = state.restaurantPresets[idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (preset) {
                            updateState((p) => ({
                              ...p,
                              selectedDish: preset.dishId,
                              selectedPlating: preset.plating,
                              askingPrice: preset.askingPrice,
                            }));
                          } else {
                            updateState((p) => {
                              const next: typeof p.restaurantPresets = [...p.restaurantPresets] as typeof p.restaurantPresets;
                              next[idx] = { dishId: p.selectedDish, plating: p.selectedPlating, askingPrice: p.askingPrice };
                              return { ...p, restaurantPresets: next };
                            });
                          }
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                          preset ? 'bg-indigo/10 border-indigo/40 text-indigo' : 'bg-paper border-[#D4CBB8] text-muted'
                        }`}
                        title={preset ? 'Load preset' : 'Save current setup'}
                      >
                        {idx + 1} {preset ? '★' : '+'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <select
                value={state.selectedDish}
                disabled={isSimulating}
                onChange={(e) => updateState((p) => ({ ...p, selectedDish: e.target.value as DishId }))}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper font-bold text-sm"
              >
                {DISH_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {DISHES[id].name[lang]} ({DISHES[id].tier})
                  </option>
                ))}
              </select>

              {/* Recipe Ingredients Needed */}
              <div className="flex flex-wrap gap-1.5">
                {(Object.entries(DISHES[state.selectedDish].recipe) as Array<[IngredientId, number]>).map(([ingId, qty]) => {
                  const ok = stock[ingId] >= qty;
                  return (
                    <span
                      key={ingId}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold border ${
                        ok ? 'bg-leaf/15 border-leaf/30 text-leaf' : 'bg-brick/10 border-brick/25 text-brick'
                      }`}
                    >
                      {qty}× {BASE_CONFIG.ingredients[ingId].name[lang]} ({stock[ingId]})
                    </span>
                  );
                })}
              </div>

              {/* 3 Plating Styles */}
              <div className="grid grid-cols-3 gap-2">
                {(['rustic', 'harmonious', 'refined'] as PlatingStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    disabled={isSimulating}
                    onClick={() => updateState((p) => ({ ...p, selectedPlating: style }))}
                    className={`p-2 rounded-xl border text-center transition-colors ${
                      state.selectedPlating === style ? 'border-leaf bg-leaf/10' : 'border-[#E2DACB] bg-paper'
                    }`}
                  >
                    <PlatingIllustration style={style} />
                    <div className="text-[11px] font-bold mt-1">{PLATINGS[style].name[lang].split(' ')[0]}</div>
                  </button>
                ))}
              </div>

              {/* Pricing Slider */}
              <div className="pt-3 border-t border-[#E2DACB] space-y-2">
                <div className="flex justify-between items-center text-xs font-bold">
                  <span>{lang === 'vi' ? 'Giá bán thực đơn' : 'Menu Price'}</span>
                  <span className="font-mono text-muted">COGS: ${estCogs.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={45}
                  step={1}
                  disabled={isSimulating}
                  value={state.askingPrice}
                  onChange={(e) => updateState((p) => ({ ...p, askingPrice: Number(e.target.value) }))}
                  className="w-full accent-[#2D6A4F]"
                />
                <div className="text-center">
                  <div className="font-mono text-2xl font-extrabold text-ink">${state.askingPrice.toFixed(2)} / {lang === 'vi' ? 'đĩa' : 'dish'}</div>
                  <div className={`text-xs font-semibold ${dishMargin >= 0 ? 'text-leaf' : 'text-brick'}`}>
                    {lang === 'vi' ? 'Lợi nhuận dự kiến:' : 'Margin:'} ${dishMargin.toFixed(2)} ({dishMarginPct}%)
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-base text-ink">
                  {lang === 'vi' ? '1. Mặt hàng bán & Khuyến mãi' : '1. B2B Listing & Framing'}
                </h2>
                <div className="flex gap-1">
                  {[0, 1, 2].map((idx) => {
                    const preset = state.sellerPresets[idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (preset) {
                            updateState((p) => ({
                              ...p,
                              selectedIngredient: preset.ingredient,
                              sellerUnitPrice: preset.unitPrice,
                              promoType: preset.promoType,
                              promoBuy: preset.promoBuy,
                              promoGet: preset.promoGet,
                            }));
                          } else {
                            updateState((p) => {
                              const next: typeof p.sellerPresets = [...p.sellerPresets] as typeof p.sellerPresets;
                              next[idx] = {
                                ingredient: p.selectedIngredient,
                                unitPrice: p.sellerUnitPrice,
                                promoType: p.promoType,
                                promoBuy: p.promoBuy,
                                promoGet: p.promoGet,
                              };
                              return { ...p, sellerPresets: next };
                            });
                          }
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                          preset ? 'bg-cinnamon/15 border-cinnamon/40 text-cinnamon' : 'bg-paper border-[#D4CBB8] text-muted'
                        }`}
                      >
                        {idx + 1} {preset ? '★' : '+'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <select
                value={state.selectedIngredient}
                disabled={isSimulating}
                onChange={(e) => {
                  const ing = e.target.value as IngredientId;
                  updateState((p) => ({
                    ...p,
                    selectedIngredient: ing,
                    sellerUnitPrice: wholesalePrices[ing] + 1,
                  }));
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper font-bold text-sm"
              >
                {INGREDIENT_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {BASE_CONFIG.ingredients[id].name[lang]} ({stock[id]} {lang === 'vi' ? 'trong kho' : 'in stock'})
                  </option>
                ))}
              </select>

              {/* Framing Mode */}
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                {(
                  [
                    { id: 'none', label: lang === 'vi' ? 'Giá thường' : 'Plain' },
                    { id: 'free', label: lang === 'vi' ? 'Tặng miễn phí' : 'Get Free' },
                    { id: 'combo', label: 'Combo' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isSimulating}
                    onClick={() => updateState((p) => ({ ...p, promoType: m.id as PromoFrameType }))}
                    className={`py-2 rounded-xl font-bold border ${
                      state.promoType === m.id ? 'bg-cinnamon text-white border-cinnamon' : 'bg-paper border-[#D4CBB8]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {isPack && (
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {PROMO_PRESETS.map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => updateState((p) => ({ ...p, promoBuy: pr.buy, promoGet: pr.get }))}
                      className={`py-1.5 rounded-lg font-semibold border ${
                        state.promoBuy === pr.buy && state.promoGet === pr.get
                          ? 'bg-ink text-paper border-ink'
                          : 'bg-paper border-[#D4CBB8]'
                      }`}
                    >
                      Buy {pr.buy} get {pr.get} ({pr.effectivePct}%)
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[#E2DACB] space-y-2">
                <div className="flex justify-between items-center text-xs font-bold">
                  <span>{lang === 'vi' ? 'Đơn giá bán B2B' : 'Unit List Price'}</span>
                  <span className="font-mono text-muted">
                    {lang === 'vi' ? 'Giá sỉ:' : 'Wholesale:'} ${sellerCost.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={BASE_CONFIG.ingredients[state.selectedIngredient].floorPrice}
                  max={10}
                  step={0.5}
                  disabled={isSimulating}
                  value={state.sellerUnitPrice}
                  onChange={(e) => updateState((p) => ({ ...p, sellerUnitPrice: Number(e.target.value) }))}
                  className="w-full accent-[#8C532A]"
                />
                <div className="text-center">
                  <div className="font-mono text-2xl font-extrabold text-ink">${state.sellerUnitPrice.toFixed(2)} / u</div>
                  <div className={`text-xs font-semibold ${sellerMargin >= 0 ? 'text-leaf' : 'text-brick'}`}>
                    {lang === 'vi' ? 'Giá thực:' : 'Effective:'} ${sellerEffectivePrice.toFixed(2)} ·{' '}
                    {lang === 'vi' ? 'Lãi:' : 'Margin:'} ${sellerMargin.toFixed(2)}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        {/* CENTER COLUMN: INVENTORY & SUPPLIER SHOP + FORECAST & GOAL */}
        <section className="lg:col-span-4 paper-card p-4 space-y-4">
          <h2 className="font-extrabold text-base text-ink">
            {lang === 'vi' ? '2. Kho hàng & Nhập sỉ Supplier' : '2. Inventory & Supplier Shop'}
          </h2>

          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {INGREDIENT_ORDER.map((id) => {
              const price = wholesalePrices[id];
              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-paper border border-[#E2DACB] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <IngredientBadge id={id} size="sm" />
                    <div className="min-w-0">
                      <div className="font-bold truncate">{BASE_CONFIG.ingredients[id].name[lang]}</div>
                      <div className="font-mono text-[11px] text-muted">
                        {lang === 'vi' ? 'Kho:' : 'Stock:'} <strong className="text-ink">{stock[id]}</strong> · ${price.toFixed(2)}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isSimulating || state.cash < price}
                      onClick={() => buyIngredient(id, 1)}
                      className="px-2 py-1 rounded-lg bg-lantern text-ink font-bold disabled:opacity-35"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      disabled={isSimulating || state.cash < price * 5}
                      onClick={() => buyIngredient(id, 5)}
                      className="px-2 py-1 rounded-lg bg-ink text-paper font-bold disabled:opacity-35"
                    >
                      +5
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Forecast & Diner Clue */}
          <div className="bg-[#F5EFE2] p-3 rounded-xl border border-dashed border-[#CBBFA9] space-y-2 text-xs">
            <div className="font-extrabold text-cinnamon">
              {lang === 'vi' ? 'Dự báo & Thực khách hôm nay' : 'Today’s Forecast & Featured Diner'}
            </div>
            <div className="flex items-center gap-2.5">
              <DinerAvatar id={state.currentDinerId} size="sm" />
              <div>
                <div className="font-bold text-ink">{activeDiner.name[lang]}</div>
                <div className="text-muted">{activeDiner.clues.medicalNote[lang]}</div>
              </div>
            </div>
            <div className="text-ink leading-snug">{activeEvent.summary[lang]}</div>
          </div>

          {/* Today's Goal */}
          <div className="bg-leaf/10 border border-leaf/30 p-3 rounded-xl text-xs">
            <div className="font-extrabold text-leaf">
              🎯 {lang === 'vi' ? 'Mục tiêu hôm nay' : 'Today’s Goal'}
            </div>
            <div className="font-bold text-ink mt-0.5">{state.dailyGoal.description[lang]}</div>
            <div className="text-muted mt-0.5">
              {lang === 'vi' ? 'Thưởng:' : 'Reward:'} +${state.dailyGoal.rewardCash} · +{state.dailyGoal.rewardRep}★
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: LIVE STAND VIEW & START DAY */}
        <section className="lg:col-span-4 paper-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            {editingName ? (
              <input
                autoFocus
                value={state.standName}
                onChange={(e) => updateState((p) => ({ ...p, standName: e.target.value }))}
                onBlur={() => setEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
                className="px-2.5 py-1 rounded-lg border border-[#D4CBB8] bg-paper font-extrabold text-base flex-1"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="font-extrabold text-lg text-ink inline-flex items-center gap-1.5 hover:text-brick"
              >
                <span>{state.standName}</span>
                <Pencil className="w-3.5 h-3.5 text-muted" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setSimSpeed((s) => (s === 1 ? 2 : 1))}
              className="px-2.5 py-1 rounded-lg bg-paper border border-[#D4CBB8] font-mono text-xs font-bold inline-flex items-center gap-1"
            >
              <FastForward className="w-3.5 h-3.5 text-brick" />
              {simSpeed}x
            </button>
          </div>

          {/* Animated Stand Canvas */}
          <div className="rounded-2xl border-2 border-dashed border-[#D99B26]/60 bg-gradient-to-b from-[#FCF5DC] to-[#F6E9BA] p-4 min-h-[220px] flex flex-col justify-between">
            {isSimulating ? (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-cinnamon">
                    <span>{lang === 'vi' ? 'Đang mở quán đón khách...' : 'Selling in progress...'}</span>
                    <span className="font-mono">{simProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-white/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-leaf transition-all duration-200"
                      style={{ width: `${simProgress}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 my-3">
                  {bubbles.slice(0, 4).map((b) => (
                    <div
                      key={b.id}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex justify-between items-center shadow-sm ${
                        b.outcome === 'buy'
                          ? 'bg-white text-ink border border-leaf/40'
                          : 'bg-white/80 text-muted border border-brick/25'
                      }`}
                    >
                      <span>
                        <strong>{b.name}:</strong> {b.reaction}
                      </span>
                      {b.amount > 0 && <span className="font-mono font-extrabold text-leaf">+${b.amount}</span>}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-2">
                <div className="text-4xl">{state.role === 'restaurant' ? '🍜' : '🧺'}</div>
                <div className="font-extrabold text-sm text-ink">
                  {lang === 'vi' ? 'Sẵn sàng mở cửa ngày mới!' : 'Ready for a new market day!'}
                </div>
                <p className="text-xs text-muted max-w-[240px]">
                  {lang === 'vi'
                    ? 'Nhập nguyên liệu ở cột giữa, chỉnh giá bên trái rồi bấm Bắt đầu ngày.'
                    : 'Buy ingredients in the center, set your price on the left, then click Start Day.'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isSimulating}
            onClick={startDay}
            className="w-full py-3.5 rounded-xl bg-leaf text-white font-extrabold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-50 shadow-sm"
          >
            <Play className="w-5 h-5" />
            {isSimulating
              ? lang === 'vi'
                ? 'Đang bán hàng...'
                : 'Simulating...'
              : lang === 'vi'
                ? `Bắt đầu Ngày ${state.day}`
                : `Start Day ${state.day}`}
          </button>

          <div className="text-xs text-muted space-y-0.5">
            <div>
              {state.activeMarketing
                ? `📣 Marketing: +${Math.round(state.activeMarketing.trafficBoost * 100)}% (${state.activeMarketing.daysLeft}d left)`
                : lang === 'vi'
                  ? 'Chưa có chiến dịch Marketing'
                  : 'No active marketing'}
            </div>
            <div>
              {lang === 'vi' ? 'Tổng đã bán:' : 'Lifetime sold:'} <strong className="font-mono">{state.totalUnitsSold}</strong> ·{' '}
              <strong className="font-mono">${state.totalRevenue.toFixed(2)}</strong>
            </div>
          </div>
        </section>
      </main>

      {/* DAY-END SUMMARY MODAL */}
      {daySummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg bg-paper rounded-2xl overflow-hidden shadow-2xl border border-[#D4CBB8]">
            <div className="market-awning" />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-ink">
                  📊 {lang === 'vi' ? `Tổng kết Ngày ${daySummary.day}` : `Day ${daySummary.day} Summary`}
                </h2>
                <span
                  className={`px-3 py-1 rounded-xl font-mono font-extrabold text-base ${
                    daySummary.netProfit >= 0 ? 'bg-leaf/15 text-leaf' : 'bg-brick/15 text-brick'
                  }`}
                >
                  {daySummary.netProfit >= 0 ? `+$${daySummary.netProfit.toFixed(2)}` : `-$${Math.abs(daySummary.netProfit).toFixed(2)}`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center bg-card p-3 rounded-xl border border-[#E2DACB] font-mono text-xs">
                <div>
                  <div className="text-muted">{lang === 'vi' ? 'Đã bán' : 'Sold'}</div>
                  <div className="text-base font-extrabold text-ink">{daySummary.unitsSold}/{daySummary.walkedBy}</div>
                </div>
                <div>
                  <div className="text-muted">{lang === 'vi' ? 'Doanh thu' : 'Revenue'}</div>
                  <div className="text-base font-extrabold text-leaf">${daySummary.revenue.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-muted">COGS ({state.costingMethod})</div>
                  <div className="text-base font-extrabold text-brick">${daySummary.cogs.toFixed(2)}</div>
                </div>
              </div>

              {/* What-If COGS Comparison */}
              <div className="bg-card p-3 rounded-xl border border-[#E2DACB] text-xs space-y-1.5">
                <div className="font-bold text-ink">
                  {lang === 'vi' ? 'So sánh Giá vốn What-If (FIFO / Bình quân / LIFO):' : 'What-If Inventory Costing:'}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono">
                  <div className="bg-paper p-1.5 rounded">FIFO: ${daySummary.whatIfCogs.FIFO.toFixed(2)}</div>
                  <div className="bg-paper p-1.5 rounded">WA: ${daySummary.whatIfCogs.WEIGHTED_AVERAGE.toFixed(2)}</div>
                  <div className="bg-paper p-1.5 rounded">LIFO: ${daySummary.whatIfCogs.LIFO.toFixed(2)}</div>
                </div>
              </div>

              {/* Supply & Demand mini chart */}
              <div className="bg-card p-3 rounded-xl border border-[#E2DACB] flex items-center gap-3">
                <div className="w-32 shrink-0">
                  <SupplyDemandSvg event={BASE_CONFIG.events[daySummary.eventId]} lang={lang} />
                </div>
                <div className="text-xs space-y-1">
                  <div className="font-bold text-cinnamon">{BASE_CONFIG.events[daySummary.eventId].name[lang]}</div>
                  <p className="text-muted">{daySummary.topFeedback}</p>
                  <div className={daySummary.goalCompleted ? 'text-leaf font-bold' : 'text-muted'}>
                    {daySummary.goalCompleted
                      ? `🎯 ${lang === 'vi' ? 'Đạt mục tiêu hôm nay!' : 'Goal Completed!'} (+$${daySummary.goalRewardCash})`
                      : `🎯 ${lang === 'vi' ? 'Chưa đạt mục tiêu ngày' : 'Goal missed'}`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDaySummary(null)}
                className="w-full py-3 rounded-xl bg-ink text-paper font-extrabold text-sm"
              >
                {lang === 'vi' ? `Tiếp tục sang Ngày ${state.day}` : `Continue to Day ${state.day}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROGRESSION MODALS */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg bg-paper rounded-2xl overflow-hidden shadow-2xl border border-[#D4CBB8]">
            <div className="market-awning" />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-ink capitalize">{modal.replace('_', ' ')}</h2>
                <button type="button" onClick={() => setModal(null)} className="p-1 rounded-lg hover:bg-black/5">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {modal === 'upgrades' && (
                <div className="space-y-2.5">
                  {TYCOON_UPGRADES.map((u) => {
                    const owned = state.ownedUpgrades.includes(u.id);
                    return (
                      <div key={u.id} className="paper-card p-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-sm">{u.name[lang]}</div>
                          <div className="text-xs text-muted">{u.description[lang]}</div>
                        </div>
                        <button
                          type="button"
                          disabled={owned || state.cash < u.cost}
                          onClick={() => buyUpgrade(u.id)}
                          className="px-3 py-2 rounded-xl bg-leaf text-white text-xs font-bold disabled:opacity-40 shrink-0"
                        >
                          {owned ? (lang === 'vi' ? 'Đã sở hữu' : 'Owned') : `$${u.cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {modal === 'marketing' && (
                <div className="space-y-2.5">
                  {TYCOON_MARKETING.map((m) => (
                    <div key={m.id} className="paper-card p-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm">{m.name[lang]}</div>
                        <div className="text-xs text-muted">{m.description[lang]}</div>
                      </div>
                      <button
                        type="button"
                        disabled={state.cash < m.cost}
                        onClick={() => buyMarketing(m.id)}
                        className="px-3 py-2 rounded-xl bg-cinnamon text-white text-xs font-bold disabled:opacity-40 shrink-0"
                      >
                        ${m.cost}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {modal === 'loans' && (
                <div className="space-y-3 text-sm">
                  <div className="paper-card p-3 flex justify-between">
                    <span>{lang === 'vi' ? 'Nợ hiện tại (lãi 5%/ngày):' : 'Current Debt (5%/day):'}</span>
                    <strong className="font-mono text-brick">${state.debt.toFixed(2)}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => borrowLoan(15)} className="py-2.5 rounded-xl bg-indigo text-white font-bold text-xs">
                      {lang === 'vi' ? 'Vay +$15' : 'Borrow +$15'}
                    </button>
                    <button type="button" onClick={() => borrowLoan(30)} className="py-2.5 rounded-xl bg-indigo text-white font-bold text-xs">
                      {lang === 'vi' ? 'Vay +$30' : 'Borrow +$30'}
                    </button>
                    <button
                      type="button"
                      disabled={state.debt <= 0 || state.cash <= 0}
                      onClick={() => repayLoan(15)}
                      className="py-2.5 rounded-xl bg-leaf text-white font-bold text-xs disabled:opacity-40"
                    >
                      {lang === 'vi' ? 'Trả $15' : 'Repay $15'}
                    </button>
                    <button
                      type="button"
                      disabled={state.debt <= 0 || state.cash <= 0}
                      onClick={() => repayLoan(state.debt)}
                      className="py-2.5 rounded-xl bg-leaf text-white font-bold text-xs disabled:opacity-40"
                    >
                      {lang === 'vi' ? 'Trả hết nợ' : 'Repay All'}
                    </button>
                  </div>
                </div>
              )}

              {modal === 'achievements' && (
                <div className="space-y-2">
                  {TYCOON_ACHIEVEMENTS.map((a) => {
                    const unlocked = state.unlockedAchievements.includes(a.id);
                    return (
                      <div
                        key={a.id}
                        className={`p-3 rounded-xl border text-xs flex justify-between items-center ${
                          unlocked ? 'bg-leaf/10 border-leaf/40' : 'bg-card border-[#E2DACB] opacity-65'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-sm">{a.name[lang]}</div>
                          <div className="text-muted">{a.description[lang]}</div>
                        </div>
                        <span className="font-mono font-bold text-leaf">+${a.rewardCash}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {modal === 'new_game' && (
                <div className="space-y-3 text-sm">
                  <div>
                    <div className="text-xs font-bold text-muted mb-1">{lang === 'vi' ? 'Chọn vai trò:' : 'Choose Role:'}</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['restaurant', 'seller'] as TycoonRole[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setNewRole(r)}
                          className={`py-2.5 rounded-xl font-bold border capitalize ${
                            newRole === r ? 'bg-indigo text-white border-indigo' : 'bg-card border-[#D4CBB8]'
                          }`}
                        >
                          {r === 'restaurant' ? (lang === 'vi' ? 'Nhà hàng' : 'Restaurant') : lang === 'vi' ? 'Tiểu thương' : 'Seller'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-muted mb-1">{lang === 'vi' ? 'Độ khó:' : 'Difficulty:'}</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setNewDiff(d)}
                          className={`py-2 rounded-xl font-bold border capitalize text-xs ${
                            newDiff === d ? 'bg-ink text-paper border-ink' : 'bg-card border-[#D4CBB8]'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      startNewGame(newRole, newDiff);
                      setModal(null);
                    }}
                    className="w-full py-3 rounded-xl bg-brick text-white font-extrabold text-sm"
                  >
                    {lang === 'vi' ? 'Bắt đầu ván mới' : 'Start New Game'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <HowToPlayModal open={guideOpen} onClose={() => setGuideOpen(false)} lang={lang} />
      <ScienceDrawer open={scienceOpen} onClose={() => setScienceOpen(false)} lang={lang} />
    </div>
  );
}
