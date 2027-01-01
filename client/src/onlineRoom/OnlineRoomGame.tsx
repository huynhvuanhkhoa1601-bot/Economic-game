import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  CloudRain,
  Package,
  Play,
  Send,
  ShoppingBag,
  Store,
  Trophy,
  Truck,
  Users,
} from 'lucide-react';
import type { DishId, IngredientId } from '@shared/types';
import { DaySummaryModal } from '../tycoon/DaySummaryModal';
import { socket } from '../socket';
import {
  computeSystemPrices,
  DISH_LIST,
  FORECASTS,
  generateCustomerOrders,
  generateSystemB2BOrders,
  INGREDIENT_LIST,
} from './roomData';
import type { OnlineRole, OnlineRoomState } from './types';

function emptyInv(): Record<IngredientId, number> {
  return {
    rice_paper: 0,
    fresh_herbs: 0,
    tomato: 0,
    garlic: 0,
    rice: 0,
    rice_noodles: 0,
    tofu: 0,
    chicken: 0,
    shrimp: 0,
    beef: 0,
  };
}

function createInitialRoom(roomCode: string): OnlineRoomState {
  const forecast = FORECASTS[Math.floor(Math.random() * FORECASTS.length)];
  const systemPrices = computeSystemPrices(forecast);
  return {
    roomCode,
    day: 1,
    phase: 'LOBBY',
    timeLeft: 120,
    forecast,
    systemPrices,
    restaurantName: '',
    restaurantCash: 80,
    restaurantInv: emptyInv(),
    dishPrices: Object.fromEntries(DISH_LIST.map((d) => [d.id, d.sellPrice])) as Record<DishId, number>,
    restaurantReady: false,
    traderName: '',
    traderCash: 80,
    traderInv: emptyInv(),
    traderReady: false,
    invoice: { id: 'inv-1', items: [], status: 'draft', totalB2BPrice: 0 },
    customerOrders: [],
    systemB2BOrders: [],
    dayStats: {
      restRev: 0,
      restCost: 0,
      served: { everyday: 0, premium: 0, top: 0 },
      traderRev: 0,
      traderCost: 0,
      traderOrdersDone: 0,
    },
    history: [],
  };
}

