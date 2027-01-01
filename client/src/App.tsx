import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChefHat,
  FastForward,
  Globe,
  HelpCircle,
  KeyRound,
  LogOut,
  Play,
  Sparkles,
  Store,
  Users,
  Utensils,
  WifiOff,
} from 'lucide-react';
import type { Language, Role, RoomSnapshot, TeamRole } from '@shared/types';
import { HostDashboard } from './components/HostDashboard';
import { MarketEmblem } from './components/MarketVisuals';
import { PlayerView } from './components/PlayerView';
import { HowToPlayModal, ScienceDrawer } from './components/SharedPanels';
import { t, UI_COPY } from './i18n';
import { LocalMarketEngine, type ActionDispatcher } from './localEngine';
import { apiUrl, emitAck, IS_VERCEL_WITHOUT_BACKEND, socket } from './socket';
import { TycoonGame } from './tycoon/TycoonGame';
import { OnlineRoomGame } from './onlineRoom/OnlineRoomGame';

interface RoomInfoPreview {
  roomCode: string;
  phase: string;
  round: number;
  teams: Array<{ id: string; name: string; role: TeamRole; isBot: boolean; memberCount: number }>;
}

interface StoredSession {
  roomCode: string;
  role: Role;
  teamId?: string;
  playerName?: string;
  hostToken?: string;
}

const SESSION_KEY = 'market_frenzy_session_v1';
const GUIDE_SEEN_KEY = 'market_frenzy_guide_seen_v1';

