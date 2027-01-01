import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  PackageX,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { createDefaultConfig } from '@shared/gameConfig';
import { generateEconomicLesson } from './economicLessons';
import type { DaySummaryData } from './types';

const BASE_CONFIG = createDefaultConfig();

interface DaySummaryModalProps {
  summary: DaySummaryData;
  standName: string;
  onClose: () => void;
}

export function DaySummaryModal({ summary, standName, onClose }: DaySummaryModalProps) {
  const event = BASE_CONFIG.events[summary.eventId];
  const diner = BASE_CONFIG.diners[summary.dinerId];
  const lesson = generateEconomicLesson(summary);

  const conversionPct = summary.walkedBy > 0 ? Math.round((summary.soldCount / summary.walkedBy) * 100) : 0;
  const capacityPct = summary.maxCapacity > 0 ? Math.min(100, Math.round((summary.soldCount / summary.maxCapacity) * 100)) : 0;
  const profitPerUnit = summary.soldCount > 0 ? summary.netProfit / summary.soldCount : 0;
  const avgPricePerUnit = summary.soldCount > 0 ? summary.revenue / summary.soldCount : 0;
  const marginPct = avgPricePerUnit > 0 ? Math.round((profitPerUnit / avgPricePerUnit) * 100) : 0;

  const totalLost =
    summary.lostReasons.outOfStock +
    summary.lostReasons.wrongTaste +
    summary.lostReasons.tooExpensive +
    summary.lostReasons.lineTooLong;

  const lostRows = [
    { key: 'outOfStock', label: 'Hết nguyên liệu (Out of stock)', icon: '📦', count: summary.lostReasons.outOfStock },
    { key: 'wrongTaste', label: 'Không hợp khẩu vị / bày trí', icon: '🍲', count: summary.lostReasons.wrongTaste },
    { key: 'tooExpensive', label: 'Giá quá đắt (Too expensive)', icon: '💸', count: summary.lostReasons.tooExpensive },
    { key: 'lineTooLong', label: 'Quá tải công suất phục vụ', icon: '⏳', count: summary.lostReasons.lineTooLong },
  ]
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  const maxHourlyWalked = Math.max(1, ...summary.hourlyStats.map((h) => h.walkedBy));
  const maxTrendProfit = Math.max(1, ...summary.history3Days.map((d) => Math.abs(d.profit)));
  const maxTrendUnits = Math.max(1, ...summary.history3Days.map((d) => d.units));

  return (
    <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#FFFBEB] border-2 border-amber-400 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl p-4 sm:p-6 space-y-4">
        {/* 1. Header Banner */}
        <div className="flex items-start justify-between gap-3 border-2 border-dashed border-amber-300 bg-white/80 rounded-xl p-3.5">
          <div>
            <div className="text-xs font-bold text-amber-700 uppercase tracking-wider">Báo cáo kinh doanh cuối ngày</div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-ink mt-0.5">
              Ngày {summary.day} · {standName}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold border border-amber-300">
                {event?.name.vi || summary.eventId}
              </span>
              {diner && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                  Khách chính: {diner.name.vi}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div
              className={`px-3 py-2 rounded-xl border-2 text-right ${
                summary.netProfit >= 0
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                  : 'bg-rose-50 border-rose-400 text-rose-700'
              }`}
            >
              <div className="text-[10px] font-bold uppercase">Lợi nhuận ròng</div>
              <div className="text-xl font-extrabold font-mono">
                {summary.netProfit >= 0 ? '+' : ''}${summary.netProfit.toFixed(2)}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-amber-100 text-muted"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Daily Goal Status Banner */}
        <div
          className={`border-2 border-dashed rounded-xl p-3 flex items-center justify-between gap-3 ${
            summary.goalCompleted
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            {summary.goalCompleted ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <div>
              <div>{summary.goalCompleted ? 'Hoàn thành mục tiêu ngày!' : 'Chưa đạt mục tiêu ngày'}</div>
              <div className="text-xs font-normal opacity-85">{summary.goalTitle}</div>
            </div>
          </div>
          {summary.goalCompleted && summary.goalRewardCash > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-extrabold shrink-0">
              +${summary.goalRewardCash.toFixed(2)}
            </span>
          )}
        </div>

        {/* 3. CUSTOMERS Metrics List */}
        <div className="bg-white/90 border border-amber-200 rounded-xl p-3.5">
          <div className="text-xs font-extrabold text-ink uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-amber-600" /> Chỉ số khách hàng (Customers)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100">
              <div className="text-muted">Lượt ghé qua</div>
              <div className="font-extrabold text-sm text-ink">{summary.walkedBy}</div>
            </div>
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100">
              <div className="text-muted">Đã mua</div>
              <div className="font-extrabold text-sm text-emerald-700">
                {summary.soldCount} ({conversionPct}%)
              </div>
            </div>
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100">
              <div className="text-muted">Công suất dùng</div>
              <div className="font-extrabold text-sm text-ink">
                {capacityPct}% ({summary.soldCount}/{summary.maxCapacity})
              </div>
            </div>
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100">
              <div className="text-muted">Giờ cao điểm</div>
              <div className="font-extrabold text-sm text-ink">{summary.peakHour || '—'}</div>
            </div>
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100">
              <div className="text-muted">Chất lượng TB</div>
              <div className="font-extrabold text-sm text-ink">
                {summary.soldCount > 0 ? `${summary.avgQuality.toFixed(1)}/5` : '—'}
              </div>
            </div>
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100">
              <div className="text-muted">Uy tín (Rep)</div>
              <div
                className={`font-extrabold text-sm ${
                  summary.repChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {summary.repChange >= 0 ? '+' : ''}
                {summary.repChange.toFixed(2)} ★
              </div>
            </div>
            <div className="bg-[#FFFBEB] p-2 rounded-lg border border-amber-100 col-span-2">
              <div className="text-muted">Khách quen phục vụ</div>
              <div className="font-extrabold text-sm text-ink">
                {summary.regularsServed} / {summary.totalRegulars}
              </div>
            </div>
          </div>
        </div>

        {/* 4. HOUR BY HOUR Chart */}
        <div className="bg-white/90 border-2 border-dashed border-amber-200 rounded-xl p-3.5">
          <div className="text-xs font-extrabold text-ink uppercase tracking-wider mb-2">
            Lưu lượng theo giờ (9a – 8p)
          </div>
          <div className="flex items-end gap-1.5 h-24 pt-2">
            {summary.hourlyStats.map((h) => {
              const walkedH = Math.round((h.walkedBy / maxHourlyWalked) * 100);
              const boughtH = Math.round((h.bought / maxHourlyWalked) * 100);
              return (
                <div key={h.hour} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full relative flex items-end justify-center h-full bg-amber-50/50 rounded-t">
                    <div
                      className="w-full bg-amber-200 rounded-t transition-all"
                      style={{ height: `${walkedH}%` }}
                      title={`${h.hour}: ${h.walkedBy} ghé`}
                    />
                    <div
                      className="w-full bg-amber-500 rounded-t absolute bottom-0 transition-all"
                      style={{ height: `${boughtH}%` }}
                      title={`${h.hour}: ${h.bought} mua`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-muted">{h.hour}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 mt-2 text-[11px] text-muted">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-200 inline-block" /> Khách ghé qua
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> Khách đã mua
            </span>
          </div>
        </div>

        {/* 5. WHY {X} WALKED AWAY */}
        {totalLost > 0 && (
          <div className="bg-white/90 border border-amber-200 rounded-xl p-3.5 space-y-2">
            <div className="text-xs font-extrabold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
              <PackageX className="w-4 h-4" /> Vì sao {totalLost} khách bỏ đi?
            </div>
            <div className="space-y-1.5">
              {lostRows.map((r) => {
                const pct = Math.round((r.count / totalLost) * 100);
                return (
                  <div
                    key={r.key}
                    className="flex items-center justify-between bg-rose-50/70 border border-rose-200 rounded-lg px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-ink">
                      {r.icon} {r.label}
                    </span>
                    <span className="font-mono font-bold text-rose-700">
                      {r.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 6. FINANCES (Mini Income Statement) */}
        <div className="bg-white/90 border border-amber-200 rounded-xl p-3.5 space-y-1.5 text-xs">
          <div className="text-xs font-extrabold text-ink uppercase tracking-wider mb-1">
            Báo cáo Tài chính (Mini P&L)
          </div>
          <div className="flex justify-between">
            <span>Doanh thu (Revenue)</span>
            <span className="font-mono font-bold text-emerald-700">+${summary.revenue.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span>Giá vốn nguyên liệu (COGS)</span>
            <span className="font-mono font-bold text-rose-700">-${summary.cogs.toFixed(2)}</span>
          </div>
          {summary.marketingCost > 0 && (
            <div className="flex justify-between">
              <span>Chi phí Marketing</span>
              <span className="font-mono font-bold text-rose-700">-${summary.marketingCost.toFixed(2)}</span>
            </div>
          )}
          {summary.rentCost > 0 && (
            <div className="flex justify-between">
              <span>Thuê mặt bằng</span>
              <span className="font-mono font-bold text-rose-700">-${summary.rentCost.toFixed(2)}</span>
            </div>
          )}
          {summary.interestPaid > 0 && (
            <div className="flex justify-between">
              <span>Lãi vay</span>
              <span className="font-mono font-bold text-rose-700">-${summary.interestPaid.toFixed(2)}</span>
            </div>
          )}
          <hr className="border-amber-200 my-1" />
          <div className="flex justify-between text-sm font-extrabold">
            <span>Lợi nhuận ròng (Net Profit)</span>
            <span className={`font-mono ${summary.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {summary.netProfit >= 0 ? '+' : ''}${summary.netProfit.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between text-muted pt-1">
            <span>Tiền mặt (Cash)</span>
            <span className="font-mono font-bold text-ink">
              ${summary.cashBefore.toFixed(2)} → ${summary.cashAfter.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Lợi nhuận / phần (Margin)</span>
            <span className="font-mono font-bold text-ink">
              ${profitPerUnit.toFixed(2)} ({marginPct}%)
            </span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Giá bán TB / phần</span>
            <span className="font-mono font-bold text-ink">${avgPricePerUnit.toFixed(2)}</span>
          </div>
        </div>

        {/* 7. INGREDIENTS USED & SPOILAGE */}
        <div className="bg-white/90 border border-amber-200 rounded-xl p-3.5 text-xs space-y-2">
          <div className="font-extrabold text-ink uppercase tracking-wider">Nguyên liệu đã dùng & Hao hụt</div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(summary.ingredientsUsed).filter(([, qty]) => qty > 0).length === 0 ? (
              <span className="text-muted italic">Chưa tiêu thụ nguyên liệu nào hôm nay.</span>
            ) : (
              Object.entries(summary.ingredientsUsed)
                .filter(([, qty]) => qty > 0)
                .map(([id, qty]) => {
                  const ing = BASE_CONFIG.ingredients[id as keyof typeof BASE_CONFIG.ingredients];
                  return (
                    <span key={id} className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 font-semibold">
                      {ing?.name.vi || id}: {qty}
                    </span>
                  );
                })
            )}
          </div>
          <div className="text-rose-700 font-semibold">
            Hao hụt qua đêm:{' '}
            {summary.spoilageCount > 0 ? summary.spoilageDetails.join(' · ') : '0 nguyên liệu bị hỏng'}
          </div>
        </div>

        {/* 8. CUSTOMER FEEDBACK */}
        {summary.feedbackList.length > 0 && (
          <div className="bg-white/90 border border-amber-200 rounded-xl p-3.5 text-xs space-y-1">
            <div className="font-extrabold text-ink uppercase tracking-wider">Phản hồi từ thực khách</div>
            <ul className="list-disc pl-4 space-y-0.5 text-ink">
              {summary.feedbackList.map((fb, idx) => (
                <li key={idx}>{fb}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 9. MINI TREND SPARKLINES */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white/90 border border-amber-200 rounded-xl p-3 text-xs">
            <div className="font-bold text-muted mb-2 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> Lợi nhuận 3 ngày gần nhất
            </div>
            <div className="flex items-end gap-2 h-12">
              {summary.history3Days.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end">
                  <div
                    className={`w-full rounded-t ${d.profit >= 0 ? 'bg-emerald-500' : 'bg-rose-400'}`}
                    style={{ height: `${Math.max(12, Math.round((Math.abs(d.profit) / maxTrendProfit) * 100))}%` }}
                  />
                  <span className="text-[10px] font-mono text-muted">N{d.day}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white/90 border border-amber-200 rounded-xl p-3 text-xs">
            <div className="font-bold text-muted mb-2">Số phần bán 3 ngày gần nhất</div>
            <div className="flex items-end gap-2 h-12">
              {summary.history3Days.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end">
                  <div
                    className="w-full rounded-t bg-amber-500"
                    style={{ height: `${Math.max(12, Math.round((d.units / maxTrendUnits) * 100))}%` }}
                  />
                  <span className="text-[10px] font-mono text-muted">N{d.day}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 10. Dynamic Economic Insight & Lesson */}
        <div className="bg-gradient-to-br from-amber-100/90 to-yellow-50 border-2 border-amber-400 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold text-sm text-amber-950">
              <Lightbulb className="w-4 h-4 text-amber-600" /> Bài học Kinh tế hôm nay
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-extrabold uppercase">
              {lesson.concept}
            </span>
          </div>
          <div className="font-bold text-xs text-ink">{lesson.title}</div>
          <p className="text-xs text-ink/90 leading-relaxed">{lesson.explanation}</p>
          <div className="text-xs font-bold text-emerald-800 bg-white/70 rounded-lg px-2.5 py-1.5 border border-amber-200">
            💡 Mẹo ngày mai: {lesson.nextDayTip}
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md transition-colors"
        >
          Tiếp tục sang ngày mới →
        </button>
      </div>
    </div>
  );
}
