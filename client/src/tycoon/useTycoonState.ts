import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultConfig, DISHES } from '@shared/gameConfig';
import type { CostingMethod, IngredientId, Language, StockLot } from '@shared/types';
import { pickNextDiner, pickNextEvent } from '@engine/events';
import { roundMoney } from '@engine/pricing';
import { DAILY_GOALS_POOL, TYCOON_ACHIEVEMENTS, TYCOON_MARKETING, TYCOON_UPGRADES } from './data';
import { getDailyCustomerCount, getEffectiveWholesalePrices, simulateOneCustomer } from './simulation';
import type { CustomerBubble, DaySummaryData, Difficulty, TycoonRole, TycoonState } from './types';

const STORAGE_KEY = 'market_frenzy_tycoon_save_v1';
const BASE_CONFIG = createDefaultConfig();

export function createInitialTycoonState(
  role: TycoonRole = 'restaurant',
  difficulty: Difficulty = 'normal',
  lang: Language = 'vi'
): TycoonState {
  const startCash = difficulty === 'easy' ? 40 : difficulty === 'normal' ? 25 : 18;
  return {
    role,
    difficulty,
    standName: role === 'restaurant' ? 'Bếp Chợ Xưa' : 'Quầy Sỉ Cô Ba',
    day: 1,
    cash: startCash,
    debt: 0,
    reputation: 3.0,
    costingMethod: 'FIFO',
    lots: [],
    selectedDish: 'hue_beef_noodles',
    selectedPlating: 'harmonious',
    askingPrice: 18,
    restaurantPresets: [null, null, null],
    selectedIngredient: 'beef',
    sellerUnitPrice: 5.5,
    promoType: 'none',
    promoBuy: 2,
    promoGet: 1,
    sellerPresets: [null, null, null],
    currentEventId: 'hcmc_food_festival',
    currentDinerId: 'teacher_ngoc',
    ownedUpgrades: [],
    activeMarketing: null,
    unlockedAchievements: [],
    totalUnitsSold: 0,
    totalRevenue: 0,
    dailyGoal: DAILY_GOALS_POOL[0],
    lang,
  };
}

function loadSavedState(): TycoonState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialTycoonState();
    const parsed = JSON.parse(raw) as TycoonState;
    if (!parsed || typeof parsed.day !== 'number') return createInitialTycoonState();
    return parsed;
  } catch {
    return createInitialTycoonState();
  }
}

