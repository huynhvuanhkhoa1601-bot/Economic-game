import type {
  AffinityLevel,
  ApaReference,
  DinerConfig,
  DinerId,
  DishConfig,
  DishId,
  EventId,
  GameConfig,
  IngredientConfig,
  IngredientId,
  MarketEventConfig,
  PlatingConfig,
  PlatingReactionKey,
  PlatingStyle,
  PromoPreset,
  ShockStrength,
  SpendTier,
} from './types';

export const AFFINITY_MULTIPLIERS: Record<AffinityLevel, number> = {
  refuses: 0,
  dislikes: 0.65,
  so_so: 0.8,
  okay: 0.9,
  neutral: 1.0,
  likes: 1.15,
  loves: 1.3,
  favourite: 1.5,
};

export const SPEND_MULTIPLIERS: Record<SpendTier, number> = {
  tight: 0.8,
  modest: 0.95,
  average: 1.05,
  comfortable: 1.2,
  generous: 1.4,
};

export const DEFAULT_SHOCK_MULTIPLIERS: Record<ShockStrength, number> = {
  mild: 0.15,
  clear: 0.3,
  strong: 0.5,
};

export const DEFAULT_PLATING_MULTIPLIERS: Record<PlatingReactionKey, number> = {
  strong_down: 0.8,
  slight_down: 0.9,
  neutral: 1.0,
  slight_up: 1.1,
  strong_up: 1.25,
};

export const INGREDIENT_ORDER: IngredientId[] = [
  'rice',
  'rice_noodles',
  'rice_paper',
  'beef',
  'chicken',
  'shrimp',
  'tofu',
  'fresh_herbs',
  'tomato',
  'garlic',
];

export const DEFAULT_INGREDIENTS: Record<IngredientId, IngredientConfig> = {
  rice_paper: {
    id: 'rice_paper',
    name: { en: 'Rice paper', vi: 'Bánh tráng' },
    costLevel: 1,
    typicalPrice: 1,
    minPrice: 0.5,
    maxPrice: 1.5,
    floorPrice: 0.5,
  },
  fresh_herbs: {
    id: 'fresh_herbs',
    name: { en: 'Fresh herbs', vi: 'Rau thơm' },
    costLevel: 1,
    typicalPrice: 1,
    minPrice: 0.5,
    maxPrice: 1.5,
    floorPrice: 0.5,
  },
  tomato: {
    id: 'tomato',
    name: { en: 'Tomato', vi: 'Cà chua' },
    costLevel: 1,
    typicalPrice: 1,
    minPrice: 0.5,
    maxPrice: 1.5,
    floorPrice: 0.5,
  },
  garlic: {
    id: 'garlic',
    name: { en: 'Garlic', vi: 'Tỏi' },
    costLevel: 1,
    typicalPrice: 1,
    minPrice: 0.5,
    maxPrice: 1.5,
    floorPrice: 0.5,
  },
  rice: {
    id: 'rice',
    name: { en: 'Rice', vi: 'Cơm / Gạo' },
    costLevel: 2,
    typicalPrice: 2,
    minPrice: 1.5,
    maxPrice: 2.5,
    floorPrice: 1,
  },
  rice_noodles: {
    id: 'rice_noodles',
    name: { en: 'Rice noodles', vi: 'Bún tươi' },
    costLevel: 2,
    typicalPrice: 2,
    minPrice: 1.5,
    maxPrice: 2.5,
    floorPrice: 1,
  },
  tofu: {
    id: 'tofu',
    name: { en: 'Tofu', vi: 'Đậu hũ' },
    costLevel: 2,
    typicalPrice: 2,
    minPrice: 1.5,
    maxPrice: 2.5,
    floorPrice: 1,
  },
  chicken: {
    id: 'chicken',
    name: { en: 'Chicken', vi: 'Thịt gà' },
    costLevel: 3,
    typicalPrice: 3,
    minPrice: 2.5,
    maxPrice: 3.5,
    floorPrice: 1.5,
  },
  shrimp: {
    id: 'shrimp',
    name: { en: 'Shrimp', vi: 'Tôm tươi' },
    costLevel: 3,
    typicalPrice: 3,
    minPrice: 2.5,
    maxPrice: 3.5,
    floorPrice: 1.5,
  },
  beef: {
    id: 'beef',
    name: { en: 'Beef', vi: 'Thịt bò' },
    costLevel: 4,
    typicalPrice: 4,
    minPrice: 3.5,
    maxPrice: 4.5,
    floorPrice: 2,
  },
};

export const DISH_ORDER: DishId[] = [
  'veg_fried_rice',
  'tofu_soup',
  'spring_rolls',
  'chicken_noodles',
  'chicken_rice',
  'hue_beef_noodles',
  'shaking_beef',
];

export const DISHES: Record<DishId, DishConfig> = {
  veg_fried_rice: {
    id: 'veg_fried_rice',
    name: { en: 'Vegetarian Fried Rice', vi: 'Cơm chiên chay' },
    tier: 'everyday',
    tierBars: 2,
    recipe: { rice: 1, tofu: 1, tomato: 1, fresh_herbs: 1, garlic: 1 },
    dietaryTags: { en: 'Vegan / Plant-based', vi: 'Thuần chay' },
    isVegan: true,
    isBeef: false,
  },
  tofu_soup: {
    id: 'tofu_soup',
    name: { en: 'Tofu & Tomato Soup', vi: 'Canh đậu hũ cà chua' },
    tier: 'everyday',
    tierBars: 2,
    recipe: { tofu: 1, tomato: 2, fresh_herbs: 1, garlic: 1 },
    dietaryTags: { en: 'Vegan / Light broth', vi: 'Thuần chay / Thanh đạm' },
    isVegan: true,
    isBeef: false,
  },
  spring_rolls: {
    id: 'spring_rolls',
    name: { en: 'Shrimp Spring Rolls', vi: 'Gỏi cuốn tôm' },
    tier: 'everyday',
    tierBars: 2,
    recipe: { shrimp: 1, rice_paper: 1, rice_noodles: 1, fresh_herbs: 1 },
    dietaryTags: { en: 'Seafood / Fresh', vi: 'Hải sản / Tươi mát' },
    isVegan: false,
    isBeef: false,
  },
  chicken_noodles: {
    id: 'chicken_noodles',
    name: { en: 'Grilled Chicken Noodles', vi: 'Bún gà nướng' },
    tier: 'everyday',
    tierBars: 2,
    recipe: { chicken: 1, rice_noodles: 1, fresh_herbs: 1, garlic: 1 },
    dietaryTags: { en: 'Poultry / Balanced', vi: 'Thịt gà / Cân bằng' },
    isVegan: false,
    isBeef: false,
  },
  chicken_rice: {
    id: 'chicken_rice',
    name: { en: 'Crispy Chicken Rice', vi: 'Cơm gà xối mỡ' },
    tier: 'everyday',
    tierBars: 2,
    recipe: { chicken: 1, rice: 1, tomato: 1, garlic: 1 },
    dietaryTags: { en: 'Poultry / Fried & filling', vi: 'Thịt gà / Đồ chiên no bụng' },
    isVegan: false,
    isBeef: false,
  },
  hue_beef_noodles: {
    id: 'hue_beef_noodles',
    name: { en: 'Huế Spicy Beef Noodles', vi: 'Bún bò Huế' },
    tier: 'premium',
    tierBars: 4,
    recipe: { rice_noodles: 1, beef: 1, shrimp: 1, fresh_herbs: 1, garlic: 1 },
    dietaryTags: { en: 'Beef + Shrimp / Spicy', vi: 'Bò + Tôm / Cay đậm đà' },
    isVegan: false,
    isBeef: true,
  },
  shaking_beef: {
    id: 'shaking_beef',
    name: { en: 'Shaking Beef', vi: 'Bò lúc lắc' },
    tier: 'top',
    tierBars: 5,
    recipe: { beef: 2, rice: 1, tomato: 1, fresh_herbs: 1, garlic: 1 },
    dietaryTags: { en: 'Premium double-beef', vi: 'Thịt bò cao cấp (2 phần bò)' },
    isVegan: false,
    isBeef: true,
  },
};

