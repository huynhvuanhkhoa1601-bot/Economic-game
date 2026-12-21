import React from 'react';
import type { DinerId, EventId, IngredientId, Language, MarketEventConfig, PlatingStyle, ShockStrength } from '@shared/types';

export function MarketEmblem({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" className="shrink-0 drop-shadow-sm" aria-hidden="true">
      <circle cx="40" cy="40" r="37" fill="#FCF9F2" stroke="#5A3921" strokeWidth="2.5" />
      <circle cx="40" cy="40" r="32" fill="#F2E7CF" opacity="0.7" />
      {/* Conical hat (Nón lá) */}
      <path d="M14 34 L40 12 L66 34 Z" fill="#E3C47E" stroke="#6B4720" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 34 Q40 28 56 34" fill="none" stroke="#9C6F32" strokeWidth="1.2" />
      {/* Basket & herbs */}
      <path d="M22 47 C22 61, 58 61, 58 47 Z" fill="#C48F47" stroke="#6B4720" strokeWidth="2" />
      <circle cx="32" cy="45" r="7" fill="#2D6A4F" />
      <circle cx="42" cy="43" r="8" fill="#40916C" />
      <circle cx="50" cy="46" r="6" fill="#52B788" />
      {/* Shrimp / Tomato accents */}
      <circle cx="37" cy="48" r="4" fill="#A62626" />
      <circle cx="47" cy="48" r="3.5" fill="#D99B26" />
      {/* Mini lantern */}
      <ellipse cx="62" cy="41" rx="5.5" ry="7" fill="#A62626" stroke="#5A1A1A" strokeWidth="1.5" />
      <line x1="62" y1="33" x2="62" y2="49" stroke="#D99B26" strokeWidth="1.2" />
    </svg>
  );
}

const ING_COLORS: Record<IngredientId, { bg: string; fg: string; glyph: string }> = {
  rice: { bg: '#EFE8D5', fg: '#7A6438', glyph: '🍚' },
  rice_noodles: { bg: '#E7F0E4', fg: '#2D6A4F', glyph: '🍜' },
  rice_paper: { bg: '#F4ECDC', fg: '#8C6C3F', glyph: '🫓' },
  beef: { bg: '#F4DFDB', fg: '#96261E', glyph: '🥩' },
  chicken: { bg: '#F4E8D6', fg: '#9C5C24', glyph: '🍗' },
  shrimp: { bg: '#F6E1D9', fg: '#B84A27', glyph: '🦐' },
  tofu: { bg: '#F2EEDB', fg: '#7E7246', glyph: '🧈' },
  fresh_herbs: { bg: '#DCECE2', fg: '#245940', glyph: '🌿' },
  tomato: { bg: '#F6DDD9', fg: '#B3281E', glyph: '🍅' },
  garlic: { bg: '#EDE7E1', fg: '#685952', glyph: '🧄' },
};

export function IngredientBadge({ id, size = 'md' }: { id: IngredientId; size?: 'sm' | 'md' }) {
  const style = ING_COLORS[id];
  const dims = size === 'sm' ? 'w-7 h-7 text-sm' : 'w-9 h-9 text-lg';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border border-black/10 shrink-0 ${dims}`}
      style={{ backgroundColor: style.bg, color: style.fg }}
      aria-hidden="true"
    >
      {style.glyph}
    </span>
  );
}

/** 4-bar cost level indicator matching the booklet chalkboard & recipe cards. */
export function CostLevelBars({ level, onChalkboard = false }: { level: 1 | 2 | 3 | 4; onChalkboard?: boolean }) {
  const chalkColors = ['#F2E8C6', '#E9D484', '#DBA738', '#C8751E'];
  const paperColors = ['#DFC9A6', '#D4A56A', '#BC7237', '#9A3B1E'];
  const palette = onChalkboard ? chalkColors : paperColors;
  return (
    <div className="inline-flex items-center gap-1" aria-label={`Cost level ${level} of 4`}>
      {[1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className="h-2.5 w-4 rounded-[3px] transition-colors"
          style={{
            backgroundColor: idx <= level ? palette[idx - 1] : onChalkboard ? 'rgba(255,255,255,0.14)' : '#DDD6C8',
          }}
        />
      ))}
    </div>
  );
}

/** 5-bar dish price tier matching booklet page 5. */
export function PriceTierBars({ bars }: { bars: 2 | 4 | 5 }) {
  const fills = ['#CBB4A7', '#B2836F', '#9E4D2D', '#8C2314', '#660F08'];
  return (
    <div className="inline-flex items-center gap-1" aria-label={`Price tier ${bars} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="h-3 w-5 rounded-[3px]"
          style={{ backgroundColor: i <= bars ? fills[i - 1] : '#D2CCC1' }}
        />
      ))}
    </div>
  );
}

