import { afterEach, describe, expect, it } from 'vitest';
import { RoomManager } from '../roomManager';

describe('RoomManager full multi-round & security flow', () => {
  let manager: RoomManager | null = null;

  afterEach(() => {
    manager?.destroy();
    manager = null;
  });

  it('runs Lobby -> Round 1 (skips Wholesale) -> Round 2 (Wholesale) -> Debrief -> Export and hides WTP from students', () => {
    manager = new RoomManager(() => {});
    const room = manager.createRoom('host-sock');
    expect(room.roomCode).toHaveLength(6);

    // Spawn 4 bot teams (2 Sellers + 2 Restaurants) + 1 human Restaurant with 2 teammates
    expect(manager.spawnBots(room.roomCode).ok).toBe(true);
    const created = manager.createTeam(room.roomCode, 'Human Kitchen', 'restaurant');
    expect(created.ok).toBe(true);
    const humanTeamId = created.team!.id;

    expect(manager.joinTeam(room.roomCode, humanTeamId, 'sock-a', 'Alice').ok).toBe(true);
    expect(manager.joinTeam(room.roomCode, humanTeamId, 'sock-b', 'Bob').ok).toBe(true);

    // Start Round 1: must lock costingMethod and skip WHOLESALE directly to AWAITING_DINER
    expect(manager.startGame(room.roomCode).ok).toBe(true);
    expect(room.phase).toBe('AWAITING_DINER');
    expect(room.round).toBe(1);
    expect(room.config.costingLocked).toBe(true);

    // Verify hidden data isolation: Host sees hostHiddenData, students NEVER see hostHiddenData or diners config
    const hostSnap = manager.getSnapshot(room.roomCode, 'host')!;
    const studentSnap = manager.getSnapshot(room.roomCode, 'restaurant')!;
    expect(hostSnap.hostHiddenData).not.toBeNull();
    expect(studentSnap.hostHiddenData).toBeNull();
    expect(Object.keys(studentSnap.config.diners)).toHaveLength(0);

    // Step through Round 1 phases: AWAITING_DINER -> STRATEGY -> B2B_MARKET -> COOKING -> SERVING -> JUDGING -> DEBRIEF
    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('STRATEGY');

    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('B2B_MARKET');
    expect(room.listings.length).toBeGreaterThan(0);

    // Verify bot trades happened cleanly
    expect(room.trades.length).toBeGreaterThan(0);

    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('COOKING');

    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('SERVING');

    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('JUDGING');
    expect(room.roundHistory).toHaveLength(1);

    manager.skipPhase(room.roomCode);
    expect(room.phase).toBe('DEBRIEF');

    // Start Round 2: must enter WHOLESALE (Round 2+ does NOT skip WHOLESALE)
    expect(manager.nextRound(room.roomCode).ok).toBe(true);
    expect(room.round).toBe(2);
    expect(room.phase).toBe('WHOLESALE');

    // CSV export includes trades & judgements
    const csv = manager.exportCsv(room.roomCode)!;
    expect(csv).toContain('B2B_TRADE');
  });
});
