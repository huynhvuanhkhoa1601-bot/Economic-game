import type { BilingualText, Language, Phase } from '@shared/types';

export function t(text: BilingualText, lang: Language): string {
  return text[lang];
}

export const PHASE_LABELS: Record<Phase, BilingualText> = {
  LOBBY: { en: 'Lobby & Setup', vi: 'Phòng chờ & Cấu hình' },
  WHOLESALE: { en: '1. Wholesale', vi: '1. Nhập sỉ' },
  AWAITING_DINER: { en: '2. Diner & Event', vi: '2. Công bố khách & sự kiện' },
  STRATEGY: { en: '3. Strategy', vi: '3. Lập chiến lược' },
  B2B_MARKET: { en: '4. B2B Market', vi: '4. Chợ B2B & Trả giá' },
  COOKING: { en: '5. Cooking', vi: '5. Nấu món' },
  SERVING: { en: '6. Serving', vi: '6. Bày trí & Định giá' },
  JUDGING: { en: '7. Judging', vi: '7. Thực khách chấm điểm' },
  DEBRIEF: { en: 'Kolb Debrief', vi: 'Tổng kết khoa học (Kolb)' },
  ENDED: { en: 'Finished · Survey', vi: 'Kết thúc · Khảo sát' },
};

export const UI_COPY = {
  title: { en: 'Market Frenzy', vi: 'Cuộc Chiến Chợ Búa' },
  subtitle: { en: 'The Science Inside the Market', vi: 'Khoa học đằng sau khu chợ Việt' },
  hostRole: { en: 'Host Lecturer', vi: 'Giảng viên (Host)' },
  sellerRole: { en: 'Seller Team', vi: 'Đội Tiểu thương' },
  restaurantRole: { en: 'Restaurant Team', vi: 'Đội Nhà hàng' },
  scienceLibrary: { en: 'The Science & 15 References', vi: 'Khoa học & 15 Trích dẫn' },
  roomCode: { en: 'Room Code', vi: 'Mã phòng' },
  round: { en: 'Round', vi: 'Vòng' },
  wallet: { en: 'Shared Wallet', vi: 'Ví chung đội' },
  stockRoom: { en: 'Stock & Lot Book', vi: 'Kho & Sổ lô' },
  wholesaleBoard: { en: 'Supplier Price Board', vi: 'Bảng giá sỉ Supplier' },
  tryInClass: { en: 'Try it in class', vi: 'Gợi mở thảo luận lớp' },
  theScience: { en: 'The Science', vi: 'Cơ sở khoa học' },
  inTheCode: { en: 'In the Code', vi: 'Công thức trong hệ thống' },
  noChange: { en: 'no change', vi: 'không đổi' },
};