export const EVENT_ORDER: EventId[] = [
  'mekong_floods',
  'foot_and_mouth',
  'hcmc_food_festival',
  'cheap_seafood',
  'truck_strike',
  'bumper_harvest',
  'viral_hue_noodles',
  'sudden_inflation',
];

export const DEFAULT_EVENTS: Record<EventId, MarketEventConfig> = {
  mekong_floods: {
    id: 'mekong_floods',
    name: { en: 'Mekong Delta Floods', vi: 'Lũ lụt Đồng bằng Sông Cửu Long' },
    summary: {
      en: 'Flooding disrupts southern farms: fresh herbs and tomatoes grow scarce, pushing wholesale prices up.',
      vi: 'Lũ làm gián đoạn nông sản miền Tây: rau thơm và cà chua khan hiếm, giá sỉ tăng rõ rệt.',
    },
    enabled: true,
    supplyShock: { ingredients: ['fresh_herbs', 'tomato'], direction: 'up', strength: 'clear' },
    tryInClass: {
      en: 'During the Floods, herbs cost more but no diner pays more. Who absorbs the extra cost?',
      vi: 'Trong đợt lũ, rau thơm đắt hơn nhưng thực khách không trả thêm tiền. Ai là người gánh phần chi phí tăng thêm đó?',
    },
  },
  foot_and_mouth: {
    id: 'foot_and_mouth',
    name: { en: 'Foot-and-Mouth Outbreak', vi: 'Dịch lở mồm long móng' },
    summary: {
      en: 'Cattle supply shrinks sharply (+50% beef cost) while nervous diners cut back on beef dishes.',
      vi: 'Nguồn cung thịt bò giảm mạnh (+50% giá bò), đồng thời thực khách dè dặt với các món từ bò.',
    },
    enabled: true,
    supplyShock: { ingredients: ['beef'], direction: 'up', strength: 'strong' },
    demandShock: { dishes: ['hue_beef_noodles', 'shaking_beef'], direction: 'down', strength: 'clear' },
    tryInClass: {
      en: 'Beef costs jumped while diner demand for beef fell at the same time. Which teams still tried to cook beef — and why?',
      vi: 'Giá bò vừa tăng mạnh vừa bị thực khách quay lưng. Đội nào vẫn chọn nấu món bò và kết quả ra sao?',
    },
  },
  hcmc_food_festival: {
    id: 'hcmc_food_festival',
    name: { en: 'HCMC Food Festival', vi: 'Lễ hội Ẩm thực TP.HCM' },
    summary: {
      en: 'Festival buzz sweeps the market: diners are eager to spend more across every dish on the menu.',
      vi: 'Không khí lễ hội lan tỏa khắp chợ: thực khách sẵn sàng chi mạnh tay hơn cho mọi món ăn.',
    },
    enabled: true,
    demandShock: { dishes: 'all', direction: 'up', strength: 'clear' },
    tryInClass: {
      en: 'Demand shifted right while wholesale prices stayed flat. Did Sellers capture the festival premium through B2B haggling, or did Restaurants keep it?',
      vi: 'Cầu tăng mạnh trong khi giá sỉ giữ nguyên. Tiểu thương có đòi được giá B2B cao hơn không, hay Nhà hàng hưởng trọn phần thặng dư?',
    },
  },
  cheap_seafood: {
    id: 'cheap_seafood',
    name: { en: 'Cheap Imported Seafood', vi: 'Hải sản nhập khẩu giá rẻ' },
    summary: {
      en: 'A wave of low-cost imported shrimp floods wholesale stalls, lowering shrimp costs clearly.',
      vi: 'Lô tôm nhập khẩu giá rẻ tràn ngập chợ đầu mối, kéo giá sỉ tôm giảm rõ rệt.',
    },
    enabled: true,
    supplyShock: { ingredients: ['shrimp'], direction: 'down', strength: 'clear' },
    tryInClass: {
      en: 'Shrimp became 30% cheaper at wholesale, yet diner WTP did not fall. Did lower input cost widen margins or trigger a B2B price war?',
      vi: 'Giá sỉ tôm giảm 30% nhưng WTP của khách không giảm. Chi phí giảm giúp tăng biên lợi nhuận hay khiến các Tiểu thương phá giá?',
    },
  },
  truck_strike: {
    id: 'truck_strike',
    name: { en: "Truck Drivers' Strike", vi: 'Đình công tài xế vận tải' },
    summary: {
      en: 'Freight bottlenecks hit dry staples hard: wholesale prices for rice and rice noodles surge.',
      vi: 'Vận chuyển ách tắc đánh mạnh vào nhóm lương thực: giá sỉ gạo và bún tăng vọt.',
    },
    enabled: true,
    supplyShock: { ingredients: ['rice_noodles', 'rice'], direction: 'up', strength: 'strong' },
    tryInClass: {
      en: 'Rice and noodles sit inside almost every recipe. Which dishes remained profitable when staple logistics spiked?',
      vi: 'Gạo và bún có mặt trong hầu hết công thức. Món nào vẫn giữ được biên lợi nhuận tốt khi chi phí vận chuyển tăng vọt?',
    },
  },
  bumper_harvest: {
    id: 'bumper_harvest',
    name: { en: 'Bumper Harvest', vi: 'Vụ mùa bội thu' },
    summary: {
      en: 'Sunny weather delivers overflowing baskets of fresh herbs and garlic at wholesale discounts.',
      vi: 'Thời tiết thuận lợi mang về những sọt rau thơm và tỏi đầy ắp với giá sỉ rẻ hơn hẳn.',
    },
    enabled: true,
    supplyShock: { ingredients: ['fresh_herbs', 'garlic'], direction: 'down', strength: 'clear' },
    tryInClass: {
      en: 'Herbs and garlic are cheap per unit but appear in nearly all dishes. How much did a 30% drop actually move total recipe cost?',
      vi: 'Rau thơm và tỏi rẻ nhưng xuất hiện ở hầu hết món. Mức giảm 30% thực sự tác động bao nhiêu đến tổng giá vốn một món ăn?',
    },
  },
  viral_hue_noodles: {
    id: 'viral_hue_noodles',
    name: { en: 'Viral Huế Noodles Trend', vi: 'Trào lưu Bún bò Huế gây sốt mạng' },
    summary: {
      en: 'A viral street-food video sends cravings soaring specifically for Huế Spicy Beef Noodles.',
      vi: 'Video ẩm thực đường phố gây sốt khiến thực khách sẵn sàng trả cao hơn hẳn cho món Bún bò Huế.',
    },
    enabled: true,
    demandShock: { dishes: ['hue_beef_noodles'], direction: 'up', strength: 'clear' },
    tryInClass: {
      en: 'What happened if the diner walking in was vegan or refused spicy beef even during a viral Huế noodles trend?',
      vi: 'Chuyện gì xảy ra nếu thực khách bước vào chợ là người ăn chay hoặc không ăn cay ngay giữa cơn sốt Bún bò Huế?',
    },
  },
  sudden_inflation: {
    id: 'sudden_inflation',
    name: { en: 'Sudden Inflation', vi: 'Lạm phát đột ngột' },
    summary: {
      en: 'Protein prices jump (beef, chicken, shrimp) while cash-strapped diners tighten what they will pay on all dishes.',
      vi: 'Giá nhóm đạm (bò, gà, tôm) tăng mạnh trong khi thực khách thắt chặt chi tiêu trên toàn thực đơn.',
    },
    enabled: true,
    supplyShock: { ingredients: ['beef', 'chicken', 'shrimp'], direction: 'up', strength: 'strong' },
    demandShock: { dishes: 'all', direction: 'down', strength: 'clear' },
    tryInClass: {
      en: 'Under stagflation (higher protein cost + lower diner WTP), did shifting to vegetarian dishes outperform premium beef?',
      vi: 'Khi giá thịt tăng mạnh còn sức mua giảm, chuyển sang món chay có mang lại lợi nhuận tốt hơn món bò cao cấp không?',
    },
  },
};

