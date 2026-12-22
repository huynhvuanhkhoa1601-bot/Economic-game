import React, { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, HelpCircle, Pin, X } from 'lucide-react';
import { APA_REFERENCES, DEFAULT_EVENTS, INGREDIENT_ORDER, SCIENCE_CARDS } from '@shared/gameConfig';
import type {
  GameConfig,
  IngredientId,
  Language,
  MarketEventConfig,
  PublicDinerView,
  StockLot,
  TeamState,
} from '@shared/types';
import { t, UI_COPY } from '../i18n';
import { CostLevelBars, DinerAvatar, IngredientBadge, ShockBadge } from './MarketVisuals';

export function SupplierChalkboard({
  config,
  prices,
  activeEvent,
  lang,
  canBuy,
  cash,
  onBuy,
}: {
  config: GameConfig;
  prices: Record<IngredientId, number>;
  activeEvent: MarketEventConfig | null;
  lang: Language;
  canBuy?: boolean;
  cash?: number;
  onBuy?: (ingredient: IngredientId, qty: number) => void;
}) {
  const shockedSet = new Set(activeEvent?.supplyShock?.ingredients ?? []);
  const shockDir = activeEvent?.supplyShock?.direction;

  return (
    <div className="chalkboard-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-white/15">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#FAF4E3]">{t(UI_COPY.wholesaleBoard, lang)}</h3>
          <p className="text-xs text-[#D5E1D8]">
            {lang === 'vi'
              ? 'Nhiều vạch phấn đậm hơn = nguyên liệu đắt hơn'
              : 'More bars, darker chalk = pricier ingredient'}
          </p>
        </div>
        {activeEvent?.supplyShock && (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/15 text-[#F6E6A9]">
            {shockDir === 'up' ? '↗' : '↘'} {t(activeEvent.name, lang)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {INGREDIENT_ORDER.map((id) => {
          const ing = config.ingredients[id];
          const price = prices[id] ?? ing.typicalPrice;
          const isShocked = shockedSet.has(id);
          return (
            <div
              key={id}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                isShocked ? 'bg-white/12 border-[#E9D484]/60' : 'bg-black/15 border-white/10'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <IngredientBadge id={id} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#FAF4E3] truncate flex items-center gap-1.5">
                    {t(ing.name, lang)}
                    {isShocked && (
                      <span className={shockDir === 'up' ? 'text-[#FF9E8A]' : 'text-[#9CD4FF]'}>
                        {shockDir === 'up' ? '↗' : '↘'}
                      </span>
                    )}
                  </div>
                  <CostLevelBars level={ing.costLevel} onChalkboard />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-base font-bold text-[#F5E39E]">${price}</span>
                {canBuy && onBuy && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={(cash ?? 0) < price}
                      onClick={() => onBuy(id, 1)}
                      className="px-2.5 py-1.5 rounded-md text-xs font-bold bg-[#D99B26] text-ink hover:bg-[#E7AD3B] disabled:opacity-35"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      disabled={(cash ?? 0) < price * 2}
                      onClick={() => onBuy(id, 2)}
                      className="px-2.5 py-1.5 rounded-md text-xs font-bold bg-[#FAF4E3] text-ink hover:bg-white disabled:opacity-35"
                    >
                      +2
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EventBanner({ event, lang }: { event: MarketEventConfig; lang: Language }) {
  return (
    <div className="paper-card p-4 border-l-4 border-l-lantern">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-semibold text-cinnamon">
            {lang === 'vi' ? 'Sự kiện thị trường vòng này' : 'Active Market Event'}
          </div>
          <h3 className="text-lg font-bold text-ink">{t(event.name, lang)}</h3>
          <p className="text-sm text-muted leading-relaxed">{t(event.summary, lang)}</p>
        </div>

        <div className="flex flex-wrap gap-4 bg-paper px-3.5 py-2.5 rounded-xl border border-[#E0D8C9]">
          <div>
            <div className="text-[11px] font-semibold text-muted mb-1">
              {lang === 'vi' ? 'Phía Cung (Giá sỉ)' : 'Supply Side'}
            </div>
            {event.supplyShock ? (
              <ShockBadge
                direction={event.supplyShock.direction}
                strength={event.supplyShock.strength}
                label={event.supplyShock.ingredients.map((i) => i.replace('_', ' ')).join(', ')}
              />
            ) : (
              <span className="text-xs text-muted">{t(UI_COPY.noChange, lang)}</span>
            )}
          </div>
          <div className="border-l border-[#DDD4C4] pl-4">
            <div className="text-[11px] font-semibold text-muted mb-1">
              {lang === 'vi' ? 'Phía Cầu (WTP khách)' : 'Demand Side'}
            </div>
            {event.demandShock ? (
              <ShockBadge
                direction={event.demandShock.direction}
                strength={event.demandShock.strength}
                label={
                  event.demandShock.dishes === 'all'
                    ? lang === 'vi'
                      ? 'Tất cả 7 món'
                      : 'All dishes'
                    : event.demandShock.dishes.map((d) => d.replace(/_/g, ' ')).join(', ')
                }
              />
            ) : (
              <span className="text-xs text-muted">{t(UI_COPY.noChange, lang)}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Public 4-Clue Diner Profile Card — strictly hides WTP numbers & plating multipliers from students. */
export function DinerClueCard({ diner, lang }: { diner: PublicDinerView; lang: Language }) {
  return (
    <div className="paper-card p-4 sm:p-5 border-t-4 border-t-indigo">
      <div className="flex items-center gap-3.5 mb-3">
        <DinerAvatar id={diner.id} size="lg" />
        <div>
          <div className="text-xs font-semibold text-indigo">
            {lang === 'vi' ? 'Thực khách bước vào chợ' : 'Diner Walking In'}
          </div>
          <h3 className="text-xl font-extrabold text-ink">{t(diner.name, lang)}</h3>
          <p className="text-sm text-muted">{t(diner.shortRole, lang)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-3">
        <div className="bg-paper rounded-xl p-3 border border-[#E2DACB]">
          <div className="text-xs font-bold text-brick mb-1">{lang === 'vi' ? '1. Khẩu vị' : '1. Tastes'}</div>
          <p className="text-sm text-ink leading-snug">{t(diner.clues.tastes, lang)}</p>
        </div>
        <div className="bg-paper rounded-xl p-3 border border-[#E2DACB]">
          <div className="text-xs font-bold text-cinnamon mb-1">{lang === 'vi' ? '2. Mức chi tiêu' : '2. Income & Spend'}</div>
          <p className="text-sm text-ink leading-snug">{t(diner.clues.income, lang)}</p>
        </div>
        <div className="bg-paper rounded-xl p-3 border border-[#E2DACB]">
          <div className="text-xs font-bold text-leaf mb-1">{lang === 'vi' ? '3. Lưu ý Y tế / Kiêng cữ' : '3. Medical / Dietary Note'}</div>
          <p className="text-sm text-ink leading-snug">{t(diner.clues.medicalNote, lang)}</p>
        </div>
      </div>

      <div className="bg-[#F4EFE4] rounded-xl p-3.5 border border-[#DFD7C8]">
        <div className="text-xs font-bold text-indigo mb-1.5">
          {lang === 'vi' ? '4. Câu chuyện thực khách (3 manh mối)' : '4. Three-Part Backstory'}
        </div>
        <ul className="space-y-1 text-sm text-ink list-disc pl-5">
          {diner.clues.backstory.map((line, i) => (
            <li key={i}>{t(line, lang)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function TeamLotBookPanel({
  team,
  config,
  lang,
}: {
  team: TeamState;
  config: GameConfig;
  lang: Language;
}) {
  const counts = {} as Record<IngredientId, number>;
  for (const id of INGREDIENT_ORDER) counts[id] = 0;
  for (const l of team.lots) counts[l.ingredient] += l.qtyRemaining;

  const activeLots: StockLot[] = team.lots.filter((l) => l.qtyRemaining > 0);

  return (
    <div className="space-y-4">
      <div className="paper-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-ink">{lang === 'vi' ? 'Kho nguyên liệu hiện có' : 'Current Stock Room'}</h3>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-paper border border-[#DDD4C4]">
            {lang === 'vi' ? 'Giá vốn:' : 'Costing:'} <strong>{config.costingMethod}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {INGREDIENT_ORDER.map((id) => (
            <div
              key={id}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg border ${
                counts[id] > 0 ? 'bg-paper border-[#D7CEBE]' : 'bg-paper/40 border-[#ECE6DA] opacity-55'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <IngredientBadge id={id} size="sm" />
                <span className="text-xs font-medium truncate">{t(config.ingredients[id].name, lang)}</span>
              </div>
              <span className="font-mono text-sm font-bold text-ink ml-1">{counts[id]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="paper-card p-4">
        <h4 className="font-bold text-sm text-ink mb-2">
          {lang === 'vi' ? 'Sổ Lô Hàng (Lot Book — theo thứ tự nhập)' : 'Team Lot Book (Purchase Batches)'}
        </h4>
        {activeLots.length === 0 ? (
          <p className="text-sm text-muted">
            {lang === 'vi' ? 'Chưa có lô nguyên liệu nào trong kho.' : 'No ingredient lots in stock yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-[#E2DACB]">
                  <th className="py-1.5 pr-3">{lang === 'vi' ? 'Nguyên liệu' : 'Ingredient'}</th>
                  <th className="py-1.5 pr-3">{lang === 'vi' ? 'Vòng' : 'Round'}</th>
                  <th className="py-1.5 pr-3">{lang === 'vi' ? 'Còn lại' : 'Qty'}</th>
                  <th className="py-1.5 pr-3">{lang === 'vi' ? 'Giá gốc' : 'Unit Cost'}</th>
                  <th className="py-1.5">{lang === 'vi' ? 'Nguồn' : 'Source'}</th>
                </tr>
              </thead>
              <tbody>
                {activeLots.map((lot) => (
                  <tr key={lot.lotId} className="border-b border-[#EFEAE0]">
                    <td className="py-1.5 pr-3 font-medium">{t(config.ingredients[lot.ingredient].name, lang)}</td>
                    <td className="py-1.5 pr-3 font-mono text-xs">R{lot.roundPurchased}</td>
                    <td className="py-1.5 pr-3 font-mono font-bold">{lot.qtyRemaining}</td>
                    <td className="py-1.5 pr-3 font-mono text-brick font-semibold">${lot.unitCost}</td>
                    <td className="py-1.5 text-xs text-muted">{lot.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="paper-card p-4">
        <h4 className="font-bold text-sm text-ink mb-2">
          {lang === 'vi' ? 'Sổ cái giao dịch (Team Ledger)' : 'Team Ledger'}
        </h4>
        {team.ledger.length === 0 ? (
          <p className="text-sm text-muted">{lang === 'vi' ? 'Chưa có giao dịch.' : 'No transactions yet.'}</p>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {[...team.ledger].reverse().map((entry) => (
              <div key={entry.id} className="flex items-center justify-between text-xs py-1.5 border-b border-[#EFEAE0]">
                <div>
                  <span className="font-mono text-muted mr-2">R{entry.round}</span>
                  <span>{entry.description}</span>
                </div>
                <span
                  className={`font-mono font-bold shrink-0 ml-2 ${
                    entry.cashDelta > 0 ? 'text-leaf' : entry.cashDelta < 0 ? 'text-brick' : 'text-muted'
                  }`}
                >
                  {entry.cashDelta > 0 ? `+$${entry.cashDelta}` : entry.cashDelta < 0 ? `-$${Math.abs(entry.cashDelta)}` : '$0'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function TryInClassSticky({ question, lang }: { question: string; lang: Language }) {
  return (
    <div className="sticky-note p-4 relative">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#6E5614] mb-1">
        <Pin className="w-3.5 h-3.5 text-brick" />
        <span>{t(UI_COPY.tryInClass, lang)}</span>
      </div>
      <p className="text-sm font-medium text-ink leading-relaxed">{question}</p>
    </div>
  );
}

/** Slide-over drawer containing all 6 Science Cards + all 15 verbatim APA References from booklet page 15. */
export function ScienceDrawer({
  open,
  onClose,
  lang,
}: {
  open: boolean;
  onClose: () => void;
  lang: Language;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="w-full max-w-2xl bg-paper h-full overflow-y-auto shadow-2xl border-l border-[#D8CFC0] flex flex-col">
        <div className="market-awning shrink-0" />
        <div className="sticky top-0 bg-paper/95 backdrop-blur px-6 py-4 border-b border-[#DDD4C4] flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-indigo" />
            <div>
              <h2 className="font-extrabold text-lg text-ink">{t(UI_COPY.scienceLibrary, lang)}</h2>
              <p className="text-xs text-muted">Market Frenzy · The Science Inside (BUMA 2026 Edition)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-black/5 text-ink"
            aria-label="Close Science Library"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {SCIENCE_CARDS.map((card) => (
            <div key={card.chapter} className="paper-card p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: card.color }}
                >
                  {card.chapter}
                </span>
                <h3 className="font-bold text-base text-ink">{t(card.title, lang)}</h3>
              </div>

              <div className="code-box p-3 text-xs text-ink whitespace-pre-line">{card.formula}</div>

              <div className="science-box p-3 text-sm text-ink leading-relaxed">
                <div className="text-xs font-bold text-indigo mb-1">{t(UI_COPY.theScience, lang)}</div>
                {t(card.science, lang)}
              </div>

              <TryInClassSticky question={t(card.tryInClass, lang)} lang={lang} />
            </div>
          ))}

          <div className="paper-card p-5">
            <h3 className="font-extrabold text-base text-ink mb-3">
              {lang === 'vi' ? '15 Tài liệu tham khảo chuẩn APA' : 'Where the Rules Come From (15 APA References)'}
            </h3>
            <ol className="space-y-2.5 text-xs text-ink/90 leading-relaxed list-decimal pl-5">
              {APA_REFERENCES.map((ref) => (
                <li key={ref.id}>
                  <span className="font-semibold text-indigo mr-1.5">[{ref.topic}]</span>
                  {ref.fullCite}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowToPlayModal({
  open,
  onClose,
  lang,
}: {
  open: boolean;
  onClose: () => void;
  lang: Language;
}) {
  const [slide, setSlide] = useState(0);
  if (!open) return null;

  const slides = [
    {
      badge: '1 / 6',
      title: { en: '3 Player Roles + 2 Automatic Market Entities', vi: '3 Vai trò Người chơi + 2 Thực thể Tự động' },
      body: {
        en: 'You only ever play as Host (Lecturer), Seller (Wholesaler/Stall), or Restaurant (Kitchen). Both ends of the supply chain — Supplier (wholesale price board) and Diner (10 personas) — are run automatically by the game.',
        vi: 'Người chơi chỉ chọn 1 trong 3 vai: Host (Giảng viên), Seller (Tiểu thương) hoặc Restaurant (Nhà hàng). Hai đầu chuỗi cung ứng là Supplier (bảng giá sỉ) và Diner (10 thực khách) do hệ thống vận hành tự động 100%.',
      },
      bullets: {
        en: [
          'Supplier → Seller → Restaurant → Diner (coordinated by Host).',
          'Everyone on the same team shares one live Wallet and one Stock Room (Team Lot Book).',
          'Money only moves when both sides agree to a price.',
        ],
        vi: [
          'Chuỗi cung ứng: [Hệ thống: Supplier] → Seller → Restaurant → [Hệ thống: Diner].',
          'Mọi thành viên cùng đội dùng chung 1 Ví tiền và 1 Kho hàng (Sổ lô) đồng bộ real-time.',
          'Tiền chỉ thực sự chạy khi hai bên xác nhận chốt giao dịch.',
        ],
      },
    },
    {
      badge: '2 / 6',
      title: { en: 'One Round = Seven Beats & Colour Levels', vi: '1 Vòng = 7 Nhịp & Thang màu trực quan' },
      body: {
        en: 'At the start of every round, 1 Market Event is revealed (never twice in a row). Round 1 skips Wholesale and gives every Seller equal-value Opening Stock; from Round 2 onwards, all 7 beats play in sequence.',
        vi: 'Đầu mỗi vòng, hệ thống công bố 1 Sự kiện thị trường (không lặp 2 vòng liền). Vòng 1 bỏ qua Wholesale và phát Opening Stock ngang giá trị cho các Seller; từ Vòng 2 chạy đủ 7 nhịp.',
      },
      bullets: {
        en: [
          '1. Wholesale (180s) → 2. Awaiting Diner (60s) → 3. Strategy (180s) → 4. B2B Market (420s) → 5. Cooking (180s) → 6. Serving (60s) → 7. Judging (30s) → Kolb Debrief.',
          'Lighter-to-darker bars mean cheaper-to-pricier; red ↗ means price/demand up, blue ↘ means down.',
        ],
        vi: [
          '7 nhịp: Nhập sỉ → Công bố thực khách → Chiến lược → Chợ B2B → Nấu món → Bày trí & Đặt giá → Chấm điểm → Tổng kết Kolb.',
          'Vạch màu từ nhạt → đậm biểu thị từ rẻ → đắt; mũi tên đỏ ↗ là tăng, mũi tên xanh ↘ là giảm.',
        ],
      },
    },
    {
      badge: '3 / 6',
      title: { en: '4 Diner Clues & 3 Sensory Platings', vi: '4 Manh mối Thực khách & 3 Kiểu bày trí' },
      body: {
        en: 'Exact willingness-to-pay (WTP) numbers stay hidden! Instead, teams read 4 public clues on the Diner card and choose 1 of 3 visual platings before serving.',
        vi: 'Mức sẵn lòng chi trả (WTP) chính xác luôn được ẩn! Các đội phải suy luận từ 4 manh mối công khai của thực khách và chọn 1 trong 3 kiểu bày trí trước khi dọn món.',
      },
      bullets: {
        en: [
          '4 Clues: (1) Tastes, (2) Income/Spend, (3) Medical/Dietary Note, (4) 3-part Backstory.',
          '3 Platings: Rustic (homely paper box/quick), Harmonious (clean white porcelain & colour balance), Refined (artistic fine plate — fancier is NOT always pricier!).',
        ],
        vi: [
          '4 manh mối: (1) Khẩu vị, (2) Thu nhập/mức chi tiêu, (3) Y tế/kiêng cữ, (4) Tiểu sử 3 phần.',
          '3 kiểu bày trí: Rustic (bình dân, nhanh gọn), Harmonious (sứ trắng hài hòa, sạch sẽ), Refined (tinh tế cao cấp — sang hơn chưa chắc khách trả cao hơn!).',
        ],
      },
    },
    {
      badge: '4 / 6',
      title: { en: 'B2B Framing Promotions & Inventory Costing', vi: 'Khuyến mãi Đóng khung B2B & Kế toán Giá vốn' },
      body: {
        en: 'Sellers can attach equivalent promotions phrased two ways ("Buy X, get Y free" vs "Combo: X+Y for the price of X") or a Free Gift, subject to floor-price and stock rules. Every purchase is tracked as a Lot for COGS.',
        vi: 'Tiểu thương có thể gắn khuyến mãi với 2 khung ngôn từ tương đương ("Mua X tặng Y" vs "Combo X+Y tính tiền X") hoặc Quà tặng kèm (phải thỏa giá sàn và đủ tồn kho). Mọi lô mua đều lưu vào Sổ lô tính COGS.',
      },
      bullets: {
        en: [
          '4 One-Tap Presets: Buy 2 get 1 (67%), Buy 3 get 1 (75%), Buy 3 get 2 (60%), Buy 5 get 2 (71%).',
          'Costing method (FIFO / LIFO / Weighted Average) locks from Round 1; Debrief compares all 3 side-by-side.',
        ],
        vi: [
          '4 mẫu bấm nhanh: Mua 2 tặng 1 (67%), Mua 3 tặng 1 (75%), Mua 3 tặng 2 (60%), Mua 5 tặng 2 (71%).',
          'Phương pháp giá vốn (FIFO / LIFO / Bình quân) khóa cứng từ Vòng 1 và được đối chiếu What-If ở Debrief.',
        ],
      },
    },
    {
      badge: '5 / 6',
      title: { en: 'Judging Verdicts & Kolb Debrief', vi: '4 Kết quả Chấm điểm & Tổng kết Kolb' },
      body: {
        en: 'During Judging, the Diner evaluates every served dish automatically, then the Host leads a 4-step Kolb debrief so the whole class turns gameplay into business science.',
        vi: 'Ở nhịp Chấm điểm, Thực khách tự động đánh giá từng đĩa món, sau đó Giảng viên dẫn dắt phần tổng kết 4 bước Kolb biến trải nghiệm thành kiến thức kinh tế học.',
      },
      bullets: {
        en: [
          '✕ Not for me (diet/taste clash → $0) | ! Too expensive (far above value → walks away, $0) | ✓ Buys (pays the lower of asking price and value; overpriced cuts ranking).',
          'Kolb Cycle: Experience → Reflect → Conceptualise (Shocks, Framing, What-If COGS) → Experiment.',
        ],
        vi: [
          '✕ Từ chối (trái khẩu vị/chế độ ăn → $0) | ! Quá đắt (vượt ngưỡng bỏ đi → $0) | ✓ Mua (trả mức thấp hơn giữa giá bán và giá trị cảm nhận; hét giá sẽ bị trừ điểm xếp hạng).',
          'Chu trình Kolb: Trải nghiệm → Phản chiếu → Khái quát hóa → Thử nghiệm vòng tiếp theo.',
        ],
      },
    },
    {
      badge: '6 / 6',
      title: { en: 'Economics & Business Glossary', vi: 'Giải thích Thuật ngữ Kinh tế trong Game' },
      body: {
        en: 'Quick plain-language definitions for the business terms you will see during play:',
        vi: 'Giải nghĩa ngắn gọn các từ khóa chuyên ngành xuất hiện trong trò chơi để mọi người dễ nắm bắt:',
      },
      bullets: {
        en: [
          'B2B (Business-to-Business): Wholesale trading between businesses — here, Seller teams selling ingredients to Restaurant teams.',
          'WTP (Willingness to Pay): The maximum price a Diner is willing to pay for a dish based on taste, income, event & plating.',
          'COGS (Cost of Goods Sold): The exact ingredient cost of the dish you cooked, calculated from your Lot Book.',
          'FIFO / LIFO / Weighted Avg: Inventory costing rules — First-In First-Out (oldest batch first), Last-In First-Out (newest batch first), or average cost.',
          'Framing & Markup: Framing phrases the same deal differently ("Buy 2 get 1 free" vs "Combo 3 for 2"); Markup is the multiplier above recipe cost for a reference price.',
        ],
        vi: [
          'B2B (Business-to-Business): Giao dịch giữa doanh nghiệp với doanh nghiệp — trong game là chợ mua bán nguyên liệu giữa đội Tiểu thương (Seller) và Nhà hàng (Restaurant).',
          'WTP (Willingness to Pay): Mức sẵn lòng chi trả — giá trần tối đa mà Thực khách chấp nhận trả cho 1 món ăn.',
          'COGS (Cost of Goods Sold): Giá vốn hàng bán — tổng chi phí nguyên liệu thực tế của đĩa món ăn bạn vừa nấu.',
          'FIFO / LIFO / Bình quân (Weighted Avg): 3 cách tính giá vốn tồn kho — Nhập trước xuất trước (FIFO), Nhập sau xuất trước (LIFO), hoặc Bình quân gia quyền.',
          'Framing & Markup: Framing (Hiệu ứng đóng khung) là cách diễn đạt cùng 1 ưu đãi theo 2 kiểu khác nhau ("Mua 2 tặng 1" vs "Combo 3 tính tiền 2"); Markup là hệ số nhân từ giá vốn tạo ra giá tham chiếu.',
        ],
      },
    },
  ];

  const cur = slides[slide];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-paper rounded-2xl overflow-hidden shadow-2xl border border-[#D4CBB8]">
        <div className="market-awning" />
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-brick" />
              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-brick/10 text-brick">
                {cur.badge}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-black/5 text-ink"
              aria-label="Close How to Play"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-ink">{cur.title[lang]}</h2>
            <p className="text-sm text-muted leading-relaxed">{cur.body[lang]}</p>
          </div>

          <ul className="space-y-2 bg-card p-4 rounded-xl border border-[#E2DACB] text-sm text-ink list-disc pl-6">
            {cur.bullets[lang].map((line, i) => (
              <li key={i} className="leading-snug">
                {line}
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={slide === 0}
              onClick={() => setSlide((s) => Math.max(0, s - 1))}
              className="px-3.5 py-2 rounded-xl bg-card border border-[#D4CBB8] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
              {lang === 'vi' ? 'Trước' : 'Back'}
            </button>

            <div className="flex items-center gap-1.5">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSlide(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === slide ? 'w-6 bg-brick' : 'w-2 bg-[#CFC7B8]'
                  }`}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (slide < slides.length - 1) {
                  setSlide((s) => Math.min(slides.length - 1, s + 1));
                } else {
                  setSlide(0);
                  onClose();
                }
              }}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 ${
                slide < slides.length - 1 ? 'bg-ink text-paper' : 'bg-brick text-white'
              }`}
            >
              <span>
                {slide < slides.length - 1
                  ? lang === 'vi'
                    ? 'Tiếp theo'
                    : 'Next'
                  : lang === 'vi'
                    ? 'Bắt đầu ngay!'
                    : 'Start Playing!'}
              </span>
              {slide < slides.length - 1 ? <ChevronRight className="w-4 h-4" /> : null}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function getActiveEvent(config: GameConfig, eventId: string | null): MarketEventConfig | null {
  if (!eventId) return null;
  return config.events[eventId as keyof GameConfig['events']] ?? DEFAULT_EVENTS[eventId as keyof typeof DEFAULT_EVENTS] ?? null;
}
