import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bot,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FastForward,
  Flag,
  Lock,
  Pause,
  Play,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  DINER_ORDER,
  DISHES,
  DISH_ORDER,
  EVENT_ORDER,
  INGREDIENT_ORDER,
} from '@shared/gameConfig';
import type {
  CostingMethod,
  GameConfig,
  IngredientId,
  Language,
  PlatingReactionKey,
  PlatingStyle,
  RoomSnapshot,
  ShockStrength,
  SpendTier,
  TeamRole,
} from '@shared/types';
import { PHASE_LABELS, t } from '../i18n';
import type { ActionDispatcher } from '../localEngine';
import { apiUrl } from '../socket';
import {
  DinerAvatar,
  KolbCycleStrip,
  SupplyDemandSvg,
} from './MarketVisuals';
import {
  DinerClueCard,
  EventBanner,
  getActiveEvent,
  SupplierChalkboard,
  TryInClassSticky,
} from './SharedPanels';

type HostTab = 'stage' | 'matrix' | 'debrief' | 'tuning' | 'survey';

const PLATING_SYMBOLS: Record<PlatingReactionKey, { symbol: string; bg: string; fg: string }> = {
  strong_down: { symbol: '▼▼', bg: '#3F5C88', fg: '#FFFFFF' },
  slight_down: { symbol: '▼', bg: '#90A3BE', fg: '#1E2A3A' },
  neutral: { symbol: '–', bg: '#D2CCC1', fg: '#4B453D' },
  slight_up: { symbol: '▲', bg: '#CCACA0', fg: '#4D1A12' },
  strong_up: { symbol: '▲▲', bg: '#A63A20', fg: '#FFFFFF' },
};