export const DINER_ORDER: DinerId[] = [
  'teacher_ngoc',
  'driver_minh',
  'student_linh',
  'devotee_hang',
  'trainer_bao',
  'tu_family',
  'tourist_jake',
  'office_quang',
  'little_minh',
  'uncle_tam',
];

export const DEFAULT_DINERS: Record<DinerId, DinerConfig> = {
  teacher_ngoc: {
    id: 'teacher_ngoc',
    name: { en: 'Teacher Ngọc', vi: 'Cô giáo Ngọc' },
    shortRole: { en: 'Literature Lecturer · Huế Roots', vi: 'Giảng viên Văn · Gốc Huế' },
    clues: {
      tastes: {
        en: 'Eats balanced, loves traditional flavours, proud Huế roots.',
        vi: 'Ăn uống cân bằng, mê hương vị truyền thống, mang gốc gác cố đô Huế.',
      },
      income: {
        en: 'Steady university salary — willing to pay fair value for quality.',
        vi: 'Thu nhập giảng viên ổn định — sẵn sàng trả xứng đáng cho món ngon.',
      },
      medicalNote: {
        en: 'Prediabetic: watches white rice and deep-fried foods.',
        vi: 'Tiền tiểu đường: hạn chế cơm trắng và đồ chiên nhiều dầu mỡ.',
      },
      backstory: [
        { en: 'Grew up along the Perfume River before moving south to teach.', vi: 'Lớn lên bên sông Hương trước khi vào Nam giảng dạy.' },
        { en: 'Just finished a three-hour morning seminar and wants something comforting yet tidy.', vi: 'Vừa kết thúc ca giảng sáng 3 tiếng, muốn bữa trưa ấm bụng mà gọn gàng.' },
        { en: 'Notices clean porcelain and colour harmony the moment a bowl hits the table.', vi: 'Rất để ý sự sạch sẽ và cách phối màu hài hòa ngay khi món ăn được dọn ra.' },
      ],
    },
    spendTier: 'average',
    affinities: {
      veg_fried_rice: 'so_so',
      tofu_soup: 'okay',
      spring_rolls: 'okay',
      chicken_noodles: 'okay',
      chicken_rice: 'so_so',
      hue_beef_noodles: 'favourite',
      shaking_beef: 'likes',
    },
    platingReactions: {
      rustic: 'neutral',
      harmonious: 'strong_up',
      refined: 'slight_up',
    },
  },
  driver_minh: {
    id: 'driver_minh',
    name: { en: 'Driver Minh', vi: 'Tài xế Minh' },
    shortRole: { en: 'Ride-hailing Rider · Always Moving', vi: 'Tài xế công nghệ · Luôn vội vã' },
    clues: {
      tastes: {
        en: 'Starving after morning rides — wants hearty meat and filling portions.',
        vi: 'Đói cồn cào sau loạt cuốc sáng — thích món nhiều thịt, no chắc bụng.',
      },
      income: {
        en: 'Modest daily earnings — checks value per dollar closely.',
        vi: 'Thu nhập chạy xe vừa phải — tính toán kỹ độ no so với giá tiền.',
      },
      medicalNote: {
        en: 'No allergies or dietary limits; eats everything.',
        vi: 'Không dị ứng, không kiêng cữ; ăn được mọi món.',
      },
      backstory: [
        { en: 'Logged 14 trips in midday heat and parked his motorbike right outside the market.', vi: 'Đã chạy 14 cuốc giữa trưa nắng và dựng xe ngay sát cổng chợ.' },
        { en: 'Has 15 minutes before lunch rush pings start again.', vi: 'Chỉ có 15 phút nghỉ trước khi đơn giao trưa đổ về dồn dập.' },
        { en: 'Trusts a full takeaway box; tiny artsy portions look like "three bites" to him.', vi: 'Ưa hộp giấy/đĩa bình dân đầy đặn; đĩa cầu kỳ nhiều khoảng trống khiến anh thấy "ăn ba miếng là hết".' },
      ],
    },
    spendTier: 'modest',
    affinities: {
      veg_fried_rice: 'so_so',
      tofu_soup: 'so_so',
      spring_rolls: 'okay',
      chicken_noodles: 'likes',
      chicken_rice: 'likes',
      hue_beef_noodles: 'loves',
      shaking_beef: 'favourite',
    },
    platingReactions: {
      rustic: 'strong_up',
      harmonious: 'neutral',
      refined: 'strong_down',
    },
  },
  student_linh: {
    id: 'student_linh',
    name: { en: 'Student Linh', vi: 'Sinh viên Linh' },
    shortRole: { en: 'University Sophomore · Vegan', vi: 'Sinh viên năm 2 · Ăn thuần chay' },
    clues: {
      tastes: {
        en: 'Strict vegan for animal welfare — plant-based dishes only.',
        vi: 'Ăn thuần chay nghiêm ngặt vì phúc lợi động vật — chỉ ăn món thực vật.',
      },
      income: {
        en: 'Tight student allowance — hunts for affordable everyday meals.',
        vi: 'Ngân sách sinh viên eo hẹp — luôn ưu tiên món bình dân hợp túi tiền.',
      },
      medicalNote: {
        en: 'Zero meat or seafood: refuses beef, chicken, and shrimp at any price.',
        vi: 'Tuyệt đối không thịt hay hải sản: từ chối mọi món có bò, gà, tôm ở bất kỳ giá nào.',
      },
      backstory: [
        { en: 'Carries a reusable bottle and brings classmates to campus sustainability talks.', vi: 'Luôn mang bình nước cá nhân và tích cực tham gia câu lạc bộ sống xanh.' },
        { en: 'Walked over after econometrics class looking for a clean, fresh vegetarian lunch.', vi: 'Vừa tan tiết Kinh tế lượng, ghé chợ tìm bữa chay tươi sạch.' },
        { en: 'Appreciates neat, colourful bowls without pretentious luxury styling.', vi: 'Thích bát đĩa gọn gàng, phối màu rau xanh tươi mát hơn là kiểu sang chảnh cầu kỳ.' },
      ],
    },
    spendTier: 'tight',
    affinities: {
      veg_fried_rice: 'loves',
      tofu_soup: 'loves',
      spring_rolls: 'refuses',
      chicken_noodles: 'refuses',
      chicken_rice: 'refuses',
      hue_beef_noodles: 'refuses',
      shaking_beef: 'refuses',
    },
    platingReactions: {
      rustic: 'neutral',
      harmonious: 'strong_up',
      refined: 'slight_down',
    },
  },
  devotee_hang: {
    id: 'devotee_hang',
    name: { en: 'Devotee Hằng', vi: 'Phật tử Hằng' },
    shortRole: { en: 'Lifelong Buddhist Vegetarian', vi: 'Người tu tập ăn chay trường' },
    clues: {
      tastes: {
        en: 'Lifelong vegetarian who treasures mindful, delicate plant-based cuisine.',
        vi: 'Ăn chay trường lâu năm, trân trọng ẩm thực thực vật thanh tịnh và tinh tế.',
      },
      income: {
        en: 'Comfortable retirement savings — happily pays more for serene presentation.',
        vi: 'Tài chính dư dả — sẵn lòng chi cao cho món chay chuẩn mực, trang nhã.',
      },
      medicalNote: {
        en: 'Strict vegetarian: refuses all beef, chicken, and shrimp dishes.',
        vi: 'Ăn chay trường tuyệt đối: từ chối toàn bộ 5 món có thịt hoặc tôm.',
      },
      backstory: [
        { en: 'Just returned from morning temple chants on the first day of the lunar month.', vi: 'Vừa từ chùa về sau buổi tụng kinh sáng mùng Một.' },
        { en: 'Treats lunch as a quiet ritual rather than a rush.', vi: 'Xem bữa ăn là khoảnh khắc tĩnh tâm chứ không ăn vội vàng.' },
        { en: 'Plastic boxes feel careless to her; artful, intentional plating elevates the whole meal.', vi: 'Không thích hộp nhựa qua loa; cách bày trí nghệ thuật, chỉn chu làm bà đặc biệt hài lòng.' },
      ],
    },
    spendTier: 'comfortable',
    affinities: {
      veg_fried_rice: 'loves',
      tofu_soup: 'favourite',
      spring_rolls: 'refuses',
      chicken_noodles: 'refuses',
      chicken_rice: 'refuses',
      hue_beef_noodles: 'refuses',
      shaking_beef: 'refuses',
    },
    platingReactions: {
      rustic: 'strong_down',
      harmonious: 'slight_up',
      refined: 'strong_up',
    },
  },
  trainer_bao: {
    id: 'trainer_bao',
    name: { en: 'Trainer Bảo', vi: 'HLV Thể hình Bảo' },
    shortRole: { en: 'Fitness Coach · High-Protein Focus', vi: 'Huấn luyện viên Gym · Ưu tiên đạm cao' },
    clues: {
      tastes: {
        en: 'Chases high protein — double beef and lean poultry top his list.',
        vi: 'Ưu tiên hàm lượng đạm cao — đặc biệt mê thịt bò và thịt gà nạc.',
      },
      income: {
        en: 'Comfortable personal-training income — invests in clean fuel.',
        vi: 'Thu nhập PT khá tốt — sẵn sàng đầu tư cho bữa ăn giàu dinh dưỡng.',
      },
      medicalNote: {
        en: 'Tracks macros; prefers solid protein portions over watery soups.',
        vi: 'Theo dõi sát khẩu phần macro; thích phần đạm chắc hơn là món nước ít thịt.',
      },
      backstory: [
        { en: 'Coached four back-to-back strength sessions before jogging to the food stalls.', vi: 'Vừa dạy liền 4 ca tập tạ trước khi ghé chợ nạp năng lượng.' },
        { en: 'Needs a real post-workout plate that looks balanced and substantial.', vi: 'Cần đĩa đồ ăn sau tập vừa đủ chất vừa trông gọn gàng, sạch sẽ.' },
        { en: 'Likes clean porcelain with bright herbs, and dislikes tiny fine-dining portions.', vi: 'Thích bày trí hài hòa trên sứ trắng, không hợp kiểu trang trí ít ỏi.' },
      ],
    },
    spendTier: 'comfortable',
    affinities: {
      veg_fried_rice: 'so_so',
      tofu_soup: 'okay',
      spring_rolls: 'likes',
      chicken_noodles: 'likes',
      chicken_rice: 'okay',
      hue_beef_noodles: 'loves',
      shaking_beef: 'favourite',
    },
    platingReactions: {
      rustic: 'slight_up',
      harmonious: 'strong_up',
      refined: 'slight_down',
    },
  },
  tu_family: {
    id: 'tu_family',
    name: { en: 'The Tú Family', vi: 'Gia đình anh Tú' },
    shortRole: { en: 'Parents & Young Kids · Weekend Outing', vi: 'Gia đình có con nhỏ · Ăn cuối tuần' },
    clues: {
      tastes: {
        en: 'Balanced tastes across the table — everyone agrees on tender shaking beef.',
        vi: 'Khẩu vị đa dạng hài hòa — cả nhà đặc biệt yêu thích bò lúc lắc.',
      },
      income: {
        en: 'Comfortable dual-income household — values trust and hygiene.',
        vi: 'Thu nhập gia đình ổn định — đặt tiêu chí sạch sẽ, đáng tin lên hàng đầu.',
      },
      medicalNote: {
        en: 'No strict bans, though overly spicy bowls are less popular with the kids.',
        vi: 'Ăn được cả 7 món, nhưng món quá cay sẽ kém hấp dẫn hơn với trẻ nhỏ.',
      },
      backstory: [
        { en: 'Strolling through the market together after Saturday morning swimming lessons.', vi: 'Cả nhà dạo chợ trưa sau buổi học bơi sáng cuối tuần.' },
        { en: 'Parents scan every stall for clean white dishware and fresh green garnishes.', vi: 'Bố mẹ rất để ý bát sứ sạch sẽ và rau tươi để yên tâm cho con ăn.' },
        { en: 'A trustworthy, well-arranged family plate beats rushed plastic takeaway.', vi: 'Đĩa ăn hài hòa, sạch mắt chiếm cảm tình hơn hẳn hộp nhựa bình dân.' },
      ],
    },
    spendTier: 'comfortable',
    affinities: {
      veg_fried_rice: 'likes',
      tofu_soup: 'okay',
      spring_rolls: 'likes',
      chicken_noodles: 'likes',
      chicken_rice: 'likes',
      hue_beef_noodles: 'okay',
      shaking_beef: 'favourite',
    },
    platingReactions: {
      rustic: 'slight_down',
      harmonious: 'strong_up',
      refined: 'neutral',
    },
  },
  tourist_jake: {
    id: 'tourist_jake',
    name: { en: 'Tourist Jake', vi: 'Du khách Jake' },
    shortRole: { en: 'Food Traveller · Camera Ready', vi: 'Du khách mê ẩm thực · Thích chụp ảnh' },
    clues: {
      tastes: {
        en: 'Obsessed with iconic Vietnamese dishes — Huế beef noodles, shaking beef, and spring rolls.',
        vi: 'Say mê đặc sản Việt Nam — đặc biệt là bún bò Huế, bò lúc lắc và gỏi cuốn.',
      },
      income: {
        en: 'Generous holiday budget — happily splurges on memorable culinary experiences.',
        vi: 'Ngân sách du lịch rộng rãi — sẵn sàng chi mạnh cho trải nghiệm ẩm thực ấn tượng.',
      },
      medicalNote: {
        en: 'Adventurous eater with zero dietary restrictions.',
        vi: 'Thích trải nghiệm mọi hương vị, không kiêng khem.',
      },
      backstory: [
        { en: 'Flew in from Melbourne with a food blog checklist in his notebook.', vi: 'Bay từ Melbourne sang với danh sách món ngon Việt Nam kín sổ tay.' },
        { en: 'Takes photos of every dish before picking up chopsticks.', vi: 'Luôn chụp ảnh món ăn trước khi cầm đũa thưởng thức.' },
        { en: 'Elevated artistic plating makes his travel story — and unlocks his top spend.', vi: 'Bày trí nghệ thuật, bắt mắt khiến anh cực kỳ sẵn lòng trả giá cao.' },
      ],
    },
    spendTier: 'generous',
    affinities: {
      veg_fried_rice: 'so_so',
      tofu_soup: 'okay',
      spring_rolls: 'loves',
      chicken_noodles: 'loves',
      chicken_rice: 'likes',
      hue_beef_noodles: 'favourite',
      shaking_beef: 'favourite',
    },
    platingReactions: {
      rustic: 'slight_up',
      harmonious: 'neutral',
      refined: 'strong_up',
    },
  },
  office_quang: {
    id: 'office_quang',
    name: { en: 'Office Worker Quang', vi: 'Nhân viên văn phòng Quang' },
    shortRole: { en: 'District 1 Analyst · Quick Lunch', vi: 'Nhân viên Quận 1 · Bữa trưa nhanh gọn' },
    clues: {
      tastes: {
        en: 'Practical lunch eater — loves crispy chicken rice, beef noodles, and shaking beef.',
        vi: 'Thực tế và gọn gàng — chuộng cơm gà xối mỡ, bún bò và bò lúc lắc.',
      },
      income: {
        en: 'Average office salary — fair everyday spender.',
        vi: 'Lương văn phòng trung bình — chi tiêu hợp lý cho bữa trưa công sở.',
      },
      medicalNote: {
        en: 'No dietary limits; prefers warm, satisfying midday dishes.',
        vi: 'Không hạn chế khẩu phần; thích bữa trưa nóng sốt, no bụng.',
      },
      backstory: [
        { en: 'Slipped out of a spreadsheet review with 35 minutes before his next call.', vi: 'Tranh thủ ra ngoài 35 phút giữa hai cuộc họp dày đặc.' },
        { en: 'Prefers fast, no-fuss service he can eat straightaway.', vi: 'Ưa phong cách phục vụ nhanh gọn, thực tế, không rườm rà.' },
        { en: 'Slow fine-dining fuss irritates him on a workday; homely street-style hits the spot.', vi: 'Kiểu bày trí cầu kỳ chậm chạp khiến anh sốt ruột; kiểu bình dân gọn gàng lại ghi điểm.' },
      ],
    },
    spendTier: 'average',
    affinities: {
      veg_fried_rice: 'likes',
      tofu_soup: 'okay',
      spring_rolls: 'so_so',
      chicken_noodles: 'likes',
      chicken_rice: 'loves',
      hue_beef_noodles: 'loves',
      shaking_beef: 'loves',
    },
    platingReactions: {
      rustic: 'strong_up',
      harmonious: 'neutral',
      refined: 'slight_down',
    },
  },
  little_minh: {
    id: 'little_minh',
    name: { en: 'Little Minh', vi: 'Bé Minh' },
    shortRole: { en: 'Picky 8-Year-Old · No Spicy Food', vi: 'Em bé 8 tuổi kén ăn · Không ăn cay' },
    clues: {
      tastes: {
        en: 'Loves crispy chicken rice and mild familiar bites; very picky.',
        vi: 'Rất thích cơm gà giòn và các món dễ ăn; cực kỳ kén chọn.',
      },
      income: {
        en: 'Small kid-sized meal budget from mom.',
        vi: 'Ngân sách suất ăn nhỏ cho trẻ em.',
      },
      medicalNote: {
        en: 'Cannot eat spicy food, chewy beef, or hot tomato soup: refuses Tofu Soup, Huế Noodles & Shaking Beef.',
        vi: 'Không ăn được cay, thịt bò dai hay canh cà chua nóng: từ chối Canh đậu hũ, Bún bò Huế và Bò lúc lắc.',
      },
      backstory: [
        { en: 'Wearing a red scarf straight from primary school, excited for lunch.', vi: 'Vẫn đeo khăn quàng đỏ vừa tan học tiểu học, háo hức đi ăn trưa.' },
        { en: 'Eats happily when colours look friendly, neat, and approachable.', vi: 'Rất chịu ăn khi món trông tươi sáng, gọn mắt trên đĩa sứ sạch.' },
        { en: 'Overly fancy gourmet styling scares him off completely.', vi: 'Cách bày trí quá lạ mắt kiểu nhà hàng cao cấp khiến bé không dám ăn.' },
      ],
    },
    spendTier: 'tight',
    affinities: {
      veg_fried_rice: 'okay',
      tofu_soup: 'refuses',
      spring_rolls: 'okay',
      chicken_noodles: 'okay',
      chicken_rice: 'loves',
      hue_beef_noodles: 'refuses',
      shaking_beef: 'refuses',
    },
    platingReactions: {
      rustic: 'slight_down',
      harmonious: 'strong_up',
      refined: 'strong_down',
    },
  },
  uncle_tam: {
    id: 'uncle_tam',
    name: { en: 'Uncle Tâm', vi: 'Chú Tâm Việt kiều' },
    shortRole: { en: 'Returning Home After 20 Years', vi: 'Việt kiều xa quê 20 năm mới về' },
    clues: {
      tastes: {
        en: 'Craves authentic old-Saigon beef flavours — Huế noodles and shaking beef are pure gold.',
        vi: 'Thèm hương vị Sài Gòn xưa — bún bò Huế và bò lúc lắc là chân ái.',
      },
      income: {
        en: 'Generous overseas savings — happily pays top dollar for nostalgia.',
        vi: 'Tài chính rộng rãi — sẵn sàng trả giá rất cao cho hương vị ký ức.',
      },
      medicalNote: {
        en: 'Mild gout, but "willing to risk it" for genuine home flavours!',
        vi: 'Bị gút nhẹ nhưng "chấp nhận liều một bữa" để tìm lại vị ngon quê nhà!',
      },
      backstory: [
        { en: 'Landed in Ho Chi Minh City yesterday after twenty years living abroad.', vi: 'Vừa đáp xuống TP.HCM hôm qua sau 20 năm sống xa quê.' },
        { en: 'Walked straight into the traditional market to smell the herbs and sizzling garlic.', vi: 'Đi thẳng ra chợ truyền thống để nghe mùi rau thơm và tỏi phi.' },
        { en: 'A humble rustic street bowl brings tears to his eyes; stiff fine-dining feels distant.', vi: 'Tô bún bình dân dân dã làm chú xúc động; đĩa kiểu Tây sang trọng lại thấy xa lạ.' },
      ],
    },
    spendTier: 'generous',
    affinities: {
      veg_fried_rice: 'okay',
      tofu_soup: 'okay',
      spring_rolls: 'likes',
      chicken_noodles: 'likes',
      chicken_rice: 'okay',
      hue_beef_noodles: 'favourite',
      shaking_beef: 'favourite',
    },
    platingReactions: {
      rustic: 'strong_up',
      harmonious: 'neutral',
      refined: 'slight_down',
    },
  },
};

