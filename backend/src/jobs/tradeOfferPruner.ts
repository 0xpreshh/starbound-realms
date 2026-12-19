import { Pool } from 'pg';
import { pruneStaleTradeOffers } from '../db/queries';
import { log } from '../logger';

/** Offers older than this (and still 'open') are considered stale (#415). */
export const DEFAULT_TRADE_OFFER_MAX_AGE_DAYS = 30;

/** How often the pruning job runs, mirroring the indexer's poll-interval pattern. */
export const DEFAULT_PRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000; // once a day

export interface TradeOfferPrunerHandle {
  stop: () => void;
}

export interface TradeOfferPrunerOptions {
  db: Pool;
  maxAgeDays?: number;
  intervalMs?: number;
  onError?: (err: unknown) => void;
}

/** Runs a single prune cycle: closes trade offers older than `maxAgeDays`. */
export async function runTradeOfferPruneCycle(db: Pool, maxAgeDays: number): Promise<string[]> {
  const closedOfferIds = await pruneStaleTradeOffers(db, maxAgeDays);

  log('info', 'trade offer prune cycle completed', {
    maxAgeDays,
    closedCount: closedOfferIds.length,
  });

  return closedOfferIds;
}

/**
 * Starts a background job that periodically closes trade offers past
 * `maxAgeDays` old, so the open-offers table doesn't grow unbounded and
 * `TradeView` doesn't get cluttered with stale offers (#415). Follows the
 * same setInterval-based scheduling pattern as the indexer's event listener
 * (see `indexer/eventListener.ts`).
 */
export function startTradeOfferPruner(options: TradeOfferPrunerOptions): TradeOfferPrunerHandle {
  const maxAgeDays = options.maxAgeDays ?? DEFAULT_TRADE_OFFER_MAX_AGE_DAYS;
  const intervalMs = options.intervalMs ?? DEFAULT_PRUNE_INTERVAL_MS;
  let stopped = false;
  let running = false;

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    try {
      await runTradeOfferPruneCycle(options.db, maxAgeDays);
    } catch (err) {
      options.onError?.(err);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMs);
  // node-only: don't keep the process alive solely for this timer.
  timer.unref?.();

  return {
    stop: () => {
      stopped = true;
      clearInterval(timer);
    },
  };
}
