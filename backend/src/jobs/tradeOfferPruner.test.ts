import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  runTradeOfferPruneCycle,
  startTradeOfferPruner,
  DEFAULT_TRADE_OFFER_MAX_AGE_DAYS,
} from './tradeOfferPruner';

vi.mock('../db/queries', () => ({
  pruneStaleTradeOffers: vi.fn(),
}));

vi.mock('../logger', () => ({
  log: vi.fn(),
}));

import { pruneStaleTradeOffers } from '../db/queries';
import { log } from '../logger';

function fakeDb() {
  return {} as any;
}

// ── runTradeOfferPruneCycle ──────────────────────────────────────────────────

describe('runTradeOfferPruneCycle', () => {
  it('prunes using the given max age and returns the closed offer ids', async () => {
    (pruneStaleTradeOffers as any).mockResolvedValueOnce(['offer-1', 'offer-2']);
    const db = fakeDb();

    const closed = await runTradeOfferPruneCycle(db, 30);

    expect(pruneStaleTradeOffers).toHaveBeenCalledWith(db, 30);
    expect(closed).toEqual(['offer-1', 'offer-2']);
    expect(log).toHaveBeenCalledWith(
      'info',
      'trade offer prune cycle completed',
      expect.objectContaining({ maxAgeDays: 30, closedCount: 2 })
    );
  });
});

// ── startTradeOfferPruner ────────────────────────────────────────────────────

describe('startTradeOfferPruner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('runs a prune cycle on each tick using the configured interval and max age', async () => {
    (pruneStaleTradeOffers as any).mockResolvedValue([]);
    const db = fakeDb();

    const handle = startTradeOfferPruner({ db, maxAgeDays: 7, intervalMs: 1000 });

    await vi.advanceTimersByTimeAsync(1000);
    expect(pruneStaleTradeOffers).toHaveBeenNthCalledWith(1, db, 7);

    await vi.advanceTimersByTimeAsync(1000);
    expect(pruneStaleTradeOffers).toHaveBeenNthCalledWith(2, db, 7);

    handle.stop();
  });

  it('defaults to a 30-day max age when none is provided', async () => {
    (pruneStaleTradeOffers as any).mockResolvedValue([]);
    const db = fakeDb();

    const handle = startTradeOfferPruner({ db, intervalMs: 1000 });

    await vi.advanceTimersByTimeAsync(1000);
    expect(pruneStaleTradeOffers).toHaveBeenCalledWith(db, DEFAULT_TRADE_OFFER_MAX_AGE_DAYS);

    handle.stop();
  });

  it('stops ticking once stop() is called', async () => {
    (pruneStaleTradeOffers as any).mockResolvedValue([]);
    const db = fakeDb();

    const handle = startTradeOfferPruner({ db, maxAgeDays: 7, intervalMs: 1000 });
    handle.stop();

    await vi.advanceTimersByTimeAsync(5000);
    expect(pruneStaleTradeOffers).not.toHaveBeenCalled();
  });

  it('calls onError and keeps ticking when a prune cycle rejects', async () => {
    (pruneStaleTradeOffers as any)
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValueOnce([]);
    const db = fakeDb();
    const onError = vi.fn();

    const handle = startTradeOfferPruner({ db, maxAgeDays: 7, intervalMs: 1000, onError });

    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledWith(expect.any(Error));

    await vi.advanceTimersByTimeAsync(1000);
    expect(pruneStaleTradeOffers).toHaveBeenCalledTimes(2);

    handle.stop();
  });
});