export function OnlineRoomGame({ onBackToTycoon }: { onBackToTycoon: () => void }) {
  const [roomInput, setRoomInput] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [inRoom, setInRoom] = useState(false);
  const [role, setRole] = useState<OnlineRole>('restaurant');
  const [room, setRoom] = useState<OnlineRoomState>(() => createInitialRoom('BUMA01'));
  const [draftQty, setDraftQty] = useState<Record<IngredientId, number>>(emptyInv);

  // Sync across devices via Socket.IO AND across local tabs via BroadcastChannel
  useEffect(() => {
    if (!inRoom) return;
    socket.emit('online_room:join', { roomCode: room.roomCode, initialState: room });
    const onServerState = (incoming: OnlineRoomState) => {
      if (incoming && incoming.roomCode === room.roomCode) {
        setRoom(incoming);
      }
    };
    socket.on('online_room:state', onServerState);

    const channel = new BroadcastChannel(`market_frenzy_room_${room.roomCode}`);
    channel.onmessage = (e) => {
      if (e.data && e.data.roomCode === room.roomCode) {
        setRoom(e.data as OnlineRoomState);
      }
    };
    return () => {
      socket.off('online_room:state', onServerState);
      channel.close();
    };
  }, [inRoom, room.roomCode]);

  const syncRoom = (updater: (prev: OnlineRoomState) => OnlineRoomState) => {
    setRoom((prev) => {
      const next = updater(prev);
      try {
        socket.emit('online_room:sync', { roomCode: next.roomCode, state: next });
        const ch = new BroadcastChannel(`market_frenzy_room_${next.roomCode}`);
        ch.postMessage(next);
        ch.close();
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Countdown timer for PREP and SELLING
  useEffect(() => {
    if (room.phase !== 'PREP' && room.phase !== 'SELLING') return;
    const t = setInterval(() => {
      syncRoom((prev) => {
        if (prev.timeLeft <= 1) {
          if (prev.phase === 'PREP') {
            return {
              ...prev,
              phase: 'SELLING',
              timeLeft: 90,
              customerOrders: generateCustomerOrders(prev.forecast),
              systemB2BOrders: generateSystemB2BOrders(prev.systemPrices),
            };
          }
          // SELLING -> SUMMARY
          const restProfit = Math.round((prev.dayStats.restRev - prev.dayStats.restCost) * 100) / 100;
          const traderProfit = Math.round((prev.dayStats.traderRev - prev.dayStats.traderCost) * 100) / 100;
          return {
            ...prev,
            phase: 'SUMMARY',
            timeLeft: 0,
            history: [
              ...prev.history,
              {
                day: prev.day,
                restaurantRevenue: prev.dayStats.restRev,
                restaurantCost: prev.dayStats.restCost,
                restaurantProfit: restProfit,
                dishesServed: prev.dayStats.served,
                traderRevenue: prev.dayStats.traderRev,
                traderCost: prev.dayStats.traderCost,
                traderProfit: traderProfit,
                traderOrdersDone: prev.dayStats.traderOrdersDone,
              },
            ],
          };
        }
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [room.phase, room.roomCode]);

  const createNewRoom = () => {
    const code = `MF${Math.floor(1000 + Math.random() * 9000)}`;
    const base = createInitialRoom(code);
    const name = playerName.trim() || (role === 'restaurant' ? 'Nhà hàng 1' : 'Tiểu thương 1');
    const next: OnlineRoomState = {
      ...base,
      restaurantName: role === 'restaurant' ? name : '',
      traderName: role === 'trader' ? name : '',
    };
    setRoom(next);
    setRoomInput(code);
    setInRoom(true);
  };

  const joinExistingRoom = () => {
    const code = roomInput.trim().toUpperCase();
    if (!code) return;
    const name = playerName.trim() || (role === 'restaurant' ? 'Nhà hàng 1' : 'Tiểu thương 1');
    setRoom((prev) => ({ ...prev, roomCode: code }));
    setInRoom(true);
    socket.emit('online_room:claim_role', { roomCode: code, role, name });
  };

  const startPrepPhase = () => {
    syncRoom((prev) => ({ ...prev, phase: 'PREP', timeLeft: 120 }));
  };

  const sendInvoice = () => {
    const items = INGREDIENT_LIST.filter((i) => draftQty[i.id] > 0).map((i) => ({
      ingredientId: i.id,
      qty: draftQty[i.id],
    }));
    if (items.length === 0) return;
    const totalB2BPrice =
      Math.round(items.reduce((s, it) => s + room.systemPrices[it.ingredientId] * 1.25 * it.qty, 0) * 100) / 100;

    syncRoom((prev) => ({
      ...prev,
      invoice: { id: `inv-${prev.day}`, items, status: 'sent', totalB2BPrice },
    }));
  };

  const traderBuyFromSystem = (ingId: IngredientId, qty: number) => {
    const cost = Math.round(room.systemPrices[ingId] * qty * 100) / 100;
    if (room.traderCash < cost) return;
    syncRoom((prev) => ({
      ...prev,
      traderCash: Math.round((prev.traderCash - cost) * 100) / 100,
      traderInv: { ...prev.traderInv, [ingId]: prev.traderInv[ingId] + qty },
      dayStats: { ...prev.dayStats, traderCost: Math.round((prev.dayStats.traderCost + cost) * 100) / 100 },
    }));
  };

  const fulfillInvoiceToRestaurant = () => {
    if (room.invoice.status !== 'sent') return;
    for (const it of room.invoice.items) {
      if (room.traderInv[it.ingredientId] < it.qty) return;
    }
    const price = room.invoice.totalB2BPrice;
    if (room.restaurantCash < price) return;

    syncRoom((prev) => {
      const nextTraderInv = { ...prev.traderInv };
      const nextRestInv = { ...prev.restaurantInv };
      for (const it of prev.invoice.items) {
        nextTraderInv[it.ingredientId] -= it.qty;
        nextRestInv[it.ingredientId] += it.qty;
      }
      return {
        ...prev,
        traderInv: nextTraderInv,
        restaurantInv: nextRestInv,
        traderCash: Math.round((prev.traderCash + price) * 100) / 100,
        restaurantCash: Math.round((prev.restaurantCash - price) * 100) / 100,
        invoice: { ...prev.invoice, status: 'fulfilled' },
        dayStats: {
          ...prev.dayStats,
          restCost: Math.round((prev.dayStats.restCost + price) * 100) / 100,
          traderRev: Math.round((prev.dayStats.traderRev + price) * 100) / 100,
        },
      };
    });
  };

  const toggleReady = (who: OnlineRole) => {
    syncRoom((prev) => {
      const restReady = who === 'restaurant' ? !prev.restaurantReady : prev.restaurantReady;
      const tradReady = who === 'trader' ? !prev.traderReady : prev.traderReady;
      if (restReady && tradReady) {
        return {
          ...prev,
          restaurantReady: false,
          traderReady: false,
          phase: 'SELLING',
          timeLeft: 90,
          customerOrders: generateCustomerOrders(prev.forecast),
          systemB2BOrders: generateSystemB2BOrders(prev.systemPrices),
        };
      }
      return { ...prev, restaurantReady: restReady, traderReady: tradReady };
    });
  };

  const serveCustomer = (orderId: string, dishId: DishId) => {
    const dish = DISH_LIST.find((d) => d.id === dishId)!;
    for (const [ing, qty] of Object.entries(dish.recipe)) {
      if ((room.restaurantInv[ing as IngredientId] || 0) < (qty || 0)) return;
    }
    const askingPrice = room.dishPrices?.[dishId] ?? dish.sellPrice;
    const tooExpensive = askingPrice > Math.round(dish.sellPrice * 1.35 * 10) / 10;

    if (tooExpensive) {
      syncRoom((prev) => ({
        ...prev,
        customerOrders: prev.customerOrders.map((o) =>
          o.id === orderId ? { ...o, status: 'missed', hintVi: `${o.hintVi} — Chê giá $${askingPrice} quá đắt!` } : o
        ),
      }));
      return;
    }

    syncRoom((prev) => {
      const nextInv = { ...prev.restaurantInv };
      for (const [ing, qty] of Object.entries(dish.recipe)) {
        nextInv[ing as IngredientId] -= qty || 0;
      }
      const nextServed = { ...prev.dayStats.served };
      nextServed[dish.tier] += 1;
      return {
        ...prev,
        restaurantInv: nextInv,
        restaurantCash: Math.round((prev.restaurantCash + askingPrice) * 100) / 100,
        customerOrders: prev.customerOrders.map((o) => (o.id === orderId ? { ...o, status: 'served' } : o)),
        dayStats: {
          ...prev.dayStats,
          restRev: Math.round((prev.dayStats.restRev + askingPrice) * 100) / 100,
          served: nextServed,
        },
      };
    });
  };

  const fulfillSystemB2B = (orderId: string) => {
    const ord = room.systemB2BOrders.find((o) => o.id === orderId);
    if (!ord || ord.status !== 'pending') return;
    if (room.traderInv[ord.ingredientId] < ord.qty) return;
    const rev = Math.round(ord.offerPrice * ord.qty * 100) / 100;
    syncRoom((prev) => ({
      ...prev,
      traderInv: { ...prev.traderInv, [ord.ingredientId]: prev.traderInv[ord.ingredientId] - ord.qty },
      traderCash: Math.round((prev.traderCash + rev) * 100) / 100,
      systemB2BOrders: prev.systemB2BOrders.map((o) => (o.id === orderId ? { ...o, status: 'fulfilled' } : o)),
      dayStats: {
        ...prev.dayStats,
        traderRev: Math.round((prev.dayStats.traderRev + rev) * 100) / 100,
        traderOrdersDone: prev.dayStats.traderOrdersDone + 1,
      },
    }));
  };

  const nextDay = () => {
    const pool = FORECASTS.filter((f) => f.id !== room.forecast.id);
    const nextForecast = pool[Math.floor(Math.random() * pool.length)];
    const nextPrices = computeSystemPrices(nextForecast);
    setDraftQty(emptyInv());
    syncRoom((prev) => ({
      ...prev,
      day: prev.day + 1,
      phase: 'PREP',
      timeLeft: 120,
      forecast: nextForecast,
      systemPrices: nextPrices,
      restaurantReady: false,
      traderReady: false,
      invoice: { id: `inv-${prev.day + 1}`, items: [], status: 'draft', totalB2BPrice: 0 },
      dayStats: {
        restRev: 0,
        restCost: 0,
        served: { everyday: 0, premium: 0, top: 0 },
        traderRev: 0,
        traderCost: 0,
        traderOrdersDone: 0,
      },
    }));
  };

  if (!inRoom) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <button onClick={onBackToTycoon} className="text-xs font-bold text-ink hover:underline">
          ← Quay lại chế độ Chơi đơn (Tycoon)
        </button>

        <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 shadow-md space-y-5">
          <div className="flex items-center gap-2 text-amber-700 font-extrabold text-xs uppercase">
            <Users className="w-4 h-4" /> Phòng Chơi Online 2 Vai Trò
          </div>
          <h1 className="text-2xl font-extrabold text-ink">Nhà Hàng & Tiểu Thương</h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-ink mb-1">1. Chọn vai trò của bạn</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setRole('restaurant')}
                  className={`py-2 px-3 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 ${
                    role === 'restaurant'
                      ? 'bg-orange-500 text-white border-orange-600'
                      : 'bg-orange-50 text-orange-900 border-orange-200'
                  }`}
                >
                  <ChefHat className="w-4 h-4" /> Nhà hàng
                </button>
                <button
                  onClick={() => setRole('trader')}
                  className={`py-2 px-3 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 ${
                    role === 'trader'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                  }`}
                >
                  <Store className="w-4 h-4" /> Tiểu thương
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                2. {role === 'restaurant' ? 'Tên Nhà hàng của bạn' : 'Tên Tiểu thương của bạn'}
              </label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-amber-300 text-sm font-bold"
                placeholder={role === 'restaurant' ? 'VD: Quán Phở Hùng' : 'VD: Sạp Cô Ba'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-amber-100">
            <button
              onClick={createNewRoom}
              className="py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm"
            >
              + Tạo phòng mới (Lấy mã Code)
            </button>

            <div className="flex gap-2">
              <input
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                className="flex-1 px-3 py-2 rounded-xl border border-amber-300 font-mono font-bold uppercase text-sm"
                placeholder="Nhập mã phòng..."
              />
              <button
                onClick={joinExistingRoom}
                disabled={!roomInput.trim()}
                className="px-4 py-2 rounded-xl bg-ink disabled:opacity-40 text-white font-extrabold text-sm"
              >
                Vào phòng
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (room.phase === 'LOBBY') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 shadow-md space-y-4 text-center">
          <div className="text-xs font-bold text-amber-700 uppercase">Phòng chờ Online</div>
          <div className="text-sm text-muted">Gửi mã phòng này cho bạn của bạn để cùng vào chơi:</div>
          <div className="inline-block px-6 py-3 rounded-2xl bg-amber-100 border-2 border-dashed border-amber-400 font-mono text-3xl font-extrabold tracking-widest text-ink">
            {room.roomCode}
          </div>

          <div className="grid grid-cols-2 gap-3 text-left text-xs pt-2">
            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200">
              <div className="font-bold text-orange-800">🍲 Nhà hàng</div>
              {room.restaurantName ? (
                <div className="font-extrabold text-sm text-ink mt-0.5">{room.restaurantName}</div>
              ) : (
                <div className="italic text-muted mt-0.5">Đang chờ người chơi vào...</div>
              )}
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="font-bold text-emerald-800">🚚 Tiểu thương</div>
              {room.traderName ? (
                <div className="font-extrabold text-sm text-ink mt-0.5">{room.traderName}</div>
              ) : (
                <div className="italic text-muted mt-0.5">Đang chờ người chơi vào...</div>
              )}
            </div>
          </div>

          <button
            onClick={startPrepPhase}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-white" /> Bắt đầu trận đấu (Ngày 1)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 pb-12 space-y-4">
      {/* TOP BAR */}
      <div className="bg-white border-2 border-amber-300 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-amber-100 font-mono font-extrabold">
            Phòng: {room.roomCode} · Ngày {room.day}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-ink text-white font-bold flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {room.phase === 'PREP' ? 'GĐ 1: Chuẩn bị & Nhập hàng' : room.phase === 'SELLING' ? 'GĐ 2: Mở cửa Bán hàng' : 'Tổng kết'} ({room.timeLeft}s)
          </span>
        </div>

        {/* Private Role Badge (No switching during match) */}
        <div className="flex items-center gap-2 text-xs">
          {role === 'restaurant' ? (
            <span className="px-3 py-1 rounded-lg font-bold bg-orange-500 text-white">
              🍲 {room.restaurantName} (${room.restaurantCash.toFixed(1)})
            </span>
          ) : (
            <span className="px-3 py-1 rounded-lg font-bold bg-emerald-600 text-white">
              🚚 {room.traderName} (${room.traderCash.toFixed(1)})
            </span>
          )}
          <button onClick={onBackToTycoon} className="px-2.5 py-1 rounded-lg bg-gray-100 font-bold text-ink">
            Thoát
          </button>
        </div>
      </div>

      {/* WEATHER FORECAST BANNER */}
      <div className="bg-amber-50 border-2 border-dashed border-amber-300 rounded-2xl p-3.5 flex items-center gap-3 text-xs">
        <span className="text-2xl">{room.forecast.icon}</span>
        <div>
          <div className="font-extrabold text-ink flex items-center gap-1.5">
            <CloudRain className="w-4 h-4 text-amber-700" /> Dự báo: {room.forecast.nameVi}
          </div>
          <div className="text-muted">{room.forecast.hintVi}</div>
        </div>
      </div>

      {/* PHASE 1: PREP */}
      {room.phase === 'PREP' && role === 'restaurant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-orange-50/70 border-2 border-orange-300 rounded-2xl p-4 space-y-3">
            <h2 className="font-extrabold text-orange-900 flex items-center gap-1.5">
              <ChefHat className="w-5 h-5" /> Nhà hàng: Lên Hóa đơn đặt Tiểu thương
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {INGREDIENT_LIST.map((ing) => (
                <div key={ing.id} className="bg-white border border-orange-200 rounded-xl p-2 flex items-center justify-between">
                  <div>
                    <div className="font-bold">{ing.nameVi}</div>
                    <div className="text-[11px] text-muted">Kho: {room.restaurantInv[ing.id]}</div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={draftQty[ing.id]}
                    onChange={(e) => setDraftQty((p) => ({ ...p, [ing.id]: Math.max(0, Number(e.target.value)) }))}
                    className="w-12 px-1.5 py-1 border rounded-lg text-center font-mono font-bold"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={sendInvoice}
                disabled={room.invoice.status !== 'draft'}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                {room.invoice.status === 'draft'
                  ? 'Gửi Hóa đơn cho Tiểu thương'
                  : room.invoice.status === 'sent'
                    ? 'Đã gửi — Chờ Tiểu thương giao'
                    : 'Đã nhận đủ hàng!'}
              </button>
              <button
                onClick={() => toggleReady('restaurant')}
                className={`px-4 py-2.5 rounded-xl font-extrabold text-xs ${
                  room.restaurantReady ? 'bg-emerald-600 text-white' : 'bg-ink text-white'
                }`}
              >
                {room.restaurantReady ? '✓ Đã Sẵn sàng' : 'Sẵn sàng'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border-2 border-orange-200 rounded-2xl p-4 space-y-2.5 text-xs max-h-[460px] overflow-y-auto">
            <h3 className="font-extrabold text-ink text-sm">📖 Cẩm nang 7 Món Ăn (Nguyên liệu cần)</h3>
            {DISH_LIST.map((d) => (
              <div key={d.id} className="p-2.5 rounded-xl bg-[#FFFBEB] border border-amber-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-ink">
                    {d.nameVi}{' '}
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 font-bold">
                      {d.tierLabel}
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted">Giá bán: $</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={room.dishPrices?.[d.id] ?? d.sellPrice}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value));
                        syncRoom((prev) => ({
                          ...prev,
                          dishPrices: { ...(prev.dishPrices || {}), [d.id]: val },
                        }));
                      }}
                      className="w-14 px-1.5 py-0.5 rounded border border-amber-300 font-mono font-extrabold text-emerald-700 text-right bg-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(d.recipe).map(([ingId, qty]) => {
                    const ing = INGREDIENT_LIST.find((i) => i.id === ingId);
                    const have = room.restaurantInv[ingId as IngredientId] || 0;
                    const enough = have >= (qty || 0);
                    return (
                      <span
                        key={ingId}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          enough
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                      >
                        {qty}× {ing?.nameVi || ingId} ({have})
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {room.phase === 'PREP' && role === 'trader' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-4 space-y-3">
            <h2 className="font-extrabold text-emerald-900 flex items-center gap-1.5">
              <Package className="w-5 h-5" /> Tiểu thương: Nhập sỉ từ Hệ thống
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {INGREDIENT_LIST.map((ing) => {
                const p = room.systemPrices[ing.id];
                return (
                  <div key={ing.id} className="bg-white border border-emerald-200 rounded-xl p-2 space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{ing.nameVi}</span>
                      <span className="font-mono text-emerald-700">${p}</span>
                    </div>
                    <div className="text-[11px] text-muted">Kho: {room.traderInv[ing.id]}</div>
                    <button
                      onClick={() => traderBuyFromSystem(ing.id, 5)}
                      disabled={room.traderCash < p * 5}
                      className="w-full py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold"
                    >
                      +5 (${(p * 5).toFixed(1)})
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border-2 border-emerald-300 rounded-2xl p-4 space-y-3 text-xs">
            <h3 className="font-extrabold text-emerald-900 flex items-center gap-1.5">
              <Truck className="w-4 h-4" /> Hóa đơn từ Nhà hàng
            </h3>
            {room.invoice.items.length === 0 ? (
              <div className="text-muted italic">Nhà hàng đang lên hóa đơn...</div>
            ) : (
              <div className="space-y-2">
                {room.invoice.items.map((it) => {
                  const ing = INGREDIENT_LIST.find((i) => i.id === it.ingredientId)!;
                  return (
                    <div key={it.ingredientId} className="flex justify-between">
                      <span>{ing.nameVi} × {it.qty}</span>
                      <span className="font-mono">Kho có: {room.traderInv[it.ingredientId]}</span>
                    </div>
                  );
                })}
                <div className="font-bold text-emerald-700">Tổng thu B2B: ${room.invoice.totalB2BPrice}</div>
                <button
                  onClick={fulfillInvoiceToRestaurant}
                  disabled={room.invoice.status !== 'sent'}
                  className="w-full py-2 rounded-xl bg-emerald-600 disabled:opacity-40 text-white font-extrabold"
                >
                  {room.invoice.status === 'fulfilled' ? '✓ Đã giao cho Nhà hàng' : 'Giao hàng & Thu tiền'}
                </button>
              </div>
            )}
            <button
              onClick={() => toggleReady('trader')}
              className={`w-full py-2.5 rounded-xl font-extrabold ${
                room.traderReady ? 'bg-emerald-600 text-white' : 'bg-ink text-white'
              }`}
            >
              {room.traderReady ? '✓ Đã Sẵn sàng' : 'Sẵn sàng mở bán'}
            </button>
          </div>
        </div>
      )}

      {/* PHASE 2: SELLING */}
      {room.phase === 'SELLING' && role === 'restaurant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Kho nguyên liệu hiện có */}
          <div className="lg:col-span-4 paper-card p-4 space-y-3 border-2 border-amber-300 bg-[#FFFBEB]">
            <h3 className="font-extrabold text-sm text-ink flex items-center gap-1.5">
              <Package className="w-4 h-4 text-amber-600" /> Kho Bếp Hiện Tại
            </h3>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {INGREDIENT_LIST.map((ing) => (
                <div
                  key={ing.id}
                  className="bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between"
                >
                  <span className="font-semibold text-ink truncate">{ing.nameVi}</span>
                  <span className="font-mono font-extrabold text-amber-800">{room.restaurantInv[ing.id]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Quầy phục vụ thực khách (Tycoon style) */}
          <div className="lg:col-span-8 paper-card p-4 space-y-3 border-2 border-dashed border-amber-400 bg-white/95">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base text-ink flex items-center gap-1.5">
                <ShoppingBag className="w-5 h-5 text-orange-600" /> Quầy Phục Vụ Thực Khách
              </h2>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                Doanh thu: ${room.dayStats.restRev.toFixed(2)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {room.customerOrders.map((ord) => {
                const dish = DISH_LIST.find((d) => d.id === ord.wantedDish)!;
                const canServe = Object.entries(dish.recipe).every(
                  ([ingId, qty]) => (room.restaurantInv[ingId as IngredientId] || 0) >= (qty || 0)
                );
                return (
                  <div
                    key={ord.id}
                    className={`p-3.5 rounded-xl border-2 space-y-2 transition-all ${
                      ord.status === 'served'
                        ? 'bg-emerald-50/80 border-emerald-400'
                        : 'bg-[#FFFBEB] border-dashed border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm text-ink">🧑 {ord.customerName}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-mono font-extrabold">
                        +${ord.price}
                      </span>
                    </div>
                    <div className="font-bold text-orange-900">{ord.hintVi}</div>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(dish.recipe).map(([ingId, qty]) => {
                        const ing = INGREDIENT_LIST.find((i) => i.id === ingId);
                        const have = room.restaurantInv[ingId as IngredientId] || 0;
                        return (
                          <span
                            key={ingId}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              have >= (qty || 0)
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {qty}× {ing?.nameVi}
                          </span>
                        );
                      })}
                    </div>
                    {ord.status === 'waiting' ? (
                      <button
                        onClick={() => serveCustomer(ord.id, ord.wantedDish)}
                        disabled={!canServe}
                        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <Check className="w-4 h-4" />{' '}
                        {canServe ? `Phục vụ (+$${room.dishPrices?.[ord.wantedDish] ?? dish.sellPrice})` : 'Thiếu nguyên liệu'}
                      </button>
                    ) : ord.status === 'missed' ? (
                      <div className="text-rose-700 font-extrabold text-center py-1">✗ Khách chê giá quá đắt!</div>
                    ) : (
                      <div className="text-emerald-700 font-extrabold text-center py-1">✓ Đã phục vụ xong!</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {room.phase === 'SELLING' && role === 'trader' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-4 space-y-2 text-xs">
            <h3 className="font-extrabold text-emerald-900">Tiếp tục nhập sỉ</h3>
            <div className="grid grid-cols-2 gap-2">
              {INGREDIENT_LIST.map((ing) => (
                <button
                  key={ing.id}
                  onClick={() => traderBuyFromSystem(ing.id, 5)}
                  className="p-2 bg-white border border-emerald-200 rounded-xl text-left hover:bg-emerald-50"
                >
                  <div className="font-bold">{ing.nameVi}</div>
                  <div className="text-[11px] text-muted">
                    Kho: {room.traderInv[ing.id]} · +5 (${(room.systemPrices[ing.id] * 5).toFixed(1)})
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border-2 border-emerald-300 rounded-2xl p-4 space-y-3 text-xs">
            <h3 className="font-extrabold text-emerald-900">Đơn hàng phát sinh từ Hệ thống</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {room.systemB2BOrders.map((ord) => {
                const ing = INGREDIENT_LIST.find((i) => i.id === ord.ingredientId)!;
                return (
                  <div key={ord.id} className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-1.5">
                    <div className="font-extrabold">{ord.buyerName}</div>
                    <div>
                      Cần: <strong>{ord.qty}</strong> {ing.nameVi} @ <strong className="font-mono">${ord.offerPrice}</strong>
                    </div>
                    {ord.status === 'pending' ? (
                      <button
                        onClick={() => fulfillSystemB2B(ord.id)}
                        disabled={room.traderInv[ord.ingredientId] < ord.qty}
                        className="w-full py-1.5 rounded-lg bg-emerald-600 disabled:opacity-40 text-white font-bold"
                      >
                        Giao đơn (+${(ord.qty * ord.offerPrice).toFixed(1)})
                      </button>
                    ) : (
                      <div className="text-emerald-700 font-bold">✓ Hoàn thành</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 3: SUMMARY (Full DaySummaryModal for BOTH roles) */}
      {room.phase === 'SUMMARY' && (() => {
        const isRest = role === 'restaurant';
        const rev = isRest ? room.dayStats.restRev : room.dayStats.traderRev;
        const cost = isRest ? room.dayStats.restCost : room.dayStats.traderCost;
        const netProfit = Math.round((rev - cost) * 100) / 100;
        const totalDishes =
          room.dayStats.served.everyday + room.dayStats.served.premium + room.dayStats.served.top;
        const soldCount = isRest ? totalDishes : room.dayStats.traderOrdersDone;
        const walkedBy = isRest ? room.customerOrders.length : room.systemB2BOrders.length + 1;
        const missedExpensive = isRest
          ? room.customerOrders.filter((o) => o.status === 'missed').length
          : 0;
        const cashAfter = isRest ? room.restaurantCash : room.traderCash;

        return (
          <DaySummaryModal
            standName={isRest ? room.restaurantName : room.traderName}
            onClose={nextDay}
            summary={{
              day: room.day,
              role: isRest ? 'restaurant' : 'seller',
              eventId: 'mekong_floods',
              dinerId: 'teacher_ngoc',
              unitsSold: soldCount,
              soldCount,
              walkedBy,
              maxCapacity: walkedBy,
              peakHour: '12p',
              avgQuality: soldCount > 0 ? 4.5 : 0,
              regularsServed: Math.min(soldCount, 2),
              totalRegulars: 3,
              hourlyStats: [
                { hour: '9a', walkedBy: 1, bought: soldCount > 0 ? 1 : 0 },
                { hour: '12p', walkedBy: Math.max(1, walkedBy - 2), bought: Math.max(0, soldCount - 1) },
                { hour: '5p', walkedBy: 1, bought: soldCount > 1 ? 1 : 0 },
              ],
              lostReasons: {
                outOfStock: Math.max(0, walkedBy - soldCount - missedExpensive),
                wrongTaste: 0,
                tooExpensive: missedExpensive,
                lineTooLong: 0,
              },
              revenue: rev,
              cogs: cost,
              whatIfCogs: { FIFO: cost, LIFO: cost, WEIGHTED_AVERAGE: cost },
              rentCost: 0,
              marketingCost: 0,
              interestPaid: 0,
              netProfit,
              cashBefore: Math.round((cashAfter - netProfit) * 100) / 100,
              cashAfter,
              repChange: soldCount * 0.05,
              goalCompleted: soldCount >= 3,
              goalTitle: isRest ? 'Phục vụ từ 3 món trở lên' : 'Hoàn thành từ 3 đơn B2B trở lên',
              goalRewardCash: 0,
              ingredientsUsed: {},
              spoilageCount: 0,
              spoilageDetails: [],
              feedbackList: missedExpensive > 0 ? ['Một số khách chê giá bán quá cao!'] : [],
              topFeedback: missedExpensive > 0 ? 'Khách chê giá quá đắt!' : 'Ngày kinh doanh thuận lợi!',
              history3Days: [
                { day: room.day, profit: netProfit, units: soldCount },
              ],
            }}
          />
        );
      })()}
    </div>
  );
}