/** Red up / Blue down shock arrow + 3-bar strength gauge matching booklet page 7. */
export function ShockBadge({
  direction,
  strength,
  label,
}: {
  direction: 'up' | 'down';
  strength: ShockStrength;
  label: string;
}) {
  const count = strength === 'mild' ? 1 : strength === 'clear' ? 2 : 3;
  const isUp = direction === 'up';
  const fills = isUp ? ['#D8A295', '#B9543B', '#8E1D13'] : ['#A6B8CE', '#5A7DA6', '#284C78'];

  return (
    <div className="inline-flex flex-col gap-1">
      <div className={`inline-flex items-center gap-1 text-sm font-semibold ${isUp ? 'text-brick' : 'text-indigo'}`}>
        <span aria-hidden="true">{isUp ? '↗' : '↘'}</span>
        <span>{label}</span>
      </div>
      <div className="inline-flex items-center gap-1">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-2 w-5 rounded-[2px]"
            style={{ backgroundColor: i <= count ? fills[i - 1] : '#D7D1C6' }}
          />
        ))}
        <span className="ml-1 text-[11px] text-muted">{strength}</span>
      </div>
    </div>
  );
}

const DINER_STYLES: Record<DinerId, { bg: string; emoji: string; accent: string }> = {
  teacher_ngoc: { bg: '#ECE0EE', emoji: '👩‍🏫', accent: '#7B4F83' },
  driver_minh: { bg: '#DFEDE0', emoji: '🛵', accent: '#2D6A4F' },
  student_linh: { bg: '#E3EFE6', emoji: '🎓', accent: '#3D7A58' },
  devotee_hang: { bg: '#EAE6F0', emoji: '🪷', accent: '#6B5884' },
  trainer_bao: { bg: '#F3E3DE', emoji: '💪', accent: '#A62626' },
  tu_family: { bg: '#F4ECDA', emoji: '👨‍👩‍👧', accent: '#B07D22' },
  tourist_jake: { bg: '#DFEAF2', emoji: '🎒', accent: '#2A4D7C' },
  office_quang: { bg: '#E4E9F0', emoji: '💼', accent: '#3C5473' },
  little_minh: { bg: '#F5E4E0', emoji: '🧒', accent: '#B5382A' },
  uncle_tam: { bg: '#F2E8D5', emoji: '🧳', accent: '#8C532A' },
};

export function DinerAvatar({ id, size = 'md' }: { id: DinerId; size?: 'sm' | 'md' | 'lg' }) {
  const s = DINER_STYLES[id];
  const cls =
    size === 'sm' ? 'w-8 h-8 text-base' : size === 'lg' ? 'w-16 h-16 text-3xl' : 'w-11 h-11 text-xl';
  return (
    <div
      className={`rounded-full flex items-center justify-center border-2 shrink-0 ${cls}`}
      style={{ backgroundColor: s.bg, borderColor: s.accent }}
      aria-hidden="true"
    >
      {s.emoji}
    </div>
  );
}