export const PLATINGS: Record<PlatingStyle, PlatingConfig> = {
  rustic: {
    id: 'rustic',
    name: { en: 'Rustic', vi: 'Bình dân (Rustic)' },
    description: {
      en: 'Plastic plate or paper box, packed neatly, no garnish. Feels quick, homely and cheap: good for diners in a hurry or feeling nostalgic.',
      vi: 'Đĩa nhựa hoặc hộp giấy, gọn gàng không trang trí cầu kỳ. Cảm giác nhanh, gần gũi, bình dân: hợp khách đang vội hoặc hoài niệm.',
    },
  },
  harmonious: {
    id: 'harmonious',
    name: { en: 'Harmonious', vi: 'Hài hòa (Harmonious)' },
    description: {
      en: 'White porcelain, green herbs against red tomato, placed with intent. Feels clean, pleasing and trustworthy: families, kids, balanced eaters.',
      vi: 'Sứ trắng, phối màu rau xanh nổi trên nền đỏ cà chua có chủ đích. Cảm giác sạch sẽ, hài hòa, đáng tin: hợp gia đình, trẻ em, người ăn cân bằng.',
    },
  },
  refined: {
    id: 'refined',
    name: { en: 'Refined', vi: 'Tinh tế (Refined)' },
    description: {
      en: 'Large plate with open space, stacked height, dots of sauce, trimmed herbs. Feels premium and slow; a hungry diner may find it "too little".',
      vi: 'Đĩa lớn nhiều khoảng trống, xếp cao nghệ thuật, chấm sốt, tỉa rau tinh tế. Cảm giác cao cấp nhưng khách đang đói dễ thấy "quá ít".',
    },
  },
};

