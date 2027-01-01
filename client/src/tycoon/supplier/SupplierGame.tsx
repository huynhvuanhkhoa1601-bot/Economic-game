import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Landmark,
  Newspaper,
  Package,
  Play,
  RotateCcw,
  Star,
  Truck,
  Upload,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { SUPPLIER_ITEMS, SUPPLIER_UPGRADES } from './supplierData';
import { generateSupplierLesson } from './supplierLessons';
import { calcCounterAcceptanceChance, generateDailyMarket, generateDailyOrders } from './supplierMarket';
import type { B2BOrder, Receivable, SupplierDaySummary, SupplierItemId, SupplierState } from './types';

const SUPPLIER_SAVE_KEY = 'market_frenzy_supplier_save_v1';

function createInitialSupplierState(): SupplierState {
  const { prices, trends, news } = generateDailyMarket();
  return {
    businessName: 'Đầu mối Chợ Lớn',
    day: 1,
    cash: 120,
    debt: 0,
    reliability: 3.0,
    warehouseCapacity: 250,
    inventory: {
      lemons: { qty: 20, avgCost: 0.25, freshness: 100 },
      sugar: { qty: 30, avgCost: 0.12, freshness: 100 },
      ice: { qty: 25, avgCost: 0.05, freshness: 100 },
      cups: { qty: 40, avgCost: 0.06, freshness: 100 },
      seasonal_fruit: { qty: 10, avgCost: 0.40, freshness: 100 },
    },
    marketPrices: prices,
    priceTrends: trends,
    marketNews: news,
    orders: generateDailyOrders(prices, 3.0),
    contracts: [],
    receivables: [],
    ownedUpgrades: [],
  };
}