function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredSession | null): void {
  try {
    if (!session) sessionStorage.removeItem(SESSION_KEY);
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function App() {
  const [showMultiplayer, setShowMultiplayer] = useState(() => Boolean(new URLSearchParams(window.location.search).get('room')));
  const [lang, setLang] = useState<Language>('vi');
  const [scienceOpen, setScienceOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => {
    try {
      return !localStorage.getItem(GUIDE_SEEN_KEY);
    } catch {
      return false;
    }
  });

  // Active game session state (Multiplayer Room default; optional Local Solo Demo)
  const localEngineRef = useRef<LocalMarketEngine | null>(null);
  const [isLocalMode, setIsLocalMode] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [hostToken, setHostToken] = useState<string>('');
  const [playerName, setPlayerName] = useState('');
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [socketConnected, setSocketConnected] = useState<boolean>(socket.connected);

  // Multiplayer Room Code -> Role Selection flow
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').toUpperCase();
  });
  const [roomPreview, setRoomPreview] = useState<RoomInfoPreview | null>(null);
  const [chosenRole, setChosenRole] = useState<TeamRole | null>(null);
  const [newTeamName, setNewTeamName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const closeGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  // Sync Local Engine snapshots if user opted into Local Demo
  useEffect(() => {
    const engine = localEngineRef.current;
    if (!isLocalMode || !engine || !role) return;
    const sync = () => {
      setSnapshot(engine.getSnapshot(role));
      setTeamId(engine.getTeamIdForRole(role));
    };
    sync();
    return engine.subscribe(sync);
  }, [isLocalMode, role]);

  useEffect(() => {
    return () => {
      localEngineRef.current?.destroy();
    };
  }, []);

  // Real-time Multiplayer Socket.IO state & F5 reconnect restore
  useEffect(() => {
    if (isLocalMode) return;

    const attemptRestore = async () => {
      setSocketConnected(true);
      const saved = readStoredSession();
      if (!saved) return;
      if (saved.role === 'host' && saved.hostToken) {
        const res = await emitAck<{ ok: boolean; snapshot?: RoomSnapshot; error?: string }>('host:rejoin_room', {
          roomCode: saved.roomCode,
          hostToken: saved.hostToken,
        });
        if (res.ok && res.snapshot) {
          setRole('host');
          setHostToken(saved.hostToken);
          setSnapshot(res.snapshot);
        } else if (res.error === 'Room not found' || res.error === 'Invalid host token') {
          saveStoredSession(null);
        }
      } else if (saved.teamId) {
        const res = await emitAck<{ ok: boolean; teamId?: string; role?: TeamRole; snapshot?: RoomSnapshot; error?: string }>(
          'player:join_team',
          { roomCode: saved.roomCode, teamId: saved.teamId, playerName: saved.playerName ?? 'Student' }
        );
        if (res.ok && res.snapshot && res.teamId && res.role) {
          setRole(res.role);
          setTeamId(res.teamId);
          setPlayerName(saved.playerName ?? 'Student');
          setSnapshot(res.snapshot);
        } else if (res.error === 'Room not found' || res.error === 'Team not found') {
          saveStoredSession(null);
        }
      }
    };

    const onDisconnect = () => setSocketConnected(false);
    const onState = (next: RoomSnapshot) => {
      if (!localEngineRef.current) setSnapshot(next);
    };
    socket.on('room:state', onState);
    socket.on('connect', attemptRestore);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) attemptRestore();
    return () => {
      socket.off('room:state', onState);
      socket.off('connect', attemptRestore);
      socket.off('disconnect', onDisconnect);
    };
  }, [isLocalMode]);

  // Auto-lookup room when opening ?room=XXXXXX link
  useEffect(() => {
    if (joinCode.length === 6 && !snapshot) {
      lookupRoom(joinCode);
    }
  }, [joinCode, snapshot]);

  const dispatch: ActionDispatcher = async (event, payload) => {
    if (isLocalMode && localEngineRef.current && role) {
      return localEngineRef.current.dispatch(role, event, payload) as never;
    }
    return emitAck(event, payload);
  };

  const handleExport = (format: 'csv' | 'json') => {
    if (isLocalMode && localEngineRef.current) {
      localEngineRef.current.exportFile(format);
      return;
    }
    if (!snapshot) return;
    window.open(apiUrl(`/api/rooms/${snapshot.roomCode}/export.${format}?token=${encodeURIComponent(hostToken)}`), '_blank');
  };

  const leaveSession = () => {
    if (!snapshot) return;
    if (!window.confirm(lang === 'vi' ? 'Rời khỏi phòng chơi hiện tại?' : 'Leave current room?')) return;
    localEngineRef.current?.destroy();
    localEngineRef.current = null;
    saveStoredSession(null);
    setIsLocalMode(false);
    setSnapshot(null);
    setRole(null);
    setTeamId(null);
    setHostToken('');
    setRoomPreview(null);
    setChosenRole(null);
  };

  const lookupRoom = async (code: string) => {
    setErrorMsg(null);
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    if (IS_VERCEL_WITHOUT_BACKEND) {
      setErrorMsg(
        lang === 'vi'
          ? 'Chưa gắn máy chủ phòng chơi (VITE_SERVER_URL) trên Vercel nên chưa tìm được phòng nhiều người.'
          : 'Multiplayer backend (VITE_SERVER_URL) is not configured on Vercel yet.'
      );
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/rooms/${clean}/info`));
      const data = await res.json();
      if (!data.ok) {
        setRoomPreview(null);
        setErrorMsg(lang === 'vi' ? 'Không tìm thấy mã phòng này. Hãy kiểm tra lại với Chủ trì (Host).' : data.error ?? 'Room not found');
      } else {
        setRoomPreview(data);
      }
    } catch {
      setErrorMsg(lang === 'vi' ? 'Không kết nối được tới máy chủ phòng chơi.' : 'Cannot reach game server.');
    }
  };

  const createHostRoom = async () => {
    setErrorMsg(null);
    const res = await emitAck<{ ok: boolean; roomCode?: string; hostToken?: string; snapshot?: RoomSnapshot; error?: string }>(
      'host:create_room'
    );
    if (!res.ok || !res.snapshot || !res.hostToken) {
      setErrorMsg(res.error ?? 'Failed to create room');
      return;
    }
    setIsLocalMode(false);
    setRole('host');
    setHostToken(res.hostToken);
    setSnapshot(res.snapshot);
    saveStoredSession({ roomCode: res.snapshot.roomCode, role: 'host', hostToken: res.hostToken });
  };

  const joinExistingTeam = async (tid: string) => {
    if (!roomPreview) return;
    setErrorMsg(null);
    const name = playerName.trim() || (lang === 'vi' ? 'Người chơi' : 'Player');
    const res = await emitAck<{ ok: boolean; teamId?: string; role?: TeamRole; snapshot?: RoomSnapshot; error?: string }>(
      'player:join_team',
      { roomCode: roomPreview.roomCode, teamId: tid, playerName: name }
    );
    if (!res.ok || !res.snapshot || !res.teamId || !res.role) {
      setErrorMsg(res.error ?? 'Could not join team');
      return;
    }
    setIsLocalMode(false);
    setPlayerName(name);
    setTeamId(res.teamId);
    setRole(res.role);
    setSnapshot(res.snapshot);
    saveStoredSession({ roomCode: res.snapshot.roomCode, role: res.role, teamId: res.teamId, playerName: name });
  };

  const createAndJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomPreview || !chosenRole || !newTeamName.trim()) return;
    setErrorMsg(null);
    const name = playerName.trim() || (lang === 'vi' ? 'Người chơi' : 'Player');
    const res = await emitAck<{ ok: boolean; teamId?: string; role?: TeamRole; snapshot?: RoomSnapshot; error?: string }>(
      'player:create_and_join_team',
      { roomCode: roomPreview.roomCode, teamName: newTeamName, role: chosenRole, playerName: name }
    );
    if (!res.ok || !res.snapshot || !res.teamId || !res.role) {
      setErrorMsg(res.error ?? 'Could not create team');
      return;
    }
    setIsLocalMode(false);
    setPlayerName(name);
    setTeamId(res.teamId);
    setRole(res.role);
    setSnapshot(res.snapshot);
    saveStoredSession({ roomCode: res.snapshot.roomCode, role: res.role, teamId: res.teamId, playerName: name });
  };

  const startLocalSoloSandbox = () => {
    setErrorMsg(null);
    localEngineRef.current?.destroy();
    const engine = new LocalMarketEngine('host');
    localEngineRef.current = engine;
    setIsLocalMode(true);
    setRole('host');
    setTeamId(null);
    setPlayerName('You');
    setSnapshot(engine.getSnapshot('host'));
  };

  const switchLocalRole = (nextRole: Role) => {
    if (!isLocalMode || !localEngineRef.current) return;
    setRole(nextRole);
    setTeamId(localEngineRef.current.getTeamIdForRole(nextRole));
    setSnapshot(localEngineRef.current.getSnapshot(nextRole));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="market-awning" />

      {/* Global Header */}
      <header className="max-w-7xl w-full mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 text-left">
          <MarketEmblem size={44} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-ink leading-none">
                {t(UI_COPY.title, lang)}
              </h1>
              <span className="hidden sm:inline-block text-xs font-bold px-2 py-0.5 rounded-full bg-brick/10 text-brick">
                BUMA 2026
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5">{t(UI_COPY.subtitle, lang)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick-Test Local Bar: ONLY visible if Host explicitly launched Local Solo Demo */}
          {isLocalMode && snapshot && role && (
            <div className="flex items-center gap-1 bg-card border border-[#D4CBB8] rounded-xl p-1 shadow-sm">
              {(['host', 'seller', 'restaurant'] as Role[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchLocalRole(r)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold capitalize transition-colors ${
                    role === r
                      ? r === 'host'
                        ? 'bg-brick text-white'
                        : r === 'seller'
                          ? 'bg-cinnamon text-white'
                          : 'bg-indigo text-white'
                      : 'text-ink hover:bg-paper'
                  }`}
                >
                  {r}
                </button>
              ))}
              <button
                type="button"
                onClick={() => localEngineRef.current?.advancePhase()}
                className="ml-1 px-2.5 py-1 rounded-lg bg-lantern text-ink text-[11px] font-extrabold inline-flex items-center gap-1"
              >
                <FastForward className="w-3.5 h-3.5" />
                {lang === 'vi' ? 'Qua nhịp →' : 'Next Beat →'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="px-3 py-2 rounded-xl bg-card border border-[#D8CFC0] hover:border-brick text-xs font-bold text-brick inline-flex items-center gap-1.5"
          >
            <HelpCircle className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'vi' ? 'Hướng dẫn' : 'How to Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => setScienceOpen(true)}
            className="px-3 py-2 rounded-xl bg-card border border-[#D8CFC0] hover:border-indigo text-xs font-bold text-indigo inline-flex items-center gap-1.5"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden md:inline">{t(UI_COPY.scienceLibrary, lang)}</span>
            <span className="md:hidden">Science</span>
          </button>

          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'en' ? 'vi' : 'en'))}
            className="px-3 py-2 rounded-xl bg-ink text-paper text-xs font-bold inline-flex items-center gap-1.5"
            aria-label="Switch language"
          >
            <Globe className="w-3.5 h-3.5" />
            {lang === 'en' ? 'EN · VI' : 'VI · EN'}
          </button>

          {snapshot && (
            <button
              type="button"
              onClick={leaveSession}
              className="px-3 py-2 rounded-xl bg-card border border-brick/35 text-brick text-xs font-bold inline-flex items-center gap-1 hover:bg-brick/10"
              title={lang === 'vi' ? 'Rời phòng chơi' : 'Leave room'}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'vi' ? 'Rời phòng' : 'Leave'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Live Reconnecting Banner so temporary Wi-Fi drops never feel like getting kicked */}
      {!isLocalMode && snapshot && !socketConnected && (
        <div className="max-w-7xl w-full mx-auto px-4 pb-2">
          <div className="bg-lantern/30 border border-lantern text-ink px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-brick shrink-0" />
            {lang === 'vi'
              ? 'Mất kết nối mạng tạm thời — Hệ thống đang tự kết nối lại vào đúng phòng và đội của bạn...'
              : 'Temporary network disconnect — Automatically reconnecting to your room & team...'}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pt-2">
        {!showMultiplayer && !snapshot ? (
          <TycoonGame onOpenMultiplayer={() => setShowMultiplayer(true)} />
        ) : showMultiplayer ? (
          <OnlineRoomGame onBackToTycoon={() => setShowMultiplayer(false)} />
        ) : !snapshot ? (
          <div className="max-w-5xl mx-auto px-4 pb-12 space-y-6">
            <div className="flex justify-start">
              <button
                onClick={() => setShowMultiplayer(false)}
                className="px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white border border-sand text-xs font-bold text-ink"
              >
                ← {lang === 'vi' ? 'Quay lại chế độ Tycoon (Chơi ngay)' : 'Back to Tycoon Mode'}
              </button>
            </div>
            {/* Compact Overview & Supply Chain Strip */}
            <div className="paper-card p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-xs font-bold text-brick">
                  {lang === 'vi'
                    ? 'TRÒ CHƠI MÔ PHỎNG KINH TẾ NHIỀU NGƯỜI CHƠI TRONG CÙNG PHÒNG'
                    : 'REAL-TIME MULTIPLAYER CLASSROOM MARKET SIMULATION'}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-ink mt-0.5">
                  {lang === 'vi'
                    ? 'Chủ trì tạo phòng · Người chơi nhập mã phòng & chọn vai trò'
                    : 'Host creates a room · Players enter Room Code & pick their role'}
                </h2>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                <div className="bg-chalkboard text-[#FAF4E3] p-2.5 rounded-xl border border-[#8B5A2B]">
                  <div className="text-[10px] font-mono text-[#E9D484]">
                    {lang === 'vi' ? 'HỆ THỐNG TỰ ĐỘNG' : 'AUTO SYSTEM'}
                  </div>
                  <div className="font-extrabold text-sm">Supplier →</div>
                  <div className="text-[#D5E1D8]">{lang === 'vi' ? '10 nguyên liệu giá sỉ' : '10 wholesale ingredients'}</div>
                </div>
                <div className="bg-[#FDF4EE] p-2.5 rounded-xl border border-cinnamon/40">
                  <div className="text-[10px] font-mono font-bold text-cinnamon">
                    {lang === 'vi' ? 'VAI NGƯỜI CHƠI' : 'PLAYER ROLE'}
                  </div>
                  <div className="font-extrabold text-sm text-ink">Seller →</div>
                  <div className="text-muted">{lang === 'vi' ? 'Nhập sỉ, KM & mặc cả B2B' : 'Restock, promos & haggle'}</div>
                </div>
                <div className="bg-[#EEF3FA] p-2.5 rounded-xl border border-indigo/40">
                  <div className="text-[10px] font-mono font-bold text-indigo">
                    {lang === 'vi' ? 'VAI NGƯỜI CHƠI' : 'PLAYER ROLE'}
                  </div>
                  <div className="font-extrabold text-sm text-ink">Restaurant →</div>
                  <div className="text-muted">{lang === 'vi' ? 'Mua B2B, nấu, bày trí & định giá' : 'Buy, cook, plate & price'}</div>
                </div>
                <div className="bg-[#EEF5F0] p-2.5 rounded-xl border border-leaf/40">
                  <div className="text-[10px] font-mono font-bold text-leaf">
                    {lang === 'vi' ? 'HỆ THỐNG TỰ ĐỘNG' : 'AUTO SYSTEM'}
                  </div>
                  <div className="font-extrabold text-sm text-ink">10 Diners</div>
                  <div className="text-muted">{lang === 'vi' ? 'Tự chấm món theo WTP ẩn' : 'Auto-judge via hidden WTP'}</div>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-brick/10 border border-brick/40 text-brick px-4 py-3 rounded-xl text-sm font-semibold">
                {errorMsg}
              </div>
            )}

            {/* TWO CLEAN MULTIPLAYER ENTRY COLUMNS: JOIN ROOM (PLAYERS) vs CREATE ROOM (HOST) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* PRIMARY: PLAYERS ENTER ROOM CODE -> PICK ROLE (SELLER / RESTAURANT) -> JOIN/CREATE TEAM */}
              <div className="lg:col-span-7 paper-card p-6 space-y-5 border-t-4 border-t-leaf">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-leaf">
                    <KeyRound className="w-4 h-4" />
                    {lang === 'vi' ? 'DÀNH CHO NGƯỜI CHƠI (NHIỀU NGƯỜI CÙNG VÀO PHÒNG)' : 'FOR PLAYERS (JOIN LIVE ROOM)'}
                  </div>
                  <h3 className="text-xl font-extrabold text-ink">
                    {lang === 'vi' ? 'Bước 1: Nhập Mã Phòng của Chủ trì' : 'Step 1: Enter Host’s Room Code'}
                  </h3>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="block text-xs font-bold text-muted mb-1">
                        {lang === 'vi' ? 'Mã phòng (6 ký tự)' : 'Room Code (6 chars)'}
                      </span>
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder={lang === 'vi' ? 'VD: A2H57F' : 'e.g. A2H57F'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper font-mono text-base font-bold tracking-widest uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-muted mb-1">
                        {lang === 'vi' ? 'Tên hiển thị của bạn' : 'Your Display Name'}
                      </span>
                      <input
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder={lang === 'vi' ? 'VD: Buma' : 'e.g. Buma'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CBB8] bg-paper text-sm font-medium placeholder:text-sm"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => lookupRoom(joinCode)}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-leaf text-white font-extrabold text-sm inline-flex items-center justify-center gap-1.5 hover:brightness-110"
                  >
                    {lang === 'vi' ? 'Vào phòng' : 'Find Room'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Step 2: Once room is found, let player pick their Role (Seller vs Restaurant) and Team */}
                {roomPreview && (
                  <div className="bg-paper rounded-2xl p-4 sm:p-5 border-2 border-leaf/35 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-leaf">
                          {lang === 'vi' ? '✓ Đã kết nối phòng' : '✓ Found Room'}
                        </span>
                        <span className="ml-2 font-mono font-extrabold text-base text-ink">{roomPreview.roomCode}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => lookupRoom(roomPreview.roomCode)}
                        className="text-xs font-bold text-indigo underline"
                      >
                        {lang === 'vi' ? 'Làm mới danh sách đội' : 'Refresh teams'}
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="text-sm font-extrabold text-ink">
                        {lang === 'vi'
                          ? 'Bước 2: Chọn vai trò bạn muốn tham gia trong phòng này'
                          : 'Step 2: Choose the role you want to play in this room'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setChosenRole('seller')}
                          className={`text-left p-3.5 rounded-xl border-2 transition-colors ${
                            chosenRole === 'seller'
                              ? 'border-cinnamon bg-[#FDF4EE] shadow-sm'
                              : 'border-[#DDD4C4] bg-card hover:border-cinnamon/50'
                          }`}
                        >
                          <div className="flex items-center gap-2 font-extrabold text-base text-cinnamon">
                            <Store className="w-5 h-5" />
                            Seller (Tiểu thương)
                          </div>
                          <p className="text-xs text-muted mt-1 leading-snug">
                            {lang === 'vi'
                              ? 'Nhập hàng sỉ từ Supplier (vòng 2+), đăng bán kèm khuyến mãi & mặc cả B2B.'
                              : 'Buy wholesale (R2+), post Framing promos & haggle B2B.'}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setChosenRole('restaurant')}
                          className={`text-left p-3.5 rounded-xl border-2 transition-colors ${
                            chosenRole === 'restaurant'
                              ? 'border-indigo bg-[#EEF3FA] shadow-sm'
                              : 'border-[#DDD4C4] bg-card hover:border-indigo/50'
                          }`}
                        >
                          <div className="flex items-center gap-2 font-extrabold text-base text-indigo">
                            <ChefHat className="w-5 h-5" />
                            Restaurant (Nhà hàng)
                          </div>
                          <p className="text-xs text-muted mt-1 leading-snug">
                            {lang === 'vi'
                              ? 'Đoán nhu cầu khách, mua nguyên liệu từ Seller, nấu 7 món, bày trí & đặt giá.'
                              : 'Read diner clues, buy B2B, cook 7 dishes, plate & price.'}
                          </p>
                        </button>
                      </div>
                    </div>

                    {/* Step 3: Pick existing team of that role OR create a new team */}
                    {chosenRole && (
                      <div className="space-y-3 pt-2 border-t border-[#DFD7C8]">
                        <div className="text-xs font-bold text-ink">
                          {lang === 'vi'
                            ? `Bước 3: Chọn đội ${chosenRole === 'seller' ? 'Tiểu thương' : 'Nhà hàng'} (chung 1 ví & kho) hoặc tạo đội mới`
                            : `Step 3: Join an existing ${chosenRole} team (shared wallet & stock) or create your own`}
                        </div>

                        {roomPreview.teams.filter((tm) => tm.role === chosenRole && !tm.isBot).length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {roomPreview.teams
                              .filter((tm) => tm.role === chosenRole && !tm.isBot)
                              .map((tm) => (
                                <button
                                  key={tm.id}
                                  type="button"
                                  onClick={() => joinExistingTeam(tm.id)}
                                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-card border border-[#DDD4C4] hover:border-leaf text-left"
                                >
                                  <span className="font-bold text-sm flex items-center gap-1.5">
                                    {tm.role === 'seller' ? (
                                      <Store className="w-4 h-4 text-cinnamon" />
                                    ) : (
                                      <Utensils className="w-4 h-4 text-indigo" />
                                    )}
                                    <span>
                                      {tm.name}
                                      <span className="block text-[11px] font-normal text-muted">
                                        {tm.memberCount} {lang === 'vi' ? 'thành viên' : 'members'}
                                      </span>
                                    </span>
                                  </span>
                                  <span className="text-xs font-extrabold text-leaf">
                                    {lang === 'vi' ? 'Vào đội →' : 'Join →'}
                                  </span>
                                </button>
                              ))}
                          </div>
                        )}

                        <form onSubmit={createAndJoinTeam} className="flex flex-wrap gap-2">
                          <input
                            value={newTeamName}
                            onChange={(e) => setNewTeamName(e.target.value)}
                            placeholder={
                              chosenRole === 'seller'
                                ? lang === 'vi'
                                  ? 'Tạo đội Seller mới (VD: Quầy Cô Ba)'
                                  : 'New Seller team name...'
                                : lang === 'vi'
                                  ? 'Tạo đội Restaurant mới (VD: Quán Phở Xưa)'
                                  : 'New Restaurant team name...'
                            }
                            className="flex-1 min-w-[200px] px-3 py-2.5 rounded-xl border border-[#D4CBB8] bg-card text-sm"
                          />
                          <button
                            type="submit"
                            className={`px-4 py-2.5 rounded-xl text-white font-extrabold text-sm ${
                              chosenRole === 'seller' ? 'bg-cinnamon' : 'bg-indigo'
                            }`}
                          >
                            {lang === 'vi' ? 'Tạo đội & Vào phòng chờ' : 'Create Team & Enter Lobby'}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECONDARY: HOST CREATES THE ROOM FOR EVERYONE TO JOIN */}
              <div className="lg:col-span-5 paper-card p-6 space-y-4 border-t-4 border-t-brick">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-brick">
                    <Sparkles className="w-4 h-4" />
                    {lang === 'vi' ? 'DÀNH CHO CHỦ TRÌ / GIẢNG VIÊN' : 'FOR ROOM HOST / LECTURER'}
                  </div>
                  <h3 className="text-xl font-extrabold text-ink">
                    {lang === 'vi' ? 'Tạo phòng chơi mới (Host)' : 'Create a New Classroom Room'}
                  </h3>
                  <p className="text-sm text-muted leading-relaxed">
                    {lang === 'vi'
                      ? 'Mở phòng để sinh Mã phòng 6 ký tự và link mạng LAN cho tất cả người chơi cùng tham gia. Bạn điều khiển 7 nhịp đồng hồ, chỉnh thông số và dẫn dắt tổng kết Kolb.'
                      : 'Generate a 6-character Room Code and LAN join link for all players. Control the 7-beat clock, tune parameters, and lead the Kolb debrief.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={createHostRoom}
                  className="w-full py-3.5 rounded-xl bg-brick text-white font-extrabold text-base inline-flex items-center justify-center gap-2 hover:brightness-110 shadow-sm"
                >
                  <Play className="w-5 h-5" />
                  {lang === 'vi' ? 'Tạo phòng ngay (Host)' : 'Create Room (Host)'}
                </button>

                {IS_VERCEL_WITHOUT_BACKEND && (
                  <div className="p-3 rounded-xl bg-lantern/20 border border-lantern/60 text-xs text-ink leading-relaxed">
                    <strong>{lang === 'vi' ? 'Lưu ý triển khai Vercel:' : 'Vercel Setup Required:'}</strong>{' '}
                    {lang === 'vi'
                      ? 'Vercel không chạy trực tiếp server Socket.IO. Hãy deploy backend bằng file render.yaml lên Render, gắn link vào biến VITE_SERVER_URL trên Vercel rồi Redeploy — hoặc dùng "Thử nghiệm 1 máy" bên dưới.'
                      : 'Vercel does not host persistent Socket.IO servers. Deploy render.yaml on Render, set VITE_SERVER_URL in Vercel Environment Variables and Redeploy — or use Solo Demo below.'}
                  </div>
                )}

                <div className="pt-3 border-t border-[#E2DACB] flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    {lang === 'vi' ? 'Chỉ muốn test 1 mình trước khi mở lớp?' : 'Want to test solo first?'}
                  </span>
                  <button
                    type="button"
                    onClick={startLocalSoloSandbox}
                    className="font-bold text-indigo hover:underline shrink-0"
                  >
                    {lang === 'vi' ? 'Thử nghiệm 1 máy →' : 'Solo Demo →'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : role === 'host' ? (
          <HostDashboard snapshot={snapshot} dispatch={dispatch} onExport={handleExport} lang={lang} />
        ) : teamId ? (
          <PlayerView snapshot={snapshot} teamId={teamId} playerName={playerName} dispatch={dispatch} lang={lang} />
        ) : null}
      </main>

      <HowToPlayModal open={guideOpen} onClose={closeGuide} lang={lang} />
      <ScienceDrawer open={scienceOpen} onClose={() => setScienceOpen(false)} lang={lang} />
    </div>
  );
}

export default App;