export const PROMO_PRESETS: PromoPreset[] = [
  { id: 'buy2get1', buy: 2, get: 1, effectivePct: 67 },
  { id: 'buy3get1', buy: 3, get: 1, effectivePct: 75 },
  { id: 'buy3get2', buy: 3, get: 2, effectivePct: 60 },
  { id: 'buy5get2', buy: 5, get: 2, effectivePct: 71 },
];

export const APA_REFERENCES: ApaReference[] = [
  {
    id: 'breidert2006',
    shortCite: 'Breidert et al., 2006',
    topic: 'Willingness to Pay',
    fullCite:
      'Breidert, C., Hahsler, M., & Reutterer, T. (2006). A review of methods for measuring willingness-to-pay. Innovative Marketing, 2(4), 8–32.',
  },
  {
    id: 'crookall2010',
    shortCite: 'Crookall, 2010',
    topic: 'Simulation & Debriefing',
    fullCite:
      'Crookall, D. (2010). Serious games, debriefing, and simulation/gaming as a discipline. Simulation & Gaming, 41(6), 898–920. https://doi.org/10.1177/1046878110390784',
  },
  {
    id: 'iasb2003',
    shortCite: 'IASB, 2003',
    topic: 'Inventory Costing (IFRS)',
    fullCite:
      'International Accounting Standards Board. (2003). IAS 2 Inventories (revised). IFRS Foundation.',
  },
  {
    id: 'kalyanaram1995',
    shortCite: 'Kalyanaram & Winer, 1995',
    topic: 'Reference Price',
    fullCite:
      'Kalyanaram, G., & Winer, R. S. (1995). Empirical generalizations from reference price research. Marketing Science, 14(3, Suppl.), G161–G169. https://doi.org/10.1287/mksc.14.3.G161',
  },
  {
    id: 'kolb1984',
    shortCite: 'Kolb, 1984',
    topic: 'Experiential Learning',
    fullCite:
      'Kolb, D. A. (1984). Experiential learning: Experience as the source of learning and development. Prentice-Hall.',
  },
  {
    id: 'lawless2010',
    shortCite: 'Lawless & Heymann, 2010',
    topic: 'Food Sensory Science',
    fullCite:
      'Lawless, H. T., & Heymann, H. (2010). Sensory evaluation of food: Principles and practices (2nd ed.). Springer. https://doi.org/10.1007/978-1-4419-6488-5',
  },
  {
    id: 'mankiw2021',
    shortCite: 'Mankiw, 2021',
    topic: 'Supply & Demand',
    fullCite:
      'Mankiw, N. G. (2021). Principles of economics (9th ed.). Cengage Learning.',
  },
  {
    id: 'michel2014',
    shortCite: 'Michel et al., 2014',
    topic: 'Art-Inspired Plating',
    fullCite:
      'Michel, C., Velasco, C., Gatti, E., & Spence, C. (2014). A taste of Kandinsky: Assessing the influence of the artistic visual presentation of food on the dining experience. Flavour, 3, Article 7. https://doi.org/10.1186/2044-7248-3-7',
  },
  {
    id: 'mof2014',
    shortCite: 'Ministry of Finance of Vietnam, 2014',
    topic: 'Circular 200 Accounting',
    fullCite:
      'Ministry of Finance of Vietnam. (2014). Circular No. 200/2014/TT-BTC guiding the corporate accounting regime.',
  },
  {
    id: 'pruitt2003',
    shortCite: 'Pruitt & Grudin, 2003',
    topic: 'Customer Personas',
    fullCite:
      'Pruitt, J., & Grudin, J. (2003). Personas: Practice and theory. In Proceedings of the 2003 Conference on Designing for User Experiences (pp. 1–15). ACM. https://doi.org/10.1145/997078.997089',
  },
  {
    id: 'simon1956',
    shortCite: 'Simon, 1956',
    topic: 'Bounded Rationality',
    fullCite:
      'Simon, H. A. (1956). Rational choice and the structure of the environment. Psychological Review, 63(2), 129–138. https://doi.org/10.1037/h0042769',
  },
  {
    id: 'thaler1985',
    shortCite: 'Thaler, 1985',
    topic: 'Mental Accounting',
    fullCite:
      'Thaler, R. (1985). Mental accounting and consumer choice. Marketing Science, 4(3), 199–214. https://doi.org/10.1287/mksc.4.3.199',
  },
  {
    id: 'tversky1981',
    shortCite: 'Tversky & Kahneman, 1981',
    topic: 'Framing Effects',
    fullCite:
      'Tversky, A., & Kahneman, D. (1981). The framing of decisions and the psychology of choice. Science, 211(4481), 453–458. https://doi.org/10.1126/science.7455683',
  },
  {
    id: 'vlachopoulos2017',
    shortCite: 'Vlachopoulos & Makri, 2017',
    topic: 'Games in Higher Education',
    fullCite:
      'Vlachopoulos, D., & Makri, A. (2017). The effect of games and simulations on higher education: A systematic literature review. International Journal of Educational Technology in Higher Education, 14, Article 22. https://doi.org/10.1186/s41239-017-0062-1',
  },
  {
    id: 'winer1986',
    shortCite: 'Winer, 1986',
    topic: 'Reference Price Model',
    fullCite:
      'Winer, R. S. (1986). A reference price model of brand choice for frequently purchased products. Journal of Consumer Research, 13(2), 250–256. https://doi.org/10.1086/209064',
  },
];