export function SupplierGame({
  onSwitchToRestaurant,
  onOpenMultiplayer,
}: {
  onSwitchToRestaurant: () => void;
  onOpenMultiplayer: () => void;
}) {
  const [state, setState] = useState<SupplierState>(() => {
    try {
      const raw = localStorage.getItem(SUPPLIER_SAVE_KEY);
      if (raw) return JSON.parse(raw) as SupplierState;
    } catch {
      // ignore
    }
    return createInitialSupplierState();
  });

  const [isDelivering, setIsDelivering] = useState(false);
  const [deliveryProgress, setDeliveryProgress] = useState(0);
  const [daySummary, setDaySummary] = useState<SupplierDaySummary | null>(null);
  const [modal, setModal] = useState<'upgrades' | 'loans' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SUPPLIER_SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const totalUsedCap = Object.values(state.inventory).reduce((s, v) => s + v.qty, 0);
  const totalPendingAR = state.receivables.reduce((s, r) => s + r.amount, 0);

  const buyBulk = (itemId: SupplierItemId, qty: number) => {
    const unitPrice = state.marketPrices[itemId];
    const cost = Math.round(unitPrice * qty * 100) / 100;
    if (state.cash < cost) return;
    if (totalUsedCap + qty > state.warehouseCapacity) return;

    setState((prev) => {
      const cur = prev.inventory[itemId];
      const newQty = cur.qty + qty;
      const newAvg = Math.round(((cur.qty * cur.avgCost + cost) / newQty) * 100) / 100;
      return {
        ...prev,
        cash: Math.round((prev.cash - cost) * 100) / 100,
        inventory: {
          ...prev.inventory,
          [itemId]: { qty: newQty, avgCost: newAvg, freshness: 100 },
        },
      };
    });
  };

  const updateOrderStatus = (orderId: string, status: B2BOrder['status'], counterPrice?: number) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status, counterPrice: counterPrice ?? o.counterPrice } : o
      ),
    }));
  };

  const startFulfillmentDay = () => {
    if (isDelivering) return;
    setIsDelivering(true);
    setDeliveryProgress(0);

    let tick = 0;
    const timer = setInterval(() => {
      tick += 1;
      setDeliveryProgress(tick * 20);
      if (tick >= 5) {
        clearInterval(timer);
        setIsDelivering(false);
        finalizeDay();
      }
    }, 800);
  };

  const finalizeDay = () => {
    const cashBefore = state.cash;
    const workingInv = { ...state.inventory };
    let revenueInvoiced = 0;
    let cashCollected = 0;
    let cogs = 0;
    let fulfilledCount = 0;
    let missedOutOfStock = 0;
    let missedRejected = 0;
    let counterRejectedCount = 0;
    const newReceivables = [...state.receivables];

    // Collect due receivables
    const remainingAR: Receivable[] = [];
    for (const r of newReceivables) {
      if (r.daysUntilDue <= 1) {
        cashCollected += r.amount;
      } else {
        remainingAR.push({ ...r, daysUntilDue: r.daysUntilDue - 1 });
      }
    }

    const acceptedOrders = state.orders.filter((o) => o.status === 'accepted');
    for (const ord of acceptedOrders) {
      // Check counter-offer acceptance
      if (ord.counterPrice > ord.offeredPrice) {
        const chance = calcCounterAcceptanceChance(ord.offeredPrice, ord.counterPrice, state.reliability);
        if (Math.random() * 100 > chance) {
          counterRejectedCount += 1;
          missedRejected += 1;
          continue;
        }
      }

      const stock = workingInv[ord.itemId];
      if (stock.qty < ord.quantity) {
        missedOutOfStock += 1;
        continue;
      }

      workingInv[ord.itemId] = { ...stock, qty: stock.qty - ord.quantity };
      const orderRev = Math.round(ord.counterPrice * ord.quantity * 100) / 100;
      const orderCogs = Math.round(stock.avgCost * ord.quantity * 100) / 100;
      revenueInvoiced += orderRev;
      cogs += orderCogs;
      fulfilledCount += 1;

      if (ord.paymentTerms === 'cash') {
        cashCollected += orderRev;
      } else {
        remainingAR.push({
          id: `ar-${ord.id}`,
          buyerName: ord.buyerName,
          amount: orderRev,
          daysUntilDue: 2,
        });
      }
    }

    // Overnight spoilage
    let spoilageLoss = 0;
    const spoilageMult = state.ownedUpgrades.includes('cold_room')
      ? 0.25
      : state.ownedUpgrades.includes('cooler')
        ? 0.6
        : 1.0;

    for (const item of SUPPLIER_ITEMS) {
      if (item.perishable && workingInv[item.id].qty > 0) {
        const lossQty = Math.floor(workingInv[item.id].qty * 0.15 * spoilageMult);
        if (lossQty > 0) {
          spoilageLoss += Math.round(lossQty * workingInv[item.id].avgCost * 100) / 100;
          workingInv[item.id] = {
            ...workingInv[item.id],
            qty: Math.max(0, workingInv[item.id].qty - lossQty),
            freshness: Math.max(30, workingInv[item.id].freshness - 20),
          };
        }
      }
    }

    const storageRent = 4;
    const interestPaid = state.debt > 0 ? Math.round(state.debt * 0.05 * 100) / 100 : 0;
    const netProfit = Math.round((revenueInvoiced - cogs - spoilageLoss - storageRent - interestPaid) * 100) / 100;
    const cashAfter = Math.round((cashBefore + cashCollected - storageRent - interestPaid) * 100) / 100;
    const relDelta = fulfilledCount * 0.05 - missedOutOfStock * 0.15;
    const nextRel = Math.max(0.5, Math.min(5.0, Math.round((state.reliability + relDelta) * 100) / 100));

    const { prices, trends, news } = generateDailyMarket();
    const nextOrders = generateDailyOrders(prices, nextRel);

    setDaySummary({
      day: state.day,
      businessName: state.businessName,
      marketCondition: state.marketNews,
      ordersReceived: state.orders.length,
      ordersAccepted: acceptedOrders.length,
      ordersFulfilled: fulfilledCount,
      onTimePct: acceptedOrders.length > 0 ? Math.round((fulfilledCount / acceptedOrders.length) * 100) : 100,
      warehouseUtilPct: Math.round((totalUsedCap / state.warehouseCapacity) * 100),
      reliabilityDelta: Math.round(relDelta * 100) / 100,
      missedOutOfStock,
      missedRejected,
      revenueInvoiced: Math.round(revenueInvoiced * 100) / 100,
      cogs: Math.round(cogs * 100) / 100,
      spoilageLoss: Math.round(spoilageLoss * 100) / 100,
      storageRent,
      interestPaid,
      netProfit,
      cashBefore,
      cashAfter,
      pendingAR: remainingAR.reduce((s, r) => s + r.amount, 0),
      counterRejectedCount,
      contractDefaulted: false,
    });

    setState((prev) => ({
      ...prev,
      day: prev.day + 1,
      cash: Math.max(0, cashAfter),
      reliability: nextRel,
      inventory: workingInv,
      marketPrices: prices,
      priceTrends: trends,
      marketNews: news,
      orders: nextOrders,
      receivables: remainingAR,
    }));
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `market-supplier-day-${state.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as SupplierState;
        if (parsed.businessName && parsed.inventory) setState(parsed);
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#FFFBEB] text-ink pb-10">
      {/* TOP HEADER BAR */}
      <header className="sticky top-0 z-30 bg-[#FFFBEB]/95 backdrop-blur-xs border-b-2 border-amber-300 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-400 text-ink font-extrabold">
              🚚 Tiểu Thương Đầu Mối · Ngày {state.day}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-mono font-extrabold">
              💵 ${state.cash.toFixed(2)}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-mono font-bold">
              Nợ: ${state.debt.toFixed(2)}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {state.reliability.toFixed(1)} / 5.0
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-amber-300 font-bold flex items-center gap-1">
              <Warehouse className="w-3.5 h-3.5 text-amber-700" /> {totalUsedCap}/{state.warehouseCapacity}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              onClick={() => setModal('upgrades')}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 font-bold hover:bg-amber-50"
            >
              Nâng cấp kho
            </button>
            <button
              onClick={() => setModal('loans')}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 font-bold hover:bg-amber-50 flex items-center gap-1"
            >
              <Landmark className="w-3.5 h-3.5" /> Vay vốn
            </button>
            <button
              onClick={exportJson}
              className="p-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-50"
              title="Export JSON"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-50"
              title="Import JSON"
            >
              <Upload className="w-4 h-4" />
            </button>
            <input ref={fileInputRef} type="file" accept=".json" onChange={importJson} className="hidden" />
            <button
              onClick={onSwitchToRestaurant}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
            >
              Đổi sang Nhà hàng
            </button>
            <button
              onClick={onOpenMultiplayer}
              className="px-2.5 py-1.5 rounded-lg bg-ink text-white font-bold flex items-center gap-1"
            >
              <Users className="w-3.5 h-3.5" /> Lớp học
            </button>
            <button
              onClick={() => setState(createInitialSupplierState())}
              className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"
              title="Chơi lại từ đầu"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 3-COLUMN LAYOUT */}
      <main className="max-w-7xl mx-auto px-4 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT COLUMN: FARM SOURCING & INVENTORY */}
        <section className="lg:col-span-4 bg-white border-2 border-dashed border-amber-300 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm uppercase tracking-wider text-ink flex items-center gap-1.5">
              <Package className="w-4 h-4 text-amber-600" /> Chợ Đầu Mối & Kho Hàng
            </h2>
          </div>

          <div className="space-y-2">
            {SUPPLIER_ITEMS.map((item) => {
              const price = state.marketPrices[item.id];
              const trend = state.priceTrends[item.id];
              const stock = state.inventory[item.id];
              return (
                <div key={item.id} className="bg-[#FFFBEB] border border-amber-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-ink">
                      {item.emoji} {item.nameVi}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="font-bold">${price.toFixed(2)}</span>
                      {trend !== 0 && (
                        <span
                          className={`flex items-center text-[10px] font-bold ${
                            trend > 0 ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {trend > 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                          {Math.abs(trend)}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>
                      Tồn: <strong className="text-ink">{stock.qty}</strong> · TB ${stock.avgCost.toFixed(2)}
                    </span>
                    {item.perishable && (
                      <span className="text-amber-700 font-semibold">Độ tươi: {stock.freshness}%</span>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    {[25, 100, 250].map((q) => (
                      <button
                        key={q}
                        onClick={() => buyBulk(item.id, q)}
                        disabled={state.cash < price * q || totalUsedCap + q > state.warehouseCapacity}
                        className="flex-1 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 disabled:opacity-40 text-ink font-extrabold text-[11px]"
                      >
                        +{q}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* CENTER COLUMN: B2B ORDER BOARD & LIVE FULFILLMENT */}
        <section className="lg:col-span-5 bg-white border-2 border-dashed border-amber-300 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm uppercase tracking-wider text-ink flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-emerald-600" /> Đơn Hàng B2B Hôm Nay
            </h2>
            <span className="text-xs font-bold text-muted">{state.orders.length} đơn</span>
          </div>

          <div className="space-y-2.5">
            {state.orders.map((ord) => {
              const item = SUPPLIER_ITEMS.find((i) => i.id === ord.itemId)!;
              const chance = calcCounterAcceptanceChance(ord.offeredPrice, ord.counterPrice, state.reliability);
              return (
                <div
                  key={ord.id}
                  className={`border rounded-xl p-3 space-y-2 text-xs ${
                    ord.status === 'accepted'
                      ? 'bg-emerald-50 border-emerald-400'
                      : ord.status === 'declined'
                        ? 'bg-gray-100 border-gray-300 opacity-60'
                        : 'bg-[#FFFBEB] border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-extrabold text-sm text-ink">{ord.buyerName}</span>
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-white border border-amber-200 text-[10px] font-bold uppercase">
                        {ord.paymentTerms === 'cash' ? 'Trả ngay' : 'Net-2 (Nợ 2 ngày)'}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-emerald-700">
                      ${ord.counterPrice.toFixed(2)}/đv
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-muted">
                    <span>
                      Cần: <strong className="text-ink">{ord.quantity}</strong> {item.emoji} {item.nameVi}
                    </span>
                    <span>
                      Tổng: <strong className="text-ink">${(ord.quantity * ord.counterPrice).toFixed(2)}</strong>
                    </span>
                  </div>

                  {ord.status === 'pending' && (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-muted shrink-0">Mặc cả:</span>
                        <input
                          type="range"
                          min={ord.offeredPrice}
                          max={Math.round(ord.offeredPrice * 1.5 * 100) / 100}
                          step={0.02}
                          value={ord.counterPrice}
                          onChange={(e) => updateOrderStatus(ord.id, 'pending', Number(e.target.value))}
                          className="flex-1 accent-amber-500"
                        />
                        <span className="text-[11px] font-mono font-bold text-amber-800">{chance}% nhận</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateOrderStatus(ord.id, 'accepted')}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Chốt đơn
                        </button>
                        <button
                          onClick={() => updateOrderStatus(ord.id, 'declined')}
                          className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold"
                        >
                          Từ chối
                        </button>
                      </div>
                    </>
                  )}
                  {ord.status === 'accepted' && (
                    <div className="text-emerald-700 font-bold">✓ Đã chốt — Sẵn sàng giao hàng</div>
                  )}
                </div>
              );
            })}
          </div>

          {isDelivering && (
            <div className="space-y-1">
              <div className="text-xs font-bold text-emerald-700">Đang điều xe giao hàng... {deliveryProgress}%</div>
              <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${deliveryProgress}%` }}
                />
              </div>
            </div>
          )}

          <button
            onClick={startFulfillmentDay}
            disabled={isDelivering}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md"
          >
            <Play className="w-4 h-4 fill-white" />
            {isDelivering ? 'Đang giao hàng...' : `Bắt đầu Giao Hàng (Ngày ${state.day})`}
          </button>
        </section>

        {/* RIGHT COLUMN: MARKET NEWS & CASHFLOW ALERTS */}
        <section className="lg:col-span-3 space-y-4">
          <div className="bg-white border-2 border-dashed border-amber-300 rounded-2xl p-4 space-y-2">
            <h2 className="font-extrabold text-sm uppercase tracking-wider text-ink flex items-center gap-1.5">
              <Newspaper className="w-4 h-4 text-amber-600" /> Tin Thị Trường
            </h2>
            <p className="text-xs text-ink bg-[#FFFBEB] p-3 rounded-xl border border-amber-200 leading-relaxed">
              {state.marketNews}
            </p>
          </div>

          <div className="bg-white border-2 border-dashed border-amber-300 rounded-2xl p-4 space-y-2 text-xs">
            <h2 className="font-extrabold text-sm uppercase tracking-wider text-ink flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> Dòng Tiền & Công Nợ
            </h2>
            <div className="flex justify-between">
              <span className="text-muted">Phải thu (A/R Net-2):</span>
              <span className="font-mono font-bold text-emerald-700">${totalPendingAR.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Phí thuê kho / ngày:</span>
              <span className="font-mono font-bold text-rose-700">$4.00</span>
            </div>
            {state.receivables.length > 0 && (
              <div className="pt-2 space-y-1 border-t border-amber-100">
                {state.receivables.map((r) => (
                  <div key={r.id} className="flex justify-between text-[11px]">
                    <span>{r.buyerName}</span>
                    <span className="font-mono">
                      +${r.amount.toFixed(2)} ({r.daysUntilDue}d)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* WHOLESALE DAY SUMMARY MODAL */}
      {daySummary && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFBEB] border-2 border-amber-400 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between border-2 border-dashed border-amber-300 bg-white rounded-xl p-3">
              <div>
                <div className="text-[10px] font-bold text-amber-700 uppercase">Báo cáo Đầu mối B2B</div>
                <h3 className="text-lg font-extrabold text-ink">
                  Ngày {daySummary.day} · {daySummary.businessName}
                </h3>
              </div>
              <div
                className={`px-3 py-1.5 rounded-xl font-mono font-extrabold text-base ${
                  daySummary.netProfit >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {daySummary.netProfit >= 0 ? '+' : ''}${daySummary.netProfit.toFixed(2)}
              </div>
            </div>

            <div className="bg-white border border-amber-200 rounded-xl p-3 grid grid-cols-2 gap-2 text-xs">
              <div>Đơn đã giao: <strong>{daySummary.ordersFulfilled}/{daySummary.ordersAccepted}</strong></div>
              <div>Đúng hạn: <strong>{daySummary.onTimePct}%</strong></div>
              <div>Kho dùng: <strong>{daySummary.warehouseUtilPct}%</strong></div>
              <div>Uy tín: <strong>{daySummary.reliabilityDelta >= 0 ? '+' : ''}{daySummary.reliabilityDelta}</strong></div>
            </div>

            <div className="bg-white border border-amber-200 rounded-xl p-3 space-y-1 text-xs">
              <div className="flex justify-between"><span>Doanh thu hóa đơn:</span><span className="font-mono text-emerald-700">+${daySummary.revenueInvoiced.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Giá vốn (COGS):</span><span className="font-mono text-rose-700">-${daySummary.cogs.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Hao hụt hàng tươi:</span><span className="font-mono text-rose-700">-${daySummary.spoilageLoss.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Thuê kho & Lãi vay:</span><span className="font-mono text-rose-700">-${(daySummary.storageRent + daySummary.interestPaid).toFixed(2)}</span></div>
              <hr className="border-amber-200" />
              <div className="flex justify-between font-bold"><span>Tiền mặt:</span><span className="font-mono">${daySummary.cashBefore.toFixed(2)} → ${daySummary.cashAfter.toFixed(2)}</span></div>
              <div className="flex justify-between text-muted"><span>Công nợ phải thu (A/R):</span><span className="font-mono">${daySummary.pendingAR.toFixed(2)}</span></div>
            </div>

            {(() => {
              const lesson = generateSupplierLesson(daySummary);
              return (
                <div className="bg-amber-100/80 border-2 border-amber-400 rounded-xl p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-amber-950">💡 {lesson.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-bold">{lesson.concept}</span>
                  </div>
                  <p className="text-ink/90">{lesson.explanation}</p>
                  <div className="font-bold text-emerald-800">Chiến lược ngày mai: {lesson.tomorrowStrategy}</div>
                </div>
              );
            })()}

            <button
              onClick={() => setDaySummary(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold text-sm"
            >
              Tiếp tục sang ngày mới →
            </button>
          </div>
        </div>
      )}

      {/* UPGRADES & LOANS MODALS */}
      {modal === 'upgrades' && (
        <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 border-2 border-amber-300">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Nâng cấp Kho & Bảo quản</h3>
              <button onClick={() => setModal(null)}><X className="w-5 h-5" /></button>
            </div>
            {SUPPLIER_UPGRADES.map((u) => {
              const owned = state.ownedUpgrades.includes(u.id);
              return (
                <div key={u.id} className="p-3 rounded-xl bg-[#FFFBEB] border border-amber-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold">{u.nameVi}</div>
                    <div className="text-muted">{u.descVi}</div>
                  </div>
                  <button
                    disabled={owned || state.cash < u.cost}
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        cash: Math.round((prev.cash - u.cost) * 100) / 100,
                        warehouseCapacity: prev.warehouseCapacity + u.capacityBonus,
                        ownedUpgrades: [...prev.ownedUpgrades, u.id],
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 disabled:opacity-40 text-white font-bold shrink-0"
                  >
                    {owned ? 'Đã có' : `$${u.cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {modal === 'loans' && (
        <div className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 border-2 border-amber-300 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Vay vốn lưu động (5%/ngày)</h3>
              <button onClick={() => setModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div>Nợ hiện tại: <strong className="font-mono text-rose-700">${state.debt.toFixed(2)}</strong></div>
            <div className="flex gap-2">
              <button
                onClick={() => setState((p) => ({ ...p, cash: p.cash + 50, debt: p.debt + 50 }))}
                className="flex-1 py-2 rounded-lg bg-amber-400 font-bold"
              >
                Vay +$50
              </button>
              <button
                disabled={state.debt <= 0 || state.cash < 25}
                onClick={() =>
                  setState((p) => {
                    const pay = Math.min(25, p.debt);
                    return { ...p, cash: p.cash - pay, debt: p.debt - pay };
                  })
                }
                className="flex-1 py-2 rounded-lg bg-emerald-600 disabled:opacity-40 text-white font-bold"
              >
                Trả $25
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