export function useTycoonState() {
  const [state, setState] = useState<TycoonState>(loadSavedState);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);
  const [simProgress, setSimProgress] = useState(0);
  const [bubbles, setBubbles] = useState<CustomerBubble[]>([]);
  const [daySummary, setDaySummary] = useState<DaySummaryData | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    };
  }, []);

  const updateState = useCallback((updater: (prev: TycoonState) => TycoonState) => {
    setState((prev) => updater(prev));
  }, []);

  const buyIngredient = useCallback((ingredient: IngredientId, qty: number) => {
    setState((prev) => {
      const prices = getEffectiveWholesalePrices(prev);
      const unitCost = prices[ingredient];
      const total = roundMoney(unitCost * qty);
      if (prev.cash < total) return prev;
      const newLot: StockLot = {
        lotId: `lot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ingredient,
        qtyInitial: qty,
        qtyRemaining: qty,
        unitCost,
        roundPurchased: prev.day,
        timestamp: Date.now(),
        source: 'wholesale',
      };
      return {
        ...prev,
        cash: roundMoney(prev.cash - total),
        lots: [...prev.lots, newLot],
      };
    });
  }, []);

  const buyUpgrade = useCallback((upgradeId: string) => {
    setState((prev) => {
      if (prev.ownedUpgrades.includes(upgradeId)) return prev;
      const upg = TYCOON_UPGRADES.find((u) => u.id === upgradeId);
      if (!upg || prev.cash < upg.cost) return prev;
      return {
        ...prev,
        cash: roundMoney(prev.cash - upg.cost),
        ownedUpgrades: [...prev.ownedUpgrades, upgradeId],
      };
    });
  }, []);

  const buyMarketing = useCallback((mktId: string) => {
    setState((prev) => {
      const mkt = TYCOON_MARKETING.find((m) => m.id === mktId);
      if (!mkt || prev.cash < mkt.cost) return prev;
      return {
        ...prev,
        cash: roundMoney(prev.cash - mkt.cost),
        activeMarketing: { id: mkt.id, daysLeft: mkt.days, trafficBoost: mkt.trafficBoost },
      };
    });
  }, []);

  const borrowLoan = useCallback((amount: number) => {
    setState((prev) => ({
      ...prev,
      cash: roundMoney(prev.cash + amount),
      debt: roundMoney(prev.debt + amount),
    }));
  }, []);

  const repayLoan = useCallback((amount: number) => {
    setState((prev) => {
      const pay = Math.min(amount, prev.debt, prev.cash);
      if (pay <= 0) return prev;
      return {
        ...prev,
        cash: roundMoney(prev.cash - pay),
        debt: roundMoney(prev.debt - pay),
      };
    });
  }, []);

  const switchRole = useCallback((nextRole: TycoonRole) => {
    setState((prev) => ({
      ...prev,
      role: nextRole,
      standName: nextRole === 'restaurant' ? 'Bếp Chợ Xưa' : 'Quầy Sỉ Cô Ba',
    }));
  }, []);

  const startNewGame = useCallback((role: TycoonRole, difficulty: Difficulty) => {
    if (simTimerRef.current) clearInterval(simTimerRef.current);
    setIsSimulating(false);
    setSimProgress(0);
    setBubbles([]);
    setDaySummary(null);
    setState((prev) => createInitialTycoonState(role, difficulty, prev.lang));
  }, []);

  const exportSave = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `market-frenzy-day${state.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importSave = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as TycoonState;
      if (!parsed || typeof parsed.day !== 'number' || !Array.isArray(parsed.lots)) return false;
      setState(parsed);
      return true;
    } catch {
      return false;
    }
  }, []);

  const startDay = useCallback(() => {
    if (isSimulating) return;
    const totalCustomers = getDailyCustomerCount(state);
    setIsSimulating(true);
    setSimProgress(0);
    setBubbles([]);
    setDaySummary(null);

    let step = 0;
    let workingLots = state.lots.map((l) => ({ ...l }));
    let unitsSold = 0;
    let revenue = 0;
    let cogs = 0;
    const whatIfCogs: Record<CostingMethod, number> = { FIFO: 0, LIFO: 0, WEIGHTED_AVERAGE: 0 };
    let boughtCount = 0;
    let refusedOrExpensive = 0;
    let outOfStockCount = 0;
    let wrongTasteCount = 0;
    let tooExpensiveCount = 0;
    const feedbackSet = new Set<string>();
    const hours = ['9a', '10a', '11a', '12p', '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p'];
    const hourlyStats = hours.map((hour) => ({ hour, walkedBy: 0, bought: 0 }));
    let lastFeedback = state.lang === 'vi' ? 'Ngày bán hàng bình thường.' : 'Steady market day.';

    const intervalMs = simSpeed === 2 ? 260 : 520;

    simTimerRef.current = setInterval(() => {
      step += 1;
      const res = simulateOneCustomer(state, workingLots);
      workingLots = res.updatedLots;

      const hourIdx = Math.min(hours.length - 1, Math.floor(((step - 1) / Math.max(1, totalCustomers)) * hours.length));
      hourlyStats[hourIdx].walkedBy += 1;

      if (res.sold) {
        unitsSold += 1;
        boughtCount += 1;
        hourlyStats[hourIdx].bought += 1;
        revenue = roundMoney(revenue + res.revenue);
        cogs = roundMoney(cogs + res.cogs);
        whatIfCogs.FIFO = roundMoney(whatIfCogs.FIFO + res.whatIfCogs.FIFO);
        whatIfCogs.LIFO = roundMoney(whatIfCogs.LIFO + res.whatIfCogs.LIFO);
        whatIfCogs.WEIGHTED_AVERAGE = roundMoney(whatIfCogs.WEIGHTED_AVERAGE + res.whatIfCogs.WEIGHTED_AVERAGE);
        lastFeedback = `${res.bubble.name}: "${res.bubble.reaction}"`;
        feedbackSet.add(lastFeedback);
      } else if (res.outOfStock) {
        outOfStockCount += 1;
      } else {
        refusedOrExpensive += 1;
        if (res.bubble.reaction.includes('đắt') || res.bubble.reaction.includes('expensive')) {
          tooExpensiveCount += 1;
        } else {
          wrongTasteCount += 1;
        }
        lastFeedback = `${res.bubble.name}: "${res.bubble.reaction}"`;
        feedbackSet.add(lastFeedback);
      }

      setBubbles((prev) => [res.bubble, ...prev].slice(0, 8));
      setSimProgress(Math.round((step / totalCustomers) * 100));

      if (step >= totalCustomers) {
        if (simTimerRef.current) clearInterval(simTimerRef.current);
        setIsSimulating(false);

        const interestRate = state.difficulty === 'easy' ? 0.03 : state.difficulty === 'hard' ? 0.08 : 0.05;
        const interestPaid = state.debt > 0 ? roundMoney(state.debt * interestRate) : 0;
        const netProfit = roundMoney(revenue - cogs - interestPaid);
        const goalCompleted =
          state.dailyGoal.targetType === 'units'
            ? unitsSold >= state.dailyGoal.targetValue
            : netProfit >= state.dailyGoal.targetValue;
        const goalRewardCash = goalCompleted ? state.dailyGoal.rewardCash : 0;

        const hasSign = state.ownedUpgrades.includes('lantern_sign') ? 0.15 : 0;
        const rawRepDelta =
          boughtCount * 0.03 - refusedOrExpensive * 0.02 + (goalCompleted ? state.dailyGoal.rewardRep : 0) + hasSign;
        const repChange = Math.round(rawRepDelta * 100) / 100;

        setState((prev) => {
          const nextCash = roundMoney(prev.cash + revenue - interestPaid + goalRewardCash);
          const nextRep = Math.max(0.5, Math.min(5.0, Math.round((prev.reputation + repChange) * 100) / 100));
          const nextTotalUnits = prev.totalUnitsSold + unitsSold;
          const nextTotalRev = roundMoney(prev.totalRevenue + revenue);

          // Check Achievements
          const newlyUnlocked: string[] = [];
          if (nextTotalUnits >= 1 && !prev.unlockedAchievements.includes('first_sale')) newlyUnlocked.push('first_sale');
          if (nextCash >= 100 && !prev.unlockedAchievements.includes('cash_100')) newlyUnlocked.push('cash_100');
          if (nextRep >= 4.5 && !prev.unlockedAchievements.includes('rep_4_5')) newlyUnlocked.push('rep_4_5');
          if (nextTotalUnits >= 50 && !prev.unlockedAchievements.includes('units_50')) newlyUnlocked.push('units_50');

          const achBonus = newlyUnlocked.reduce(
            (sum, id) => sum + (TYCOON_ACHIEVEMENTS.find((a) => a.id === id)?.rewardCash ?? 0),
            0
          );

          const nextMkt =
            prev.activeMarketing && prev.activeMarketing.daysLeft > 1
              ? { ...prev.activeMarketing, daysLeft: prev.activeMarketing.daysLeft - 1 }
              : null;

          const nextEvent = pickNextEvent(BASE_CONFIG, prev.currentEventId);
          const nextDiner = pickNextDiner([prev.currentDinerId]);
          const nextGoal = DAILY_GOALS_POOL[prev.day % DAILY_GOALS_POOL.length];

          return {
            ...prev,
            day: prev.day + 1,
            cash: roundMoney(nextCash + achBonus),
            reputation: nextRep,
            lots: workingLots,
            currentEventId: nextEvent,
            currentDinerId: nextDiner,
            activeMarketing: nextMkt,
            unlockedAchievements: [...prev.unlockedAchievements, ...newlyUnlocked],
            totalUnitsSold: nextTotalUnits,
            totalRevenue: nextTotalRev,
            dailyGoal: nextGoal,
          };
        });

        const peakEntry = [...hourlyStats].sort((a, b) => b.bought - a.bought)[0];
        const cashAfter = roundMoney(state.cash + revenue - interestPaid + goalRewardCash);

        setDaySummary({
          day: state.day,
          role: state.role,
          eventId: state.currentEventId,
          dinerId: state.currentDinerId,
          unitsSold,
          soldCount: unitsSold,
          walkedBy: totalCustomers,
          maxCapacity: totalCustomers,
          peakHour: peakEntry && peakEntry.bought > 0 ? peakEntry.hour : '—',
          avgQuality: boughtCount > 0 ? 4.2 : 0,
          regularsServed: Math.min(boughtCount, 2),
          totalRegulars: 3,
          hourlyStats,
          lostReasons: {
            outOfStock: outOfStockCount,
            wrongTaste: wrongTasteCount,
            tooExpensive: tooExpensiveCount,
            lineTooLong: 0,
          },
          revenue,
          cogs,
          whatIfCogs,
          rentCost: 0,
          marketingCost: 0,
          interestPaid,
          netProfit,
          cashBefore: state.cash,
          cashAfter,
          repChange,
          goalCompleted,
          goalTitle: state.dailyGoal.description.vi,
          goalRewardCash,
          ingredientsUsed: {},
          spoilageCount: 0,
          spoilageDetails: [],
          feedbackList: Array.from(feedbackSet).slice(0, 4),
          topFeedback: lastFeedback,
          history3Days: [
            { day: Math.max(1, state.day - 2), profit: roundMoney(netProfit * 0.7), units: Math.max(0, unitsSold - 2) },
            { day: Math.max(1, state.day - 1), profit: roundMoney(netProfit * 0.85), units: Math.max(0, unitsSold - 1) },
            { day: state.day, profit: netProfit, units: unitsSold },
          ],
        });
      }
    }, intervalMs);
  }, [isSimulating, simSpeed, state]);

  return {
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
    dishName: DISHES[state.selectedDish].name,
  };
}