function heatColorForWtp(wtp: number, maxWtp: number): { bg: string; fg: string } {
  if (wtp <= 0) return { bg: '#E6E1D7', fg: '#5E574E' };
  const ratio = Math.min(1, wtp / Math.max(1, maxWtp));
  const stops = [
    { bg: '#DDD5CA', fg: '#24201C' },
    { bg: '#CAB4A5', fg: '#24201C' },
    { bg: '#B88B77', fg: '#24201C' },
    { bg: '#A85E45', fg: '#FFFFFF' },
    { bg: '#9C331D', fg: '#FFFFFF' },
    { bg: '#7F1C10', fg: '#FFFFFF' },
    { bg: '#590E08', fg: '#FFFFFF' },
  ];
  const idx = Math.min(stops.length - 1, Math.floor(ratio * stops.length));
  return stops[idx];
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HostDashboard({
  snapshot,
  dispatch,
  onExport,
  lang,
}: {
  snapshot: RoomSnapshot;
  dispatch: ActionDispatcher;
  onExport: (format: 'csv' | 'json') => void;
  lang: Language;
}) {
  const [tab, setTab] = useState<HostTab>('stage');
  const [projectorMode, setProjectorMode] = useState(true);
  const [copied, setCopied] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamRole, setNewTeamRole] = useState<TeamRole>('seller');
  const [toast, setToast] = useState<string | null>(null);
  const [kolbStep, setKolbStep] = useState(0);
  const [selectedDebriefRound, setSelectedDebriefRound] = useState<number | null>(null);
  const [lanIp, setLanIp] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDebriefRound(null);
  }, [snapshot.roundHistory.length]);

  useEffect(() => {
    fetch(apiUrl('/api/health'))
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.lanIps) && d.lanIps.length > 0) setLanIp(d.lanIps[0]);
      })
      .catch(() => {});
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const activeEvent = getActiveEvent(snapshot.config, snapshot.currentEventId);
  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const portSuffix = window.location.port ? `:${window.location.port}` : '';
  const joinUrl =
    isLocalhost && lanIp
      ? `${window.location.protocol}//${lanIp}${portSuffix}/?room=${snapshot.roomCode}`
      : `${window.location.origin}/?room=${snapshot.roomCode}`;

  const copyJoinLink = () => {
    navigator.clipboard?.writeText(joinUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAction = async (event: string, payload?: unknown) => {
    const res = await dispatch(event, payload);
    if (!res.ok && res.error) showToast(res.error);
  };

  const addTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const res = await dispatch('host:add_team', { name: newTeamName, role: newTeamRole });
    if (!res.ok && res.error) showToast(res.error);
    else setNewTeamName('');
  };

  const activeDebrief = useMemo(() => {
    if (snapshot.roundHistory.length === 0) return null;
    if (selectedDebriefRound) {
      return snapshot.roundHistory.find((r) => r.round === selectedDebriefRound) ?? snapshot.roundHistory[snapshot.roundHistory.length - 1];
    }
    return snapshot.roundHistory[snapshot.roundHistory.length - 1];
  }, [snapshot.roundHistory, selectedDebriefRound]);

  // Auto-open debrief tab highlight button when phase hits DEBRIEF
  const maxWtpInMatrix = useMemo(() => {
    if (!snapshot.hostHiddenData) return 40;
    let m = 1;
    for (const d of DINER_ORDER) {
      for (const dish of DISH_ORDER) {
        m = Math.max(m, snapshot.hostHiddenData.wtpMatrix[d][dish].baseWtp);
      }
    }
    return m;
  }, [snapshot.hostHiddenData]);

  const surveyAverages = useMemo(() => {
    const n = snapshot.surveys.length;
    if (n === 0) return [];
    const sum = (k: keyof RoomSnapshot['surveys'][0]['ratings']) =>
      Math.round((snapshot.surveys.reduce((a, s) => a + s.ratings[k], 0) / n) * 100) / 100;
    return [
      { metric: 'WTP', score: sum('wtp') },
      { metric: lang === 'vi' ? 'Cung–Cầu' : 'Supply & Demand', score: sum('supplyDemand') },
      { metric: 'Framing', score: sum('framing') },
      { metric: 'COGS', score: sum('cogs') },
      { metric: lang === 'vi' ? 'Trải nghiệm' : 'Experience', score: sum('experience') },
    ];
  }, [snapshot.surveys, lang]);

  const awards = useMemo(() => {
    const sellerTeams = snapshot.teams
      .filter((tm) => tm.role === 'seller')
      .map((tm) => ({
        name: tm.name,
        netWorth: Math.round((tm.cash + tm.lots.reduce((s, l) => s + l.qtyRemaining * l.unitCost, 0)) * 100) / 100,
      }))
      .sort((a, b) => b.netWorth - a.netWorth);

    const restTeams = snapshot.teams
      .filter((tm) => tm.role === 'restaurant')
      .map((tm) => ({
        name: tm.name,
        netWorth: Math.round((tm.cash + tm.lots.reduce((s, l) => s + l.qtyRemaining * l.unitCost, 0)) * 100) / 100,
      }))
      .sort((a, b) => b.netWorth - a.netWorth);

    const scoreByTeam = new Map<string, { name: string; total: number; count: number }>();
    for (const r of snapshot.roundHistory) {
      for (const j of r.judgements) {
        const cur = scoreByTeam.get(j.teamId) ?? { name: j.teamName, total: 0, count: 0 };
        cur.total += j.satisfactionScore;
        cur.count += 1;
        scoreByTeam.set(j.teamId, cur);
      }
    }
    const dinersChoice = [...scoreByTeam.values()].sort((a, b) => b.total / b.count - a.total / a.count)[0] ?? null;

    return {
      sellerChampion: sellerTeams[0] ?? null,
      restaurantChampion: restTeams[0] ?? null,
      dinersChoice,
    };
  }, [snapshot.teams, snapshot.roundHistory]);

  const liveFramingCounts = useMemo(() => {
    const roundTrades = snapshot.trades.filter((tr) => tr.round === snapshot.round);
    return {
      free: roundTrades.filter((tr) => tr.promoType === 'free').length,
      combo: roundTrades.filter((tr) => tr.promoType === 'combo').length,
      free_gift: roundTrades.filter((tr) => tr.promoType === 'free_gift').length,
      none: roundTrades.filter((tr) => tr.promoType === 'none').length,
    };
  }, [snapshot.trades, snapshot.round]);

  return (
    <div className="max-w-7xl mx-auto px-4 pb-12 space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 bg-brick text-white px-4 py-2.5 rounded-xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Persistent Projector Command Bar */}
      <div className="paper-card p-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-b-brick/20">
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-ink text-paper px-3.5 py-2 rounded-xl flex items-center gap-2.5">
            <div>
              <div className="text-xs text-paper/75">{lang === 'vi' ? 'Mã phòng' : 'Room Code'}</div>
              <div className="font-mono text-2xl font-extrabold tracking-widest leading-none">
                {snapshot.roomCode}
              </div>
            </div>
            <button
              type="button"
              onClick={copyJoinLink}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-paper"
              title="Copy Join Link"
            >
              {copied ? <Check className="w-4 h-4 text-[#8CE0B0]" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brick text-white">
                {snapshot.round > 0 ? `${lang === 'vi' ? 'Vòng' : 'Round'} ${snapshot.round}/${snapshot.config.totalRounds}` : 'LOBBY'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-paper border border-[#D4CBB8] text-ink">
                {t(PHASE_LABELS[snapshot.phase], lang)}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-cinnamon/10 text-cinnamon font-semibold">
                {snapshot.config.costingMethod}
              </span>
            </div>
            <div className="text-xs text-muted mt-1">
              {snapshot.teams.filter((tm) => tm.role === 'seller').length} Sellers ·{' '}
              {snapshot.teams.filter((tm) => tm.role === 'restaurant').length} Restaurants ·{' '}
              {snapshot.trades.length} {lang === 'vi' ? 'giao dịch' : 'trades'}
            </div>
          </div>
        </div>

        {/* Live Timer, Projector Toggle & Playback Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setProjectorMode((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
              projectorMode
                ? 'bg-leaf/15 border-leaf/40 text-leaf'
                : 'bg-brick text-white border-brick'
            }`}
            title={
              projectorMode
                ? 'Safe for classroom projector (hides secret WTP/Plating matrices)'
                : 'Showing secret Host data — turn off before projecting!'
            }
          >
            {projectorMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {projectorMode
              ? lang === 'vi'
                ? 'Projector Mode (An toàn)'
                : 'Projector Mode'
              : lang === 'vi'
                ? 'Host Secret View'
                : 'Host Secret View'}
          </button>

          {snapshot.phase !== 'LOBBY' && snapshot.phase !== 'ENDED' && (
            <>
              <div
                className={`font-mono text-2xl font-extrabold px-3.5 py-1.5 rounded-xl border ${
                  snapshot.timerSeconds <= 15 && snapshot.phase !== 'DEBRIEF'
                    ? 'bg-brick/10 border-brick text-brick'
                    : 'bg-paper border-[#D8CFC0] text-ink'
                }`}
              >
                {formatTimer(snapshot.timerSeconds)}
              </div>

              {snapshot.phase !== 'DEBRIEF' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleAction('host:toggle_pause')}
                    className="px-3 py-2 rounded-xl bg-ink text-paper text-xs font-bold inline-flex items-center gap-1.5 hover:bg-ink/90"
                  >
                    {snapshot.timerPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                    {snapshot.timerPaused ? (lang === 'vi' ? 'Tiếp tục' : 'Resume') : lang === 'vi' ? 'Tạm dừng' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction('host:add_time', { seconds: 30 })}
                    className="px-2.5 py-2 rounded-xl bg-paper border border-[#D4CBB8] text-xs font-bold hover:bg-black/5"
                  >
                    +30s
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction('host:add_time', { seconds: 60 })}
                    className="px-2.5 py-2 rounded-xl bg-paper border border-[#D4CBB8] text-xs font-bold hover:bg-black/5"
                  >
                    +60s
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction('host:skip_phase', { expectedPhase: snapshot.phase })}
                    className="px-3 py-2 rounded-xl bg-lantern text-ink text-xs font-bold inline-flex items-center gap-1 hover:brightness-95"
                  >
                    <FastForward className="w-4 h-4" />
                    {lang === 'vi' ? 'Qua giai đoạn' : 'Skip Phase'}
                  </button>
                </>
              )}

              {snapshot.phase === 'DEBRIEF' && (
                <button
                  type="button"
                  onClick={() => handleAction('host:next_round')}
                  className="px-4 py-2 rounded-xl bg-leaf text-white text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110"
                >
                  <Play className="w-4 h-4" />
                  {lang === 'vi' ? `Bắt đầu Vòng ${snapshot.round + 1}` : `Start Round ${snapshot.round + 1}`}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleAction('host:end_game')}
                className="px-3 py-2 rounded-xl border border-brick/40 text-brick text-xs font-bold inline-flex items-center gap-1 hover:bg-brick/10"
              >
                <Flag className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Kết thúc' : 'End Game'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Host Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'stage', label: { en: 'Live Market Stage', vi: 'Sân khấu trực tiếp' }, icon: Users },
            { id: 'matrix', label: { en: 'Hidden Host Matrix', vi: 'Ma trận ẩn (Host)' }, icon: Eye },
            {
              id: 'debrief',
              label: {
                en: `Kolb Debrief (${snapshot.roundHistory.length})`,
                vi: `Tổng kết Kolb (${snapshot.roundHistory.length})`,
              },
              icon: Sparkles,
            },
            { id: 'tuning', label: { en: 'Host Tuning Panel', vi: 'Cấu hình thông số' }, icon: Settings },
            {
              id: 'survey',
              label: {
                en: `Survey & Export (${snapshot.surveys.length})`,
                vi: `Khảo sát & Xuất dữ liệu (${snapshot.surveys.length})`,
              },
              icon: Download,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 border transition-colors ${
                active
                  ? 'bg-ink text-paper border-ink'
                  : 'bg-card text-ink border-[#DDD4C4] hover:border-ink/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label[lang]}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: LIVE STAGE ==================== */}
      {tab === 'stage' && (
        <div className="space-y-5">
          {snapshot.phase === 'LOBBY' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 paper-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold text-ink">
                      {lang === 'vi' ? 'Chuẩn bị đội chơi trước khi mở chợ' : 'Classroom Lobby & Team Roster'}
                    </h2>
                    <p className="text-sm text-muted">
                      {lang === 'vi'
                        ? 'Sinh viên mở link hoặc nhập mã phòng để vào chung 1 ví & 1 kho đội.'
                        : 'Students join using the room code; multiple phones in one team share 1 live wallet & stock room.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAction('host:spawn_bots')}
                    className="px-3.5 py-2 rounded-xl bg-indigo text-white text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110"
                  >
                    <Bot className="w-4 h-4" />
                    {lang === 'vi' ? 'Tạo đội Bot (Demo Mode)' : 'Spawn Bot Teams (Demo)'}
                  </button>
                </div>

                <form onSubmit={addTeam} className="flex flex-wrap gap-2">
                  <input
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tên đội mới (VD: Quán Phở 1)' : 'New team name (e.g. Stall 1)'}
                    className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl border border-[#D4CBB8] bg-paper text-sm"
                  />
                  <select
                    value={newTeamRole}
                    onChange={(e) => setNewTeamRole(e.target.value as TeamRole)}
                    className="px-3 py-2 rounded-xl border border-[#D4CBB8] bg-paper text-sm font-semibold"
                  >
                    <option value="seller">{lang === 'vi' ? 'Tiểu thương (Seller)' : 'Seller Team'}</option>
                    <option value="restaurant">{lang === 'vi' ? 'Nhà hàng (Restaurant)' : 'Restaurant Team'}</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-ink text-paper text-sm font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    {lang === 'vi' ? 'Thêm đội' : 'Add Team'}
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(['seller', 'restaurant'] as TeamRole[]).map((role) => (
                    <div key={role} className="bg-paper rounded-xl p-3.5 border border-[#E2DACB]">
                      <div className="text-xs font-bold mb-2 flex items-center justify-between">
                        <span className={role === 'seller' ? 'text-brick' : 'text-indigo'}>
                          {role === 'seller'
                            ? lang === 'vi'
                              ? 'Đội Tiểu thương (Sellers)'
                              : 'Seller Teams'
                            : lang === 'vi'
                              ? 'Đội Nhà hàng (Restaurants)'
                              : 'Restaurant Teams'}
                        </span>
                        <span className="font-mono text-muted">
                          {snapshot.teams.filter((tm) => tm.role === role).length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {snapshot.teams
                          .filter((tm) => tm.role === role)
                          .map((tm) => (
                            <div
                              key={tm.id}
                              className="flex items-center justify-between bg-card px-3 py-2 rounded-lg border border-[#E2DACB]"
                            >
                              <div>
                                <div className="text-sm font-bold flex items-center gap-1.5">
                                  {tm.name}
                                  {tm.isBot && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo/15 text-indigo font-mono">
                                      BOT
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-muted">
                                  ${tm.cash} · {tm.members.filter((m) => m.connected).length}{' '}
                                  {lang === 'vi' ? 'đang kết nối' : 'connected'}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAction('host:remove_team', { teamId: tm.id })}
                                className="p-1.5 text-muted hover:text-brick"
                                aria-label="Remove team"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        {snapshot.teams.filter((tm) => tm.role === role).length === 0 && (
                          <p className="text-xs text-muted italic">
                            {lang === 'vi' ? 'Chưa có đội nào.' : 'No teams yet.'}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="paper-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <h3 className="font-extrabold text-base text-ink">
                    {lang === 'vi' ? 'Sẵn sàng khai chợ!' : 'Ready to Open the Market'}
                  </h3>
                  <div className="bg-paper p-3 rounded-xl border border-[#E2DACB] text-xs space-y-1.5">
                    <div>
                      <strong>{lang === 'vi' ? 'Link mời người chơi (cùng Wi-Fi LAN):' : 'Share Join URL (same Wi-Fi LAN):'}</strong>
                      <div className="font-mono text-[11px] break-all text-indigo mt-0.5">{joinUrl}</div>
                    </div>
                    <div className="pt-1 border-t border-[#E2DACB]">
                      <strong>{lang === 'vi' ? 'Mã phòng:' : 'Room Code:'}</strong>{' '}
                      <span className="font-mono font-extrabold text-brick text-sm tracking-widest">{snapshot.roomCode}</span>
                    </div>
                    <div className="pt-1 border-t border-[#E2DACB]">
                      • <strong>{lang === 'vi' ? 'Quy tắc Vòng 1:' : 'Round 1 Rule:'}</strong>{' '}
                      {lang === 'vi'
                        ? 'Bỏ qua Wholesale; mỗi đội Seller nhận Opening Stock bằng giá trị nhau.'
                        : 'Skips Wholesale; every Seller starts with equal-value weighted Opening Stock.'}
                    </div>
                    <div>
                      • <strong>{lang === 'vi' ? 'Kế toán giá vốn:' : 'Costing Method:'}</strong>{' '}
                      <span className="font-mono font-bold text-cinnamon">{snapshot.config.costingMethod}</span>{' '}
                      ({lang === 'vi' ? 'khóa từ vòng 1' : 'locks at Round 1'})
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleAction('host:start_game')}
                  className="w-full py-3.5 rounded-xl bg-brick text-white font-extrabold text-base shadow-sm hover:brightness-110"
                >
                  {lang === 'vi' ? 'Bắt đầu Vòng 1' : 'Start Round 1'}
                </button>
              </div>
            </div>
          )}

          {/* Active Round Stage */}
          {snapshot.phase !== 'LOBBY' && (
            <div className="space-y-5">
              {snapshot.phase === 'ENDED' && (
                <div className="paper-card p-5 border-2 border-lantern bg-[#FBF4DF] space-y-3">
                  <div className="flex items-center gap-2 font-extrabold text-lg text-ink">
                    <Trophy className="w-5 h-5 text-cinnamon" />
                    {lang === 'vi' ? 'Bảng Vàng Vinh Danh Chung Cuộc' : 'Final Market Champions & Awards'}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="bg-card p-3.5 rounded-xl border border-[#DFD7C8]">
                      <div className="text-xs font-bold text-brick">
                        {lang === 'vi' ? 'Vô địch Tiểu thương (Seller)' : 'Seller Champion'}
                      </div>
                      <div className="text-base font-extrabold mt-0.5">{awards.sellerChampion?.name ?? '—'}</div>
                      {awards.sellerChampion && (
                        <div className="font-mono text-sm text-leaf font-bold">${awards.sellerChampion.netWorth} net worth</div>
                      )}
                    </div>
                    <div className="bg-card p-3.5 rounded-xl border border-[#DFD7C8]">
                      <div className="text-xs font-bold text-indigo">
                        {lang === 'vi' ? 'Vô địch Nhà hàng (Restaurant)' : 'Restaurant Champion'}
                      </div>
                      <div className="text-base font-extrabold mt-0.5">{awards.restaurantChampion?.name ?? '—'}</div>
                      {awards.restaurantChampion && (
                        <div className="font-mono text-sm text-leaf font-bold">${awards.restaurantChampion.netWorth} net worth</div>
                      )}
                    </div>
                    <div className="bg-card p-3.5 rounded-xl border border-[#DFD7C8]">
                      <div className="text-xs font-bold text-plum">
                        {lang === 'vi' ? "Giải Thực khách yêu thích (Diner's Choice)" : "Diner's Choice Award"}
                      </div>
                      <div className="text-base font-extrabold mt-0.5">{awards.dinersChoice?.name ?? '—'}</div>
                      {awards.dinersChoice && (
                        <div className="font-mono text-xs text-muted">
                          Avg satisfaction: {Math.round(awards.dinersChoice.total / awards.dinersChoice.count)} pts
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {snapshot.round === 1 && snapshot.phase === 'AWAITING_DINER' && (
                <div className="px-4 py-3 rounded-xl bg-cinnamon/10 border border-cinnamon/30 text-cinnamon text-sm font-bold">
                  {lang === 'vi'
                    ? 'Vòng 1 tự động bỏ qua pha Wholesale — Các đội Seller bắt đầu với Opening Stock có giá trị ngang nhau.'
                    : 'Round 1 skips Wholesale — Sellers start with equal-value weighted Opening Stock.'}
                </div>
              )}

              {snapshot.phase === 'DEBRIEF' && (
                <div className="bg-plum text-white px-5 py-3.5 rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="font-bold text-sm">
                    {lang === 'vi'
                      ? `Vòng ${snapshot.round} đã chấm xong! Mở tab Tổng kết Kolb để phân tích cùng cả lớp.`
                      : `Round ${snapshot.round} judging complete! Open the Kolb Debrief tab to walk the class through the science.`}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('debrief')}
                    className="px-4 py-1.5 rounded-lg bg-white text-plum text-xs font-extrabold"
                  >
                    {lang === 'vi' ? 'Mở Kolb Debrief' : 'Open Kolb Debrief'}
                  </button>
                </div>
              )}

              {activeEvent && <EventBanner event={activeEvent} lang={lang} />}
              {snapshot.currentDiner && <DinerClueCard diner={snapshot.currentDiner} lang={lang} />}

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                <div className="lg:col-span-3">
                  <SupplierChalkboard
                    config={snapshot.config}
                    prices={snapshot.wholesalePrices}
                    activeEvent={activeEvent}
                    lang={lang}
                  />
                </div>

                {/* Live B2B Trade Feed + Team Board */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="paper-card p-4">
                    <h3 className="font-bold text-sm text-ink mb-2.5">
                      {lang === 'vi' ? 'Trạng thái các đội (Real-time)' : 'Live Team Wallets & Status'}
                    </h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {snapshot.teams.map((tm) => {
                        const served = tm.cookedDishes.find((d) => d.round === snapshot.round && d.served);
                        const cooked = tm.cookedDishes.find((d) => d.round === snapshot.round);
                        const totalItems = tm.lots.reduce((s, l) => s + l.qtyRemaining, 0);
                        return (
                          <div
                            key={tm.id}
                            className="flex items-center justify-between px-3 py-2 rounded-lg bg-paper border border-[#E2DACB]"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold truncate flex items-center gap-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full ${tm.role === 'seller' ? 'bg-brick' : 'bg-indigo'}`}
                                />
                                {tm.name}
                              </div>
                              <div className="text-[11px] text-muted">
                                {totalItems} {lang === 'vi' ? 'đơn vị kho' : 'items'}
                                {served
                                  ? ` · Served ${DISHES[served.dishId].name.en} ($${served.askingPrice}, ${served.plating})`
                                  : cooked
                                    ? ` · Cooked ${DISHES[cooked.dishId].name.en}`
                                    : ''}
                              </div>
                            </div>
                            <span className="font-mono font-extrabold text-leaf text-base shrink-0 ml-2">
                              ${tm.cash}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="paper-card p-4">
                    <h3 className="font-bold text-sm text-ink mb-2">
                      {lang === 'vi' ? 'Nhật ký giao dịch B2B & Framing vòng này' : 'Live B2B Ticker & Framing Counter'}
                    </h3>
                    <div className="grid grid-cols-4 gap-1.5 mb-2.5 text-center font-mono text-[11px]">
                      <div className="bg-paper rounded-lg py-1 border border-[#E2DACB]">
                        <div className="text-[10px] text-muted">Free</div>
                        <div className="font-bold text-cinnamon">{liveFramingCounts.free}</div>
                      </div>
                      <div className="bg-paper rounded-lg py-1 border border-[#E2DACB]">
                        <div className="text-[10px] text-muted">Combo</div>
                        <div className="font-bold text-indigo">{liveFramingCounts.combo}</div>
                      </div>
                      <div className="bg-paper rounded-lg py-1 border border-[#E2DACB]">
                        <div className="text-[10px] text-muted">Gift</div>
                        <div className="font-bold text-leaf">{liveFramingCounts.free_gift}</div>
                      </div>
                      <div className="bg-paper rounded-lg py-1 border border-[#E2DACB]">
                        <div className="text-[10px] text-muted">Plain</div>
                        <div className="font-bold text-ink">{liveFramingCounts.none}</div>
                      </div>
                    </div>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto text-xs">
                      {snapshot.trades.filter((tr) => tr.round === snapshot.round).length === 0 ? (
                        <p className="text-muted">
                          {lang === 'vi' ? 'Chưa có giao dịch B2B nào trong vòng này.' : 'No B2B trades closed yet this round.'}
                        </p>
                      ) : (
                        [...snapshot.trades]
                          .filter((tr) => tr.round === snapshot.round)
                          .reverse()
                          .map((tr) => (
                            <div key={tr.id} className="py-1.5 border-b border-[#EFEAE0] flex justify-between gap-2">
                              <span>
                                <strong>{tr.sellerTeamName}</strong> → <strong>{tr.restaurantTeamName}</strong>:{' '}
                                {tr.paidUnits + tr.freeUnits}× {t(snapshot.config.ingredients[tr.ingredient].name, lang)}{' '}
                                {tr.promoType !== 'none' && (
                                  <span className="px-1.5 py-0.5 rounded bg-cinnamon/15 text-cinnamon font-mono text-[10px]">
                                    {tr.promoType}
                                  </span>
                                )}
                              </span>
                              <span className="font-mono font-bold text-ink shrink-0">${tr.totalPrice}</span>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: HIDDEN HOST MATRIX ==================== */}
      {tab === 'matrix' && snapshot.hostHiddenData && (
        projectorMode ? (
          <div className="paper-card p-8 text-center space-y-3 border-2 border-dashed border-leaf/40">
            <EyeOff className="w-10 h-10 text-leaf mx-auto" />
            <h2 className="text-xl font-extrabold text-ink">
              {lang === 'vi'
                ? 'Đang bật Projector Mode — Đáp án ẩn được bảo vệ khỏi màn chiếu'
                : 'Projector Mode Active — Secret Matrices Hidden from Class'}
            </h2>
            <p className="text-sm text-muted max-w-lg mx-auto">
              {lang === 'vi'
                ? 'Ma trận WTP 10×7, Budget và phản ứng Bày trí 10×3 đang được che an toàn. Chuyển sang Host Secret View ở thanh trên khi bạn chỉ xem trên màn hình riêng.'
                : 'The 10×7 WTP matrix, budgets, and 10×3 plating reactions are safely masked for projection. Switch to Host Secret View when viewing privately.'}
            </p>
            <button
              type="button"
              onClick={() => setProjectorMode(false)}
              className="px-4 py-2.5 rounded-xl bg-brick text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4" />
              {lang === 'vi' ? 'Bật Host Secret View' : 'Switch to Host Secret View'}
            </button>
          </div>
        ) : (
        <div className="space-y-6">
          <div className="paper-card p-5 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <div className="text-xs font-bold text-indigo">
                  {lang === 'vi' ? 'CHỈ HIỂN THỊ VỚI HOST · ẨN KHỎI SINH VIÊN' : 'HIDDEN FROM STUDENTS, VISIBLE TO THE HOST'}
                </div>
                <h2 className="text-xl font-extrabold text-ink">
                  {lang === 'vi'
                    ? 'Ma trận mức sẵn lòng chi trả (WTP) của 10 thực khách × 7 món'
                    : 'How Much Each Diner Values Each Dish (Base WTP & Budget)'}
                </h2>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-paper border border-[#D4CBB8]">
                menu_markup = {snapshot.config.menuMarkup}×
              </span>
            </div>

            <table className="w-full text-xs border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left p-2 text-muted">{lang === 'vi' ? 'Thực khách' : 'Diner'}</th>
                  {DISH_ORDER.map((dishId) => (
                    <th key={dishId} className="p-1.5 text-center min-w-[92px]">
                      <div className="font-bold text-ink leading-tight">{t(DISHES[dishId].name, lang)}</div>
                      <div className="font-mono text-[10px] text-muted">
                        Ref ${snapshot.hostHiddenData!.referencePrices[dishId].referencePrice}
                      </div>
                    </th>
                  ))}
                  <th className="p-1.5 text-center font-bold text-indigo">Budget</th>
                </tr>
              </thead>
              <tbody>
                {DINER_ORDER.map((dinerId) => {
                  const diner = snapshot.hostHiddenData!.diners[dinerId];
                  const isCurrent = snapshot.currentDiner?.id === dinerId;
                  return (
                    <tr key={dinerId} className={isCurrent ? 'ring-2 ring-lantern rounded-lg' : ''}>
                      <td className="p-1.5 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <DinerAvatar id={dinerId} size="sm" />
                          <div>
                            <div className="font-bold text-ink">{t(diner.name, lang)}</div>
                            <div className="text-[10px] text-muted">{diner.spendTier}</div>
                          </div>
                        </div>
                      </td>
                      {DISH_ORDER.map((dishId) => {
                        const cell = snapshot.hostHiddenData!.wtpMatrix[dinerId][dishId];
                        const color = heatColorForWtp(cell.baseWtp, maxWtpInMatrix);
                        return (
                          <td
                            key={dishId}
                            className="text-center rounded-md py-2 px-1 font-mono font-bold"
                            style={{ backgroundColor: color.bg, color: color.fg }}
                            title={`${cell.affinity} | Base $${cell.baseWtp} | Event-adjusted $${cell.effectiveWtp}`}
                          >
                            {cell.affinity === 'refuses' ? (
                              <span className="text-sm font-extrabold">✕</span>
                            ) : (
                              <div>
                                <div>${cell.baseWtp}</div>
                                {cell.effectiveWtp !== cell.baseWtp && (
                                  <div className="text-[10px] opacity-85">→ ${cell.effectiveWtp}</div>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="text-center font-mono font-extrabold text-indigo bg-paper rounded-md">
                        ${snapshot.hostHiddenData!.dinerBudgets[dinerId]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 10x3 Plating Reaction Matrix (Exact Booklet Page 11) */}
          <div className="paper-card p-5 overflow-x-auto">
            <div className="mb-4">
              <div className="text-xs font-bold text-leaf">
                {lang === 'vi' ? 'SANG HƠN KHÔNG PHẢI LÚC NÀO CŨNG ĐẮT HƠN' : 'FANCIER IS NOT ALWAYS PRICIER'}
              </div>
              <h2 className="text-xl font-extrabold text-ink">
                {lang === 'vi' ? 'Ma trận phản ứng bày trí 10 × 3' : 'How Each Diner Reacts to Each Plating'}
              </h2>
            </div>

            <table className="w-full text-xs border-separate border-spacing-1.5 max-w-3xl">
              <thead>
                <tr>
                  <th className="text-left p-2 text-muted">{lang === 'vi' ? 'Thực khách' : 'Diner'}</th>
                  {(['rustic', 'harmonious', 'refined'] as PlatingStyle[]).map((style) => (
                    <th key={style} className="p-2 text-center font-bold capitalize text-ink">
                      {style}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DINER_ORDER.map((dinerId) => {
                  const diner = snapshot.hostHiddenData!.diners[dinerId];
                  return (
                    <tr key={dinerId}>
                      <td className="p-1.5 pr-4 whitespace-nowrap font-bold text-ink flex items-center gap-2">
                        <DinerAvatar id={dinerId} size="sm" />
                        {t(diner.name, lang)}
                      </td>
                      {(['rustic', 'harmonious', 'refined'] as PlatingStyle[]).map((style) => {
                        const reaction = diner.platingReactions[style];
                        const visual = PLATING_SYMBOLS[reaction];
                        const mult = snapshot.config.platingMultipliers[reaction];
                        const isBest = reaction === 'strong_up';
                        return (
                          <td
                            key={style}
                            className={`text-center py-2.5 px-3 rounded-lg font-bold ${
                              isBest ? 'ring-2 ring-ink' : ''
                            }`}
                            style={{ backgroundColor: visual.bg, color: visual.fg }}
                          >
                            <span className="mr-1.5">{visual.symbol}</span>
                            <span className="font-mono text-[11px] opacity-90">{mult.toFixed(2)}×</span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* All Teams Lot Book & Ledger Inspector (Host Secret View) */}
          <div className="paper-card p-5 space-y-3">
            <h2 className="text-lg font-extrabold text-ink">
              {lang === 'vi'
                ? 'Sổ cái & Sổ Lô Hàng của tất cả các đội (Team Lot Books)'
                : 'All Teams Ledger & Lot Books (Host Secret View)'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {snapshot.teams.map((tm) => (
                <div key={tm.id} className="bg-paper p-3.5 rounded-xl border border-[#E2DACB] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{tm.name}</span>
                    <span className="font-mono font-extrabold text-leaf">${tm.cash}</span>
                  </div>
                  <div className="text-[11px] text-muted">
                    {tm.lots.length === 0
                      ? lang === 'vi'
                        ? 'Kho trống'
                        : 'No stock lots'
                      : tm.lots
                          .map(
                            (l) =>
                              `${l.qtyRemaining}× ${t(snapshot.config.ingredients[l.ingredient].name, lang)} ($${l.unitCost}, R${l.roundPurchased})`
                          )
                          .join(' · ')}
                  </div>
                  {tm.ledger.length > 0 && (
                    <div className="border-t border-[#E2DACB] pt-1.5 space-y-0.5 max-h-24 overflow-y-auto text-[11px]">
                      {[...tm.ledger].reverse().slice(0, 5).map((e) => (
                        <div key={e.id} className="flex justify-between gap-2">
                          <span className="truncate">R{e.round} · {e.description}</span>
                          <span className="font-mono font-bold shrink-0">
                            {e.cashDelta >= 0 ? `+$${e.cashDelta}` : `-$${Math.abs(e.cashDelta)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        )
      )}

      {/* ==================== TAB 3: KOLB DEBRIEF ==================== */}
      {tab === 'debrief' && (
        <div className="space-y-5">
          {!activeDebrief ? (
            <div className="paper-card p-8 text-center text-muted">
              {lang === 'vi'
                ? 'Chưa có vòng nào hoàn tất chấm điểm. Hãy hoàn thành ít nhất 1 vòng chơi để mở màn hình Kolb Debrief.'
                : 'Complete at least one Judging phase to unlock the 4-step Kolb Experiential Debrief.'}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-muted">{lang === 'vi' ? 'Xem vòng:' : 'Inspect Round:'}</span>
                  {snapshot.roundHistory.map((r) => (
                    <button
                      key={r.round}
                      type="button"
                      onClick={() => setSelectedDebriefRound(r.round)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                        activeDebrief.round === r.round
                          ? 'bg-plum text-white border-plum'
                          : 'bg-card border-[#D8CFC0] text-ink'
                      }`}
                    >
                      R{r.round}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono text-muted">
                  Kolb (1984) · One Round = One Experiential Learning Cycle
                </span>
              </div>

              <KolbCycleStrip activeStep={kolbStep} onSelect={setKolbStep} lang={lang} />

              {/* STEP 1: EXPERIENCE */}
              {kolbStep === 0 && (
                <div className="paper-card p-5 space-y-4">
                  <h3 className="text-lg font-extrabold text-plum">
                    {lang === 'vi' ? '1. Trải nghiệm vòng chơi (Experience)' : '1. Experience — What Happened in This Round'}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-paper p-4 rounded-xl border border-[#E2DACB]">
                      <div className="text-xs font-bold text-cinnamon mb-1">
                        {lang === 'vi' ? 'Sự kiện thị trường' : 'Market Event'}
                      </div>
                      <div className="font-bold text-base">
                        {t(snapshot.config.events[activeDebrief.eventId].name, lang)}
                      </div>
                      <p className="text-xs text-muted mt-1">
                        {t(snapshot.config.events[activeDebrief.eventId].summary, lang)}
                      </p>
                    </div>
                    <div className="bg-paper p-4 rounded-xl border border-[#E2DACB]">
                      <div className="text-xs font-bold text-indigo mb-1">
                        {lang === 'vi' ? 'Thực khách vòng này' : 'Diner'}
                      </div>
                      <div className="flex items-center gap-2.5 mt-1">
                        <DinerAvatar id={activeDebrief.dinerId} size="sm" />
                        <span className="font-bold text-base">
                          {t(snapshot.hostHiddenData!.diners[activeDebrief.dinerId].name, lang)}
                        </span>
                      </div>
                      <p className="text-xs text-muted mt-1">
                        {lang === 'vi' ? 'Trần ngân sách:' : 'Budget ceiling:'}{' '}
                        <strong className="font-mono">${snapshot.hostHiddenData!.dinerBudgets[activeDebrief.dinerId]}</strong>
                      </p>
                    </div>
                    <div className="bg-paper p-4 rounded-xl border border-[#E2DACB]">
                      <div className="text-xs font-bold text-leaf mb-1">
                        {lang === 'vi' ? 'Hoạt động chợ B2B' : 'Market Activity'}
                      </div>
                      <div className="font-mono text-2xl font-extrabold text-ink">{activeDebrief.tradesCount}</div>
                      <p className="text-xs text-muted">
                        {lang === 'vi' ? 'giao dịch B2B chốt thành công' : 'B2B trades settled'} ·{' '}
                        {activeDebrief.judgements.length} {lang === 'vi' ? 'đĩa món đã phục vụ' : 'dishes served'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: REFLECT */}
              {kolbStep === 1 && (
                <div className="space-y-5">
                  <div className="paper-card p-5">
                    <h3 className="text-lg font-extrabold text-plum mb-3">
                      {lang === 'vi' ? '2. Phản chiếu kết quả & Phản ứng thực khách (Reflect)' : '2. Reflect — Diner Reactions & Team Performance'}
                    </h3>
                    {activeDebrief.judgements.length === 0 ? (
                      <p className="text-sm text-muted">
                        {lang === 'vi' ? 'Không có nhà hàng nào phục vụ món trong vòng này.' : 'No dishes were served this round.'}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-muted border-b border-[#E2DACB]">
                              <th className="py-2 pr-2">#</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Nhà hàng' : 'Restaurant'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Món & Bày trí' : 'Dish & Plating'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Giá bán / Đã trả / WTP' : 'Ask / Paid / Eff. WTP'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Hệ số' : 'Breakdown'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Kết quả' : 'Verdict'}</th>
                              <th className="py-2 pr-3">COGS</th>
                              <th className="py-2">{lang === 'vi' ? 'Lãi/Lỗ' : 'Profit'}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeDebrief.judgements.map((j) => (
                              <tr key={j.cookedId} className="border-b border-[#EFEAE0]">
                                <td className="py-2 pr-2 font-mono font-bold">#{j.rank}</td>
                                <td className="py-2 pr-3 font-bold">{j.teamName}</td>
                                <td className="py-2 pr-3">
                                  <div>{t(DISHES[j.dishId].name, lang)}</div>
                                  <div className="text-[11px] text-muted capitalize">{j.plating}</div>
                                </td>
                                <td className="py-2 pr-3 font-mono text-xs">
                                  ${j.askingPrice} → <strong className="text-leaf">${j.paidPrice}</strong> /{' '}
                                  <strong className="text-indigo">${j.effectiveWtp}</strong>
                                </td>
                                <td className="py-2 pr-3 font-mono text-[11px] text-muted">
                                  ${j.baseWtp} × {j.eventMultiplier.toFixed(2)} × {j.platingMultiplier.toFixed(2)}
                                </td>
                                <td className="py-2 pr-3">
                                  <div className="flex flex-wrap items-center gap-1">
                                    {j.outcome === 'buys' && (
                                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-leaf/15 text-leaf">
                                        ✓ {lang === 'vi' ? 'Mua' : 'Buys'}
                                      </span>
                                    )}
                                    {j.outcome === 'not_for_me' && (
                                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-brick/15 text-brick">
                                        ✕ {lang === 'vi' ? 'Từ chối' : 'Refuses'}
                                      </span>
                                    )}
                                    {j.outcome === 'too_expensive' && (
                                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-lantern/25 text-cinnamon">
                                        ! {lang === 'vi' ? 'Quá đắt' : 'Too pricey'}
                                      </span>
                                    )}
                                    {j.overpriced && j.outcome === 'buys' && (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-brick/15 text-brick">
                                        overpriced
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2 pr-3 font-mono text-muted">${j.cogs}</td>
                                <td className={`py-2 font-mono font-bold ${j.profit >= 0 ? 'text-leaf' : 'text-brick'}`}>
                                  {j.profit >= 0 ? `+$${j.profit}` : `-$${Math.abs(j.profit)}`}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Separate Seller & Restaurant Leaderboards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(['seller', 'restaurant'] as TeamRole[]).map((roleKey) => {
                      const rows = [...activeDebrief.teamSnapshots]
                        .filter((tm) => tm.role === roleKey)
                        .sort((a, b) => b.netWorth - a.netWorth);
                      return (
                        <div key={roleKey} className="paper-card p-4">
                          <h4 className={`font-extrabold text-sm mb-2 ${roleKey === 'seller' ? 'text-brick' : 'text-indigo'}`}>
                            {roleKey === 'seller'
                              ? lang === 'vi'
                                ? 'Bảng xếp hạng Tiểu thương (Seller Teams)'
                                : 'Seller Teams Leaderboard'
                              : lang === 'vi'
                                ? 'Bảng xếp hạng Nhà hàng (Restaurant Teams)'
                                : 'Restaurant Teams Leaderboard'}
                          </h4>
                          <div className="space-y-1.5">
                            {rows.map((tm, i) => (
                              <div
                                key={tm.teamId}
                                className="flex items-center justify-between px-3 py-2 rounded-lg bg-paper border border-[#E2DACB] text-xs"
                              >
                                <span className="font-bold">
                                  #{i + 1} {tm.name}
                                </span>
                                <span className="font-mono">
                                  Cash <strong>${tm.cash}</strong> + Stock ${tm.stockValue} ={' '}
                                  <strong className="text-leaf">${tm.netWorth}</strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="paper-card p-5">
                    <h4 className="font-bold text-sm text-ink mb-3">
                      {lang === 'vi' ? 'Bảng xếp hạng Tài sản ròng (Tiền mặt + Giá trị tồn kho)' : 'Team Net Worth Leaderboard (Cash + Inventory Value)'}
                    </h4>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={activeDebrief.teamSnapshots}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2DACB" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="cash" name={lang === 'vi' ? 'Tiền mặt ($)' : 'Cash ($)'} fill="#2D6A4F" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="stockValue" name={lang === 'vi' ? 'Kho hàng ($)' : 'Stock Value ($)'} fill="#D99B26" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: CONCEPTUALISE */}
              {kolbStep === 2 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Supply & Demand Shift */}
                  <div className="paper-card p-5 space-y-3">
                    <h4 className="font-extrabold text-base text-ink">
                      {lang === 'vi' ? 'Đồ thị Cung – Cầu vòng này' : 'Supply & Demand Shift This Round'}
                    </h4>
                    <SupplyDemandSvg event={snapshot.config.events[activeDebrief.eventId]} lang={lang} />
                    <TryInClassSticky
                      question={t(snapshot.config.events[activeDebrief.eventId].tryInClass, lang)}
                      lang={lang}
                    />
                  </div>

                  {/* Framing A/B Comparison */}
                  <div className="paper-card p-5 space-y-3">
                    <h4 className="font-extrabold text-base text-ink">
                      {lang === 'vi' ? 'Thực nghiệm Đóng khung (Framing A/B)' : 'B2B Framing Experiment (Free vs Combo vs Gift)'}
                    </h4>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            {
                              frame: '"Buy X, get Y free"',
                              listings: activeDebrief.framingStats.free.listings,
                              trades: activeDebrief.framingStats.free.trades,
                            },
                            {
                              frame: '"Combo: X+Y for X"',
                              listings: activeDebrief.framingStats.combo.listings,
                              trades: activeDebrief.framingStats.combo.trades,
                            },
                            {
                              frame: 'Free Gift',
                              listings: activeDebrief.framingStats.free_gift.listings,
                              trades: activeDebrief.framingStats.free_gift.trades,
                            },
                            {
                              frame: 'Plain Price',
                              listings: activeDebrief.framingStats.none.listings,
                              trades: activeDebrief.framingStats.none.trades,
                            },
                          ]}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2DACB" />
                          <XAxis dataKey="frame" tick={{ fontSize: 10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="listings" name={lang === 'vi' ? 'Tin đăng' : 'Listings'} fill="#8C532A" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="trades" name={lang === 'vi' ? 'Chốt mua' : 'Bought'} fill="#2A4D7C" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <TryInClassSticky
                      question={
                        lang === 'vi'
                          ? 'Nhà hàng chọn "Mua 2 tặng 1" hay "Combo 3 tính tiền 2" nhiều hơn dù giá thực trả giống hệt nhau? (Tversky & Kahneman, 1981; Thaler, 1985)'
                          : 'Which wording did Restaurants pick more often despite identical effective prices? Would you still buy if the deal said "33% off"?'
                      }
                      lang={lang}
                    />
                  </div>

                  {/* What-If Inventory Costing Comparison Table (FIFO vs WA vs LIFO) */}
                  <div className="lg:col-span-2 paper-card p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-extrabold text-base text-ink">
                          {lang === 'vi'
                            ? 'Đối chiếu Kế toán Giá vốn What-If (FIFO vs Bình quân vs LIFO)'
                            : 'Inventory Costing What-If Comparison (FIFO vs Weighted Average vs LIFO)'}
                        </h4>
                        <p className="text-xs text-muted">
                          {lang === 'vi'
                            ? 'Lưu ý: Chuẩn mực IFRS IAS 2 (2003) & Thông tư 200/2014/TT-BTC không cho phép LIFO — giữ lại ở đây để đối chiếu chênh lệch lợi nhuận khi giá nguyên liệu biến động.'
                            : 'IFRS IAS 2 (2003) and Vietnam Circular 200 (2014) do not permit LIFO; shown here to demonstrate how costing method shifts reported profit when input prices move.'}
                        </p>
                      </div>
                      <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-cinnamon/15 text-cinnamon font-bold">
                        Active: {snapshot.config.costingMethod}
                      </span>
                    </div>

                    {activeDebrief.judgements.length === 0 ? (
                      <p className="text-sm text-muted">
                        {lang === 'vi' ? 'Chưa có đĩa món nào để đối chiếu COGS.' : 'No cooked & served dishes to compare COGS this round.'}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-muted border-b border-[#E2DACB]">
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Nhà hàng / Món' : 'Restaurant / Dish'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Doanh thu' : 'Revenue'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Lãi FIFO' : 'FIFO Profit'}</th>
                              <th className="py-2 pr-3">{lang === 'vi' ? 'Lãi Bình quân' : 'Weighted Avg Profit'}</th>
                              <th className="py-2">{lang === 'vi' ? 'Lãi LIFO' : 'LIFO Profit'}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeDebrief.judgements.map((j) => (
                              <tr key={j.cookedId} className="border-b border-[#EFEAE0]">
                                <td className="py-2 pr-3 font-semibold">
                                  {j.teamName} — {t(DISHES[j.dishId].name, lang)}
                                </td>
                                <td className="py-2 pr-3 font-mono">${j.revenue}</td>
                                <td className="py-2 pr-3 font-mono font-bold text-leaf">${j.whatIfProfit.FIFO}</td>
                                <td className="py-2 pr-3 font-mono font-bold text-indigo">
                                  ${j.whatIfProfit.WEIGHTED_AVERAGE}
                                </td>
                                <td className="py-2 font-mono font-bold text-brick">${j.whatIfProfit.LIFO}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 4: EXPERIMENT */}
              {kolbStep === 3 && (
                <div className="paper-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <h3 className="text-lg font-extrabold text-plum">
                      {lang === 'vi' ? '4. Thử nghiệm chiến lược mới (Experiment)' : '4. Experiment — Test a New Strategy Next Round'}
                    </h3>
                    <p className="text-sm text-muted">
                      {lang === 'vi'
                        ? 'Cho mỗi đội 60 giây chốt một thay đổi cụ thể (cách thương lượng B2B, chọn món chay/bò, hoặc đổi kiểu bày trí) trước khi mở vòng tiếp theo.'
                        : 'Give each team 60 seconds to pick one concrete adjustment — B2B framing, dish selection, or plating — before starting the next round.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAction('host:next_round')}
                      className="px-5 py-3 rounded-xl bg-leaf text-white font-extrabold text-sm hover:brightness-110"
                    >
                      {lang === 'vi' ? `Sang Vòng ${snapshot.round + 1}` : `Launch Round ${snapshot.round + 1}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction('host:end_game')}
                      className="px-5 py-3 rounded-xl border border-brick text-brick font-bold text-sm hover:bg-brick/10"
                    >
                      {lang === 'vi' ? 'Kết thúc & Mở khảo sát' : 'Finish & Open Survey'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 4: HOST TUNING PANEL ==================== */}
      {tab === 'tuning' && (
        <HostTuningPanel
          config={snapshot.config}
          lang={lang}
          onSave={(partial) => handleAction('host:update_config', partial)}
        />
      )}

      {/* ==================== TAB 5: SURVEY & EXPORT ==================== */}
      {tab === 'survey' && (
        <div className="space-y-5">
          <div className="paper-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-ink">
                {lang === 'vi' ? 'Xuất dữ liệu nghiên cứu & Giảng dạy' : 'Research & Classroom Data Export'}
              </h2>
              <p className="text-sm text-muted">
                {lang === 'vi'
                  ? 'Bao gồm toàn bộ giao dịch B2B, lựa chọn Framing, sổ cái COGS What-If và khảo sát sau game.'
                  : 'Includes every B2B trade, framing choice, What-If COGS judgement, and post-game Likert survey.'}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onExport('csv')}
                className="px-4 py-2.5 rounded-xl bg-leaf text-white text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => onExport('json')}
                className="px-4 py-2.5 rounded-xl bg-ink text-paper text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>
            </div>
          </div>

          <div className="paper-card p-5 space-y-4">
            <h3 className="font-extrabold text-base text-ink">
              {lang === 'vi'
                ? `Kết quả Khảo sát sau trò chơi (${snapshot.surveys.length} phản hồi)`
                : `Post-Game Survey Summary (${snapshot.surveys.length} responses)`}
            </h3>
            {snapshot.surveys.length === 0 ? (
              <p className="text-sm text-muted">
                {lang === 'vi'
                  ? 'Khảo sát tự động hiển thị trên điện thoại sinh viên khi Host nhấn "Kết thúc" (End Game).'
                  : 'The post-game Likert survey automatically appears on student phones once the Host ends the game.'}
              </p>
            ) : (
              <>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={surveyAverages}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2DACB" />
                      <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="score" name="Avg (1–5)" fill="#2A4D7C" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {snapshot.surveys.map((s) => (
                    <div key={s.id} className="bg-paper p-3 rounded-xl border border-[#E2DACB] text-sm">
                      <div className="font-bold text-xs text-indigo mb-1">
                        {s.playerName} · {s.teamName} ({s.role})
                      </div>
                      <p className="text-ink">{s.comment || '—'}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function HostTuningPanel({
  config,
  lang,
  onSave,
}: {
  config: GameConfig;
  lang: Language;
  onSave: (partial: Partial<GameConfig>) => void;
}) {
  const [draft, setDraft] = useState<GameConfig>(() => structuredClone(config));
  const [savedFlag, setSavedFlag] = useState(false);

  const commit = () => {
    onSave(draft);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="paper-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-ink">
            {lang === 'vi' ? 'Bảng tinh chỉnh thông số cho Giảng viên' : 'Host Tuning Panel'}
          </h2>
          <p className="text-xs text-muted">
            {lang === 'vi'
              ? 'Điều chỉnh markup thực đơn, phương pháp tính giá vốn, đồng hồ từng nhịp, 8 sự kiện và dải giá nguyên liệu.'
              : 'Tune menu markup, costing method, phase timers, market events, ingredient price bands, and plating multipliers.'}
          </p>
        </div>
        <button
          type="button"
          onClick={commit}
          className="px-5 py-2.5 rounded-xl bg-brick text-white text-sm font-bold inline-flex items-center gap-1.5"
        >
          {savedFlag ? <Check className="w-4 h-4" /> : null}
          {savedFlag ? (lang === 'vi' ? 'Đã lưu!' : 'Saved!') : lang === 'vi' ? 'Áp dụng thay đổi' : 'Apply Settings'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Core Economics & Costing */}
        <div className="paper-card p-5 space-y-4">
          <h3 className="font-bold text-base text-ink">
            {lang === 'vi' ? 'Kinh tế cốt lõi & Kế toán' : 'Core Economics & Inventory Costing'}
          </h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="block">
              <span className="text-xs font-semibold text-muted">menu_markup</span>
              <input
                type="number"
                step="0.1"
                min="1"
                max="3"
                value={draft.menuMarkup}
                onChange={(e) => setDraft({ ...draft, menuMarkup: Number(e.target.value) || 1.6 })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted flex items-center gap-1">
                {lang === 'vi' ? 'Phương pháp COGS' : 'Costing Method'}
                {config.costingLocked && <Lock className="w-3 h-3 text-brick" />}
              </span>
              <select
                disabled={config.costingLocked}
                value={draft.costingMethod}
                onChange={(e) => setDraft({ ...draft, costingMethod: e.target.value as CostingMethod })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono disabled:opacity-50"
              >
                <option value="FIFO">FIFO (Default / IAS 2)</option>
                <option value="WEIGHTED_AVERAGE">Weighted Average (IAS 2)</option>
                <option value="LIFO">LIFO (Teaching Contrast)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted">Seller Starting Cash ($)</span>
              <input
                type="number"
                value={draft.startingCashSeller}
                onChange={(e) => setDraft({ ...draft, startingCashSeller: Number(e.target.value) || 40 })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted">Restaurant Starting Cash ($)</span>
              <input
                type="number"
                value={draft.startingCashRestaurant}
                onChange={(e) => setDraft({ ...draft, startingCashRestaurant: Number(e.target.value) || 45 })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted">Opening Stock Value ($)</span>
              <input
                type="number"
                value={draft.openingStockTargetValue}
                onChange={(e) => setDraft({ ...draft, openingStockTargetValue: Number(e.target.value) || 30 })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted">Total Rounds</span>
              <input
                type="number"
                min="1"
                max="10"
                value={draft.totalRounds}
                onChange={(e) => setDraft({ ...draft, totalRounds: Number(e.target.value) || 5 })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted">overprice_walkaway_threshold</span>
              <input
                type="number"
                step="0.05"
                min="1"
                max="2"
                value={draft.overpriceWalkawayThreshold}
                onChange={(e) =>
                  setDraft({ ...draft, overpriceWalkawayThreshold: Math.max(1, Number(e.target.value) || 1.2) })
                }
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted">Max Served Dishes / Round</span>
              <input
                type="number"
                min="1"
                max="5"
                value={draft.maxDishesPerRestaurant}
                onChange={(e) =>
                  setDraft({ ...draft, maxDishesPerRestaurant: Math.max(1, Math.floor(Number(e.target.value) || 1)) })
                }
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-[#E2DACB]">
            <h4 className="text-xs font-bold text-muted mb-2">
              {lang === 'vi' ? 'Độ mạnh sự kiện (%)' : 'Shock Strength Multipliers (%)'}
            </h4>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['mild', 'clear', 'strong'] as ShockStrength[]).map((k) => (
                <label key={k} className="block">
                  <span className="text-[11px] text-muted capitalize">{k}</span>
                  <input
                    type="number"
                    step="5"
                    min="5"
                    max="100"
                    value={Math.round(draft.shockMultipliers[k] * 100)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        shockMultipliers: {
                          ...draft.shockMultipliers,
                          [k]: Math.max(0.05, (Number(e.target.value) || 15) / 100),
                        },
                      })
                    }
                    className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2DACB]">
            <h4 className="text-xs font-bold text-muted mb-2">
              {lang === 'vi' ? 'Thời lượng từng nhịp (giây)' : 'Phase Timers (seconds)'}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {(Object.keys(draft.timers) as Array<keyof GameConfig['timers']>).map((key) => (
                <label key={key} className="block">
                  <span className="text-[11px] text-muted block truncate">{key}</span>
                  <input
                    type="number"
                    min="5"
                    value={draft.timers[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        timers: { ...draft.timers, [key]: Math.max(5, Number(e.target.value) || 30) },
                      })
                    }
                    className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-[#D4CBB8] bg-paper font-mono"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* 8 Events Toggles & Strengths */}
        <div className="paper-card p-5 space-y-3">
          <h3 className="font-bold text-base text-ink">
            {lang === 'vi' ? 'Bật / Tắt & Chỉnh độ mạnh 8 Sự kiện' : 'Enable & Tune 8 Market Events'}
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {EVENT_ORDER.map((id) => {
              const ev = draft.events[id];
              return (
                <div key={id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-paper border border-[#E2DACB] text-xs">
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ev.enabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          events: { ...draft.events, [id]: { ...ev, enabled: e.target.checked } },
                        })
                      }
                    />
                    {t(ev.name, lang)}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {ev.supplyShock && (
                      <select
                        value={ev.supplyShock.strength}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            events: {
                              ...draft.events,
                              [id]: {
                                ...ev,
                                supplyShock: { ...ev.supplyShock!, strength: e.target.value as ShockStrength },
                              },
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-[11px]"
                        title="Supply Shock Strength"
                      >
                        <option value="mild">S: mild</option>
                        <option value="clear">S: clear</option>
                        <option value="strong">S: strong</option>
                      </select>
                    )}
                    {ev.demandShock && (
                      <select
                        value={ev.demandShock.strength}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            events: {
                              ...draft.events,
                              [id]: {
                                ...ev,
                                demandShock: { ...ev.demandShock!, strength: e.target.value as ShockStrength },
                              },
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-[11px]"
                        title="Demand Shock Strength"
                      >
                        <option value="mild">D: mild</option>
                        <option value="clear">D: clear</option>
                        <option value="strong">D: strong</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ingredient Price Bands [min, typical, max, floor] */}
        <div className="paper-card p-5 space-y-3">
          <h3 className="font-bold text-base text-ink">
            {lang === 'vi'
              ? 'Dải giá 10 Nguyên liệu (min / typ / max / sàn)'
              : '10 Ingredient Price Bands (min / typ / max / floor $)'}
          </h3>
          <div className="space-y-1.5 text-xs">
            <div className="grid grid-cols-12 gap-1 px-2 text-[10px] font-bold text-muted">
              <span className="col-span-4">{lang === 'vi' ? 'Nguyên liệu' : 'Ingredient'}</span>
              <span className="col-span-2 text-center">Min</span>
              <span className="col-span-2 text-center">Typ</span>
              <span className="col-span-2 text-center">Max</span>
              <span className="col-span-2 text-center">Floor</span>
            </div>
            {INGREDIENT_ORDER.map((id: IngredientId) => {
              const ing = draft.ingredients[id];
              const patchIng = (field: 'minPrice' | 'typicalPrice' | 'maxPrice' | 'floorPrice', val: number) =>
                setDraft({
                  ...draft,
                  ingredients: {
                    ...draft.ingredients,
                    [id]: { ...ing, [field]: Number.isFinite(val) ? val : ing[field] },
                  },
                });
              return (
                <div
                  key={id}
                  className="grid grid-cols-12 items-center gap-1 p-1.5 rounded-lg bg-paper border border-[#E2DACB]"
                >
                  <span className="col-span-4 font-semibold truncate">{t(ing.name, lang)}</span>
                  <input
                    type="number"
                    step="0.5"
                    value={ing.minPrice}
                    onChange={(e) => patchIng('minPrice', Number(e.target.value))}
                    className="col-span-2 px-1 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-center"
                  />
                  <input
                    type="number"
                    step="0.5"
                    value={ing.typicalPrice}
                    onChange={(e) => patchIng('typicalPrice', Number(e.target.value))}
                    className="col-span-2 px-1 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-center font-bold"
                  />
                  <input
                    type="number"
                    step="0.5"
                    value={ing.maxPrice}
                    onChange={(e) => patchIng('maxPrice', Number(e.target.value))}
                    className="col-span-2 px-1 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-center"
                  />
                  <input
                    type="number"
                    step="0.5"
                    value={ing.floorPrice}
                    onChange={(e) => patchIng('floorPrice', Number(e.target.value))}
                    className="col-span-2 px-1 py-1 rounded border border-[#D4CBB8] bg-card font-mono text-center text-brick"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Plating Multipliers & Per-Diner Profile / Plating Reaction Tuning */}
        <div className="paper-card p-5 space-y-4">
          <h3 className="font-bold text-base text-ink">
            {lang === 'vi' ? 'Hệ số Bày trí & Hồ sơ 10 Thực khách' : 'Plating Multipliers & 10 Diner Profiles'}
          </h3>
          <div className="grid grid-cols-5 gap-2 text-xs">
            {(['strong_down', 'slight_down', 'neutral', 'slight_up', 'strong_up'] as PlatingReactionKey[]).map((key) => (
              <label key={key} className="block text-center">
                <span
                  className="block py-1 rounded-t-lg font-bold"
                  style={{ backgroundColor: PLATING_SYMBOLS[key].bg, color: PLATING_SYMBOLS[key].fg }}
                >
                  {PLATING_SYMBOLS[key].symbol}
                </span>
                <input
                  type="number"
                  step="0.05"
                  value={draft.platingMultipliers[key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      platingMultipliers: {
                        ...draft.platingMultipliers,
                        [key]: Math.max(0.5, Number(e.target.value) || 1),
                      },
                    })
                  }
                  className="w-full px-1 py-1.5 rounded-b-lg border border-t-0 border-[#D4CBB8] bg-paper text-center font-mono"
                />
              </label>
            ))}
          </div>

          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1 text-[11px]">
            {DINER_ORDER.map((dinerId) => {
              const d = draft.diners[dinerId];
              if (!d) return null;
              return (
                <div
                  key={dinerId}
                  className="flex flex-wrap items-center justify-between gap-1.5 p-2 rounded-lg bg-paper border border-[#E2DACB]"
                >
                  <span className="font-bold min-w-[115px]">{t(d.name, lang)}</span>
                  <select
                    value={d.spendTier}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        diners: {
                          ...draft.diners,
                          [dinerId]: { ...d, spendTier: e.target.value as SpendTier },
                        },
                      })
                    }
                    className="px-1.5 py-1 rounded border border-[#D4CBB8] bg-card font-mono"
                    title="Spend Tier"
                  >
                    {(['tight', 'modest', 'average', 'comfortable', 'generous'] as SpendTier[]).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {(['rustic', 'harmonious', 'refined'] as PlatingStyle[]).map((style) => (
                    <select
                      key={style}
                      value={d.platingReactions[style]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          diners: {
                            ...draft.diners,
                            [dinerId]: {
                              ...d,
                              platingReactions: {
                                ...d.platingReactions,
                                [style]: e.target.value as PlatingReactionKey,
                              },
                            },
                          },
                        })
                      }
                      className="px-1 py-1 rounded border border-[#D4CBB8] bg-card font-mono"
                      title={style}
                    >
                      <option value="strong_down">{style[0].toUpperCase()}: ▼▼</option>
                      <option value="slight_down">{style[0].toUpperCase()}: ▼</option>
                      <option value="neutral">{style[0].toUpperCase()}: –</option>
                      <option value="slight_up">{style[0].toUpperCase()}: ▲</option>
                      <option value="strong_up">{style[0].toUpperCase()}: ▲▲</option>
                    </select>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
