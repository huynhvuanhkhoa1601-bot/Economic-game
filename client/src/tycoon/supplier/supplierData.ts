import type { SupplierItem, SupplierUpgrade } from './types';

export const SUPPLIER_ITEMS: SupplierItem[] = [
  { id: 'lemons', nameVi: 'Chanh tươi', nameEn: 'Fresh Lemons', emoji: '🍋', basePrice: 0.25, perishable: true, shelfLifeDays: 3 },
  { id: 'sugar', nameVi: 'Đường mía', nameEn: 'Cane Sugar', emoji: '🍬', basePrice: 0.12, perishable: false, shelfLifeDays: 30 },
  { id: 'ice', nameVi: 'Đá viên', nameEn: 'Ice Cubes', emoji: '🧊', basePrice: 0.05, perishable: true, shelfLifeDays: 1 },
  { id: 'cups', nameVi: 'Ly giấy', nameEn: 'Paper Cups', emoji: '🥤', basePrice: 0.06, perishable: false, shelfLifeDays: 99 },
  { id: 'seasonal_fruit', nameVi: 'Trái cây mùa', nameEn: 'Seasonal Fruit', emoji: '🥭', basePrice: 0.40, perishable: true, shelfLifeDays: 2 },
];

export const SUPPLIER_UPGRADES: SupplierUpgrade[] = [
  {
    id: 'cooler',
    nameVi: 'Tủ mát công nghiệp',
    cost: 45,
    capacityBonus: 50,
    spoilageReduction: 0.4,
    descVi: '+50 sức chứa kho & giảm 40% hao hụt hàng tươi.',
  },
  {
    id: 'cold_room',
    nameVi: 'Kho lạnh tiêu chuẩn',
    cost: 110,
    capacityBonus: 150,
    spoilageReduction: 0.75,
    descVi: '+150 sức chứa kho & giảm 75% hao hụt hàng tươi.',
  },
  {
    id: 'sorter',
    nameVi: 'Máy phân loại tự động',
    cost: 80,
    capacityBonus: 100,
    spoilageReduction: 0.2,
    descVi: '+100 sức chứa kho & tăng tốc giao hàng.',
  },
];

export const BUYER_NAMES = [
  { name: 'Sunny Squeeze Café', tier: 'cafe' as const, terms: 'cash' as const },
  { name: 'Bistro 24', tier: 'chain' as const, terms: 'net2' as const },
  { name: 'Quán Chanh vỉa hè #4', tier: 'stand' as const, terms: 'cash' as const },
  { name: 'Sài Gòn Juice Bar', tier: 'cafe' as const, terms: 'cash' as const },
  { name: 'Chuỗi Nhà Hàng Phố', tier: 'chain' as const, terms: 'net2' as const },
];

export const MARKET_NEWS_POOL = [
  { text: 'Mưa bão lớn: Nguồn cung chanh khan hiếm (+35% giá sỉ chanh).', item: 'lemons' as const, mult: 1.35 },
  { text: 'Nắng nóng kỷ lục: Nhu cầu đá viên & ly tăng vọt (+45% giá).', item: 'ice' as const, mult: 1.45 },
  { text: 'Được mùa trái cây: Giá trái cây mùa giảm mạnh (-25%).', item: 'seasonal_fruit' as const, mult: 0.75 },
  { text: 'Giá đường ổn định, nguồn cung dồi dào (-15%).', item: 'sugar' as const, mult: 0.85 },
  { text: 'Thị trường giao thương bình thường, giá cả ổn định.', item: null, mult: 1.0 },
];
