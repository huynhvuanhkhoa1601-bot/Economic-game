import type { DailyGoal, TycoonAchievement, TycoonMarketing, TycoonUpgrade } from './types';

export const TYCOON_UPGRADES: TycoonUpgrade[] = [
  {
    id: 'bamboo_cart',
    name: { en: 'Expanded Bamboo Cart', vi: 'Xe đẩy tre mở rộng' },
    description: { en: '+40% daily customer capacity', vi: '+40% lượng khách phục vụ mỗi ngày' },
    cost: 25,
    effect: 'capacity_up',
    value: 0.4,
  },
  {
    id: 'lantern_sign',
    name: { en: 'Hội An Lantern Sign', vi: 'Đèn lồng Hội An thu hút khách' },
    description: { en: '+0.15 Reputation bonus per day', vi: '+0.15 sao Uy tín mỗi ngày' },
    cost: 30,
    effect: 'rep_boost',
    value: 0.15,
  },
  {
    id: 'wholesale_card',
    name: { en: 'Supplier VIP Card', vi: 'Thẻ khách sỉ VIP' },
    description: { en: '15% discount on all wholesale ingredients', vi: 'Giảm 15% giá nhập sỉ toàn bộ nguyên liệu' },
    cost: 40,
    effect: 'cost_discount',
    value: 0.15,
  },
  {
    id: 'artisan_tableware',
    name: { en: 'Artisan Porcelain Set', vi: 'Bộ bát sứ thủ công' },
    description: { en: '+10% Diner Willingness to Pay (WTP)', vi: '+10% mức sẵn lòng chi trả (WTP) của khách' },
    cost: 45,
    effect: 'wtp_boost',
    value: 0.1,
  },
];

export const TYCOON_MARKETING: TycoonMarketing[] = [
  {
    id: 'chalk_sign',
    name: { en: 'Street Chalkboard', vi: 'Bảng phấn vỉa hè' },
    description: { en: '+25% foot traffic for 2 days', vi: '+25% lượng khách trong 2 ngày' },
    cost: 8,
    days: 2,
    trafficBoost: 0.25,
  },
  {
    id: 'market_flyers',
    name: { en: 'Market Flyers', vi: 'Phát tờ rơi quanh chợ' },
    description: { en: '+45% foot traffic for 2 days', vi: '+45% lượng khách trong 2 ngày' },
    cost: 15,
    days: 2,
    trafficBoost: 0.45,
  },
  {
    id: 'food_vlog',
    name: { en: 'Food Reviewer Reel', vi: 'Video Review ẩm thực' },
    description: { en: '+75% foot traffic for 3 days', vi: '+75% lượng khách trong 3 ngày' },
    cost: 28,
    days: 3,
    trafficBoost: 0.75,
  },
];

export const TYCOON_ACHIEVEMENTS: TycoonAchievement[] = [
  {
    id: 'first_sale',
    name: { en: 'First Market Sale', vi: 'Đơn hàng đầu tiên' },
    description: { en: 'Sell your first dish or ingredient lot', vi: 'Bán thành công món ăn hoặc lô hàng đầu tiên' },
    rewardCash: 5,
  },
  {
    id: 'cash_100',
    name: { en: 'Market Merchant ($100)', vi: 'Tiểu thương phát đạt ($100)' },
    description: { en: 'Reach $100 cash on hand', vi: 'Đạt $100 tiền mặt' },
    rewardCash: 10,
  },
  {
    id: 'rep_4_5',
    name: { en: 'Beloved Stall (4.5★)', vi: 'Quán ruột của chợ (4.5★)' },
    description: { en: 'Reach 4.5 star reputation', vi: 'Đạt uy tín 4.5 sao' },
    rewardCash: 15,
  },
  {
    id: 'units_50',
    name: { en: '50 Units Served', vi: 'Phục vụ 50 lượt khách' },
    description: { en: 'Sell 50 total dishes or wholesale lots', vi: 'Bán tổng cộng 50 món ăn hoặc đơn sỉ' },
    rewardCash: 20,
  },
];

export const DAILY_GOALS_POOL: DailyGoal[] = [
  {
    id: 'serve_4',
    description: { en: 'Sell 4+ dishes/lots today', vi: 'Bán được từ 4 món/đơn trở lên hôm nay' },
    targetType: 'units',
    targetValue: 4,
    rewardCash: 8,
    rewardRep: 0.15,
  },
  {
    id: 'profit_12',
    description: { en: 'Earn $12+ net profit today', vi: 'Đạt lợi nhuận ròng từ $12 trở lên' },
    targetType: 'profit',
    targetValue: 12,
    rewardCash: 10,
    rewardRep: 0.15,
  },
  {
    id: 'serve_7',
    description: { en: 'Sell 7+ dishes/lots today', vi: 'Bán được từ 7 món/đơn trở lên hôm nay' },
    targetType: 'units',
    targetValue: 7,
    rewardCash: 14,
    rewardRep: 0.2,
  },
];