/** Hand-crafted SVG illustrations for the 3 Plating Styles (booklet page 10). */
export function PlatingIllustration({ style }: { style: PlatingStyle }) {
  if (style === 'rustic') {
    return (
      <svg viewBox="0 0 120 74" className="w-full h-20" aria-hidden="true">
        <rect x="14" y="18" width="92" height="44" rx="8" fill="#D9B782" stroke="#8C5A2B" strokeWidth="2" />
        <rect x="20" y="24" width="80" height="32" rx="5" fill="#F2E4C8" />
        <ellipse cx="60" cy="40" rx="30" ry="12" fill="#A64B2A" opacity="0.85" />
        <circle cx="48" cy="38" r="5" fill="#2D6A4F" />
        <circle cx="64" cy="42" r="4.5" fill="#D99B26" />
        <line x1="16" y1="68" x2="104" y2="68" stroke="#6B4720" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (style === 'harmonious') {
    return (
      <svg viewBox="0 0 120 74" className="w-full h-20" aria-hidden="true">
        <ellipse cx="60" cy="40" rx="44" ry="26" fill="#FFFFFF" stroke="#CFC6B8" strokeWidth="2" />
        <ellipse cx="60" cy="40" rx="33" ry="19" fill="#FAF6EE" stroke="#E2DACB" strokeWidth="1" />
        <circle cx="46" cy="38" r="10" fill="#B53324" opacity="0.88" />
        <circle cx="66" cy="36" r="10" fill="#2D6A4F" opacity="0.9" />
        <circle cx="58" cy="46" r="8" fill="#D99B26" opacity="0.9" />
        <circle cx="78" cy="44" r="5" fill="#40916C" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 74" className="w-full h-20" aria-hidden="true">
      <ellipse cx="60" cy="40" rx="48" ry="28" fill="#FCFBF8" stroke="#C5BEB0" strokeWidth="1.5" />
      {/* Negative space + stacked centre + sauce dots */}
      <path d="M44 45 Q60 22 76 45 Z" fill="#8C3820" />
      <path d="M51 35 Q60 20 69 35 Z" fill="#2D6A4F" />
      <circle cx="34" cy="38" r="2.8" fill="#A62626" />
      <circle cx="38" cy="48" r="2.2" fill="#D99B26" />
      <circle cx="85" cy="36" r="2.8" fill="#A62626" />
      <circle cx="81" cy="47" r="2.2" fill="#2D6A4F" />
    </svg>
  );
}

/** Dynamic Supply & Demand Curve Shift diagram mirroring booklet page 6. */
export function SupplyDemandSvg({
  event,
  lang,
}: {
  event: MarketEventConfig;
  lang: Language;
}) {
  const sDir = event.supplyShock?.direction;
  const dDir = event.demandShock?.direction;

  // Base intersection: (100, 80)
  // S line: (40, 125) to (165, 35)  |  D line: (40, 35) to (165, 125)
  const sShift = sDir === 'up' ? -24 : sDir === 'down' ? 24 : 0; // Cost up = Supply shifts left/up
  const dShift = dDir === 'up' ? 24 : dDir === 'down' ? -24 : 0; // WTP up = Demand shifts right/up

  // Compute new equilibrium visually
  const eqX = 100 + (dShift + sShift) * 0.5;
  const eqY = 80 - (dShift - sShift) * 0.36;

  return (
    <svg viewBox="0 0 220 160" className="w-full max-w-[260px] mx-auto" role="img" aria-label="Supply and Demand Shift">
      {/* Axes */}
      <line x1="30" y1="18" x2="30" y2="138" stroke="#24201C" strokeWidth="2" />
      <line x1="30" y1="138" x2="195" y2="138" stroke="#24201C" strokeWidth="2" />
      <text x="12" y="80" fontSize="10" fill="#24201C" transform="rotate(-90 12 80)" textAnchor="middle">
        {lang === 'vi' ? 'Giá (P)' : 'Price'}
      </text>
      <text x="180" y="152" fontSize="10" fill="#24201C" textAnchor="end">
        {lang === 'vi' ? 'Sản lượng (Q)' : 'Quantity'}
      </text>

      {/* Base Supply (brick red) & Demand (indigo) */}
      <line x1="42" y1="122" x2="158" y2="38" stroke="#A62626" strokeWidth="2.6" />
      <text x="163" y="39" fontSize="11" fontWeight="700" fill="#A62626">S</text>

      <line x1="42" y1="38" x2="158" y2="122" stroke="#2A4D7C" strokeWidth="2.6" />
      <text x="163" y="126" fontSize="11" fontWeight="700" fill="#2A4D7C">D</text>

      {/* Shifted Supply S1 */}
      {sDir && (
        <>
          <line
            x1={42 + sShift}
            y1={122}
            x2={158 + sShift}
            y2={38}
            stroke="#A62626"
            strokeWidth="2.4"
            strokeDasharray="5 3"
          />
          <text x={158 + sShift + 4} y="34" fontSize="11" fontWeight="700" fill="#A62626">S1</text>
        </>
      )}

      {/* Shifted Demand D1 */}
      {dDir && (
        <>
          <line
            x1={42 + dShift}
            y1={38}
            x2={158 + dShift}
            y2={122}
            stroke="#2A4D7C"
            strokeWidth="2.4"
            strokeDasharray="5 3"
          />
          <text x={158 + dShift + 4} y="120" fontSize="11" fontWeight="700" fill="#2A4D7C">D1</text>
        </>
      )}

      {/* Price dashed lines */}
      <line x1="30" y1="80" x2="100" y2="80" stroke="#61594F" strokeWidth="1" strokeDasharray="3 3" />
      <text x="34" y="92" fontSize="9" fill="#61594F">P</text>

      {(sDir || dDir) && (
        <>
          <line x1="30" y1={eqY} x2={eqX} y2={eqY} stroke="#24201C" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="34" y={eqY - 4} fontSize="10" fontWeight="700" fill="#24201C">P1</text>
          <circle cx={eqX} cy={eqY} r="5" fill="#D99B26" stroke="#24201C" strokeWidth="1.8" />
        </>
      )}

      <circle cx="100" cy="80" r="3.8" fill="#24201C" />
    </svg>
  );
}

/** 4-Step Kolb Experiential Learning Cycle matching booklet page 14. */
export function KolbCycleStrip({ activeStep, onSelect, lang }: { activeStep: number; onSelect: (i: number) => void; lang: Language }) {
  const steps = [
    { num: 1, title: { en: 'Experience', vi: '1. Trải nghiệm' }, sub: { en: 'Haggle, cook, set prices', vi: 'Trả giá, nấu & định giá' } },
    { num: 2, title: { en: 'Reflect', vi: '2. Phản chiếu' }, sub: { en: 'Ledger & diner reaction', vi: 'Sổ cái & phản ứng khách' } },
    { num: 3, title: { en: 'Conceptualise', vi: '3. Khái quát hóa' }, sub: { en: 'WTP, framing, shocks, COGS', vi: 'WTP, Framing, Sốc, COGS' } },
    { num: 4, title: { en: 'Experiment', vi: '4. Thử nghiệm mới' }, sub: { en: 'Strategy for next diner', vi: 'Chiến lược vòng tới' } },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {steps.map((s, idx) => {
        const active = activeStep === idx;
        return (
          <button
            key={s.num}
            type="button"
            onClick={() => onSelect(idx)}
            className={`text-left p-3 rounded-xl border transition-colors ${
              active
                ? 'bg-plum text-white border-plum shadow-sm'
                : 'bg-card border-[#DDD4C4] hover:border-plum/50 text-ink'
            }`}
          >
            <div className="text-sm font-bold">{s.title[lang]}</div>
            <div className={`text-xs mt-0.5 ${active ? 'text-white/85' : 'text-muted'}`}>{s.sub[lang]}</div>
          </button>
        );
      })}
    </div>
  );
}
