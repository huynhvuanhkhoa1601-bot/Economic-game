import { createDefaultConfig, DISHES, DISH_ORDER } from '@shared/gameConfig';
import type { DishId, IngredientId } from '@shared/types';
import type { CustomerOrder, SystemB2BOrder, WeatherForecast } from './types';

const BASE = createDefaultConfig();

const TIER_PRICE: Record<'everyday' | 'premium' | 'top', number> = {
  everyday: 9,
  premium: 16,
  top: 22,
};

const TIER_LABEL: Record<'everyday' | 'premium' | 'top', string> = {
  everyday: 'Bình dân',
  premium: 'Cao cấp',
  top: 'Đặc biệt',
};

export const DISH_LIST = DISH_ORDER.map((id) => {
  const d = DISHES[id];
  return {
    id,
    nameVi: d.name.vi,
    tier: d.tier,
    tierLabel: TIER_LABEL[d.tier],
    sellPrice: TIER_PRICE[d.tier],
    recipe: d.recipe,
  };
});

export const INGREDIENT_LIST: Array<{
  id: IngredientId;
  nameVi: string;
  basePrice: number;
}> = Object.values(BASE.ingredients).map((ing) => ({
  id: ing.id,
  nameVi: ing.name.vi,
  basePrice: ing.typicalPrice,
}));

export const FORECASTS: WeatherForecast[] = [
  {
    id: 'rainy',
    nameVi: 'Trời mưa rào',
    icon: '🌧️',
    hintVi: 'Trời se lạnh và mưa rào — thực khách thèm những món nước nóng hổi, đậm đà hoặc canh ấm bụng. Rau thơm & cà chua tăng giá nhẹ.',
    favoredDishes: ['hue_beef_noodles', 'tofu_soup'],
    priceMultipliers: { fresh_herbs: 1.3, tomato: 1.3 },
  },
  {
    id: 'hot',
    nameVi: 'Nắng nóng oi bức',
    icon: '☀️',
    hintVi: 'Nắng nóng oi bức — khách ngại đồ dầu mỡ, ưu tiên món cuốn thanh mát, nhẹ bụng hoặc bún dễ ăn. Tôm & bánh tráng đắt hàng.',
    favoredDishes: [DISH_ORDER[2], DISH_ORDER[3]],
    priceMultipliers: { shrimp: 1.25, rice_paper: 1.2 },
  },
  {
    id: 'weekend',
    nameVi: 'Cuối tuần nhộn nhịp',
    icon: '🎉',
    hintVi: 'Cuối tuần đông vui, nhiều khách sành ăn đi dạo — nhu cầu các món đặc sản cao cấp, đậm vị thịt bò tăng mạnh.',
    favoredDishes: ['shaking_beef', 'hue_beef_noodles'],
    priceMultipliers: { beef: 1.35 },
  },
  {
    id: 'cool',
    nameVi: 'Trời mát dịu',
    icon: '⛅',
    hintVi: 'Tiết trời mát mẻ dễ chịu — dân văn phòng và sinh viên chuộng các món cơm no chắc bụng với giá bình dân.',
    favoredDishes: [DISH_ORDER[4], DISH_ORDER[0]],
    priceMultipliers: { chicken: 0.9, rice: 0.9 },
  },
];

export function computeSystemPrices(forecast: WeatherForecast): Record<IngredientId, number> {
  const prices = {} as Record<IngredientId, number>;
  for (const ing of INGREDIENT_LIST) {
    const mult = forecast.priceMultipliers[ing.id] ?? 1.0;
    prices[ing.id] = Math.max(0.5, Math.round(ing.basePrice * mult * 10) / 10);
  }
  return prices;
}

export function generateCustomerOrders(forecast: WeatherForecast): CustomerOrder[] {
  const names = ['Cô Lan', 'Anh Minh', 'Bạn Linh', 'Chú Tâm', 'Gia đình Tú', 'Khách Jake'];
  return names.map((name, idx) => {
    const useFav = idx < 4;
    const pool: DishId[] = useFav ? forecast.favoredDishes : DISH_ORDER;
    const dishId = pool[Math.floor(Math.random() * pool.length)];
    const dish = DISH_LIST.find((d) => d.id === dishId)!;
    return {
      id: `cust-${Date.now()}-${idx}`,
      customerName: name,
      wantedDish: dishId,
      hintVi: `Muốn ăn ${dish.nameVi} (${dish.tierLabel})`,
      price: dish.sellPrice,
      status: 'waiting',
    };
  });
}

export function generateSystemB2BOrders(prices: Record<IngredientId, number>): SystemB2BOrder[] {
  const buyers = ['Quán Phở 24', 'Bếp Chay An Lạc', 'Cơm Tấm Sài Gòn', 'Bistro Quận 1'];
  return buyers.map((buyer, idx) => {
    const ing = INGREDIENT_LIST[Math.floor(Math.random() * INGREDIENT_LIST.length)];
    const qty = 3 + Math.floor(Math.random() * 4);
    const offerPrice = Math.round(prices[ing.id] * 1.35 * 10) / 10;
    return {
      id: `b2b-${Date.now()}-${idx}`,
      buyerName: buyer,
      ingredientId: ing.id,
      qty,
      offerPrice,
      status: 'pending',
    };
  });
}
