import { DINER_ORDER, EVENT_ORDER } from '../../shared/gameConfig';
import type { DinerId, EventId, GameConfig } from '../../shared/types';

export function pickNextEvent(
  config: GameConfig,
  lastEventId: EventId | null,
  rng: () => number = Math.random
): EventId {
  const enabled = EVENT_ORDER.filter((id) => config.events[id]?.enabled);
  const pool = enabled.length > 0 ? enabled : EVENT_ORDER;
  const candidates = pool.length > 1 && lastEventId ? pool.filter((id) => id !== lastEventId) : pool;
  const index = Math.floor(rng() * candidates.length);
  return candidates[Math.min(index, candidates.length - 1)];
}

export function pickNextDiner(
  usedDiners: DinerId[],
  rng: () => number = Math.random
): DinerId {
  const unused = DINER_ORDER.filter((id) => !usedDiners.includes(id));
  const lastDiner = usedDiners.length > 0 ? usedDiners[usedDiners.length - 1] : null;
  const pool =
    unused.length > 0
      ? unused
      : DINER_ORDER.filter((id) => id !== lastDiner);
  const index = Math.floor(rng() * pool.length);
  return pool[Math.min(index, pool.length - 1)];
}