export const SCIENCE_CARDS = [
  {
    chapter: '02',
    color: '#A62626',
    title: { en: 'Reference Price & Menu Markup', vi: 'Giá tham chiếu & Hệ số định giá thực đơn' },
    formula: 'cost = sum(qty × typical_wholesale_price)\nreference_price = round(cost × menu_markup)',
    science: {
      en: 'Buyers compare the price they see with a reference price, and that gap shapes what they choose (Winer, 1986; Kalyanaram & Winer, 1995). One shared markup across all 7 dishes means pricier recipes leave a larger absolute margin.',
      vi: 'Người mua luôn so sánh giá niêm yết với mức giá tham chiếu trong đầu (Winer, 1986; Kalyanaram & Winer, 1995). Dùng chung một hệ số markup cho cả 7 món giúp món giá vốn cao tạo biên lợi nhuận tuyệt đối lớn hơn.',
    },
    tryInClass: {
      en: 'Why do Shaking Beef and Huế Spicy Beef Noodles offer bigger absolute profit margins than everyday dishes under a single markup?',
      vi: 'Vì sao Bò lúc lắc và Bún bò Huế mang lại biên lợi nhuận tuyệt đối lớn hơn các món bình dân khi dùng chung 1 hệ số markup?',
    },
  },
  {
    chapter: '03',
    color: '#B07D22',
    title: { en: 'Supply & Demand Shocks', vi: 'Cú sốc Cung & Cầu' },
    formula: '1 random enabled event / round (no repeats in a row)\neffective_WTP = round(base_WTP × event × plating)',
    science: {
      en: 'Supply shocks shift the supply curve (S → S1) and raise wholesale input costs; demand shocks shift willingness to pay (D → D1) (Mankiw, 2021). Dual shocks force teams to rethink both pricing and menu choice.',
      vi: 'Sốc cung làm dịch chuyển đường cung (S → S1) và thay đổi giá nguyên liệu; sốc cầu làm dịch chuyển mức sẵn lòng chi trả (D → D1) (Mankiw, 2021).',
    },
    tryInClass: {
      en: 'During the Floods, herbs cost more but no diner pays more. Who absorbs the extra cost?',
      vi: 'Trong đợt lũ, rau thơm đắt hơn nhưng thực khách không trả thêm tiền. Ai gánh phần chi phí tăng thêm?',
    },
  },
  {
    chapter: '04',
    color: '#2A4D7C',
    title: { en: 'Willingness to Pay & Personas', vi: 'Mức sẵn lòng chi trả (WTP) & Chân dung khách hàng' },
    formula: 'base_WTP = 0 if affinity == 0 else round(ref_price × affinity × spend)\nbudget = max(base_WTP across 7 dishes)',
    science: {
      en: 'WTP is the maximum a buyer will pay (Breidert et al., 2006). Because exact numbers stay hidden, teams infer demand from four persona clues under bounded rationality (Pruitt & Grudin, 2003; Simon, 1956).',
      vi: 'WTP là mức giá trần người mua sẵn lòng trả (Breidert et al., 2006). Vì số liệu ẩn, các đội phải suy luận cầu từ 4 manh mối chân dung dưới giới hạn lý trí (Pruitt & Grudin, 2003; Simon, 1956).',
    },
    tryInClass: {
      en: 'Which clue on the diner card mattered most this round — dietary restriction, income tier, or backstory?',
      vi: 'Manh mối nào trên thẻ thực khách quan trọng nhất vòng này — chế độ ăn, thu nhập hay câu chuyện tiểu sử?',
    },
  },
  {
    chapter: '05',
    color: '#2D6A4F',
    title: { en: 'Food Sensory Science & Plating', vi: 'Khoa học cảm quan & Nghệ thuật bày trí' },
    formula: 'effective_WTP = round(base_WTP × event × plating)\nplating ∈ {0.80, 0.90, 1.00, 1.10, 1.25} per diner',
    science: {
      en: 'In a dining experiment with 60 people, diners paid roughly twice as much for an art-inspired plating of the same salad (Michel et al., 2014). Sensory science treats appearance as a measurable attribute (Lawless & Heymann, 2010) — yet fancier is not always pricier!',
      vi: 'Thực nghiệm của Michel et al. (2014) chứng minh bày trí nghệ thuật thay đổi đáng kể mức giá khách chấp nhận, nhưng khoa học cảm quan (Lawless & Heymann, 2010) cũng cho thấy sang hơn không phải lúc nào cũng đắt hơn.',
    },
    tryInClass: {
      en: 'Why would a nostalgic diner pay more for a paper box than for fine china?',
      vi: 'Tại sao một thực khách hoài niệm lại sẵn sàng trả nhiều tiền hơn cho hộp giấy bình dân thay vì đĩa sứ cao cấp?',
    },
  },
  {
    chapter: '06',
    color: '#8C532A',
    title: { en: 'Framing & Inventory Costing', vi: 'Hiệu ứng đóng khung & Kế toán giá vốn tồn kho' },
    formula: 'effective_price = unit × buy ÷ (buy + get) >= floor\nCOGS replay: FIFO vs LIFO vs Weighted Average',
    science: {
      en: 'Logically identical deals framed differently can reverse choices (Tversky & Kahneman, 1981; Thaler, 1985). Meanwhile, IFRS IAS 2 (IASB, 2003) and Vietnam Circular 200 (Ministry of Finance, 2014) prohibit LIFO — kept here to show how costing shifts reported profit.',
      vi: 'Cùng một ưu đãi nhưng diễn đạt khác nhau có thể đảo ngược quyết định mua (Tversky & Kahneman, 1981; Thaler, 1985). Trong kế toán, chuẩn IAS 2 (IASB, 2003) và Thông tư 200 (2014) không cho phép LIFO — game vẫn mô phỏng để đối chiếu chênh lệch lợi nhuận.',
    },
    tryInClass: {
      en: 'Which wording did Restaurants pick more often? And on the same dish at the same sale price, why did reported profit differ across FIFO, WA, and LIFO?',
      vi: 'Nhà hàng chọn khung ngôn từ nào nhiều hơn? Và cùng một món, cùng giá bán, vì sao lợi nhuận báo cáo lại chênh lệch giữa FIFO, Bình quân và LIFO?',
    },
  },
  {
    chapter: '07',
    color: '#6E2C59',
    title: { en: 'Experiential Learning (Kolb Cycle)', vi: 'Học tập trải nghiệm theo Chu trình Kolb' },
    formula: '1 Round = Experience → Reflect → Conceptualise → Experiment',
    science: {
      en: 'Games and simulations support learning in higher education (Vlachopoulos & Makri, 2017), but the deepest learning happens in the debrief (Crookall, 2010) as each round completes one Kolb (1984) cycle.',
      vi: 'Trò chơi mô phỏng hỗ trợ mạnh cho giáo dục đại học (Vlachopoulos & Makri, 2017), nhưng kiến thức thực sự đọng lại ở phần tổng kết Debrief (Crookall, 2010) theo Chu trình Kolb (1984).',
    },
    tryInClass: {
      en: 'What single change will your team test in the next round based on this round’s ledger?',
      vi: 'Dựa trên sổ cái vòng vừa rồi, đội bạn sẽ thử nghiệm thay đổi chiến lược nào ở vòng tiếp theo?',
    },
  },
];

export function createDefaultConfig(): GameConfig {
  return {
    menuMarkup: 1.6,
    overpriceWalkawayThreshold: 1.2,
    maxDishesPerRestaurant: 1,
    costingMethod: 'FIFO',
    costingLocked: false,
    startingCashSeller: 40,
    startingCashRestaurant: 45,
    openingStockTargetValue: 30,
    totalRounds: 5,
    timers: {
      WHOLESALE: 180,
      AWAITING_DINER: 60,
      STRATEGY: 180,
      B2B_MARKET: 420,
      COOKING: 180,
      SERVING: 60,
      JUDGING: 30,
    },
    shockMultipliers: { ...DEFAULT_SHOCK_MULTIPLIERS },
    platingMultipliers: { ...DEFAULT_PLATING_MULTIPLIERS },
    ingredients: structuredClone(DEFAULT_INGREDIENTS),
    events: structuredClone(DEFAULT_EVENTS),
    diners: structuredClone(DEFAULT_DINERS),
  };
}
