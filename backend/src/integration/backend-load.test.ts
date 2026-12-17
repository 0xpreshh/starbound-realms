import { describe, it } from 'vitest';
import { Address, Keypair, nativeToScVal, rpc } from '@stellar/stellar-sdk';
import express from 'express';
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import { AddressInfo } from 'node:net';
import { Pool } from 'pg';
import { createGalaxyRouter } from '../api/routes/galaxy';
import { createPlayerRouter } from '../api/routes/player';
import { createBattleRouter } from '../api/routes/battle';
import { createLeaderboardRouter } from '../api/routes/leaderboard';
import { errorHandler } from '../api/middleware/errorHandler';
import { runIndexerPollCycle } from '../indexer/eventListener';

const runLoadTest = process.env.RUN_BACKEND_LOAD_TEST === '1';
const requestDurationMs = Number(process.env.LOAD_TEST_DURATION_MS ?? 5_000);
const requestConcurrency = Number(process.env.LOAD_TEST_CONCURRENCY ?? 24);
const simulatedEventCount = Number(process.env.LOAD_TEST_EVENTS ?? 5_000);
const PLAYER = Keypair.random().publicKey();
const CONTRACT_ID = 'C' + 'A'.repeat(55);

function makeDatabase(): Pool {
  const systems = Array.from({ length: 100 }, (_, systemId) => ({
    system_id: systemId,
    owner: PLAYER,
    coord_x: systemId % 10,
    coord_y: Math.floor(systemId / 10),
    resource_type: 'Iron',
    resource_yield: 10,
    defense_rating: 5,
    last_claimed: 0,
    upgrade_level: 0,
  }));
  const players = Array.from({ length: 20 }, (_, index) => ({
    address: `${PLAYER}-${index}`,
    systems_owned: index,
    last_active: new Date().toISOString(),
  }));
  const battles = Array.from({ length: 20 }, (_, battleId) => ({
    battle_id: battleId,
    attacker: PLAYER,
    defender: PLAYER,
    system_id: battleId,
    winner: PLAYER,
    rounds: 5,
    created_at: new Date().toISOString(),
  }));

  return {
    query: async (sql: string) => {
      if (sql.includes('star_systems')) return { rows: systems };
      if (sql.includes('battles')) return { rows: battles };
      if (sql.includes('players')) return { rows: players };
      return { rows: [] };
    },
  } as unknown as Pool;
}

function percentile(samples: number[], fraction: number): number {
  const sorted = [...samples].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

async function benchmarkReadRoutes(): Promise<{ requests: number; requestsPerSecond: number; p95Ms: number }> {
  const db = makeDatabase();
  const app = express();
  app.use('/galaxy', createGalaxyRouter(db));
  app.use('/player', createPlayerRouter(db));
  app.use('/battles', createBattleRouter(db));
  app.use('/leaderboard', createLeaderboardRouter(db));
  app.use(errorHandler);

  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  const routes = ['/galaxy?limit=100', '/player/recent', '/battles', '/leaderboard'];
  const samples: number[] = [];
  const startedAt = performance.now();
  const deadline = startedAt + requestDurationMs;
  let requestCount = 0;

  try {
    await Promise.all(Array.from({ length: requestConcurrency }, async (_, worker) => {
      while (performance.now() < deadline) {
        const requestStartedAt = performance.now();
        const route = routes[requestCount % routes.length];
        requestCount++;
        const response = await fetch(`http://127.0.0.1:${address.port}${route}`);
        await response.arrayBuffer();
        if (!response.ok) throw new Error(`Read route returned HTTP ${response.status}`);
        samples.push(performance.now() - requestStartedAt);
      }
    }));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }

  const elapsedSeconds = (performance.now() - startedAt) / 1000;
  return {
    requests: requestCount,
    requestsPerSecond: requestCount / elapsedSeconds,
    p95Ms: percentile(samples, 0.95),
  };
}

async function benchmarkIndexer(): Promise<{ events: number; eventsPerSecond: number; elapsedMs: number }> {
  const db = makeDatabase();
  const contractAddress = { contractId: () => CONTRACT_ID };
  const events = Array.from({ length: simulatedEventCount }, (_, index) => ({
    contractId: contractAddress,
    topic: [nativeToScVal('claimed', { type: 'symbol' }), new Address(PLAYER).toScVal()],
    value: nativeToScVal(index, { type: 'u32' }),
    ledger: index + 1,
  }));
  const rpcServer = {
    getEvents: async ({ cursor }: { cursor?: string }) => {
      const start = cursor ? Number(cursor) : 0;
      const page = events.slice(start, start + 100);
      const next = start + page.length;
      return {
        events: page,
        latestLedger: simulatedEventCount,
        cursor: next < simulatedEventCount ? String(next) : undefined,
      };
    },
  } as unknown as rpc.Server;

  const startedAt = performance.now();
  await runIndexerPollCycle(rpcServer, db, [CONTRACT_ID], 1);
  const elapsedMs = performance.now() - startedAt;
  return { events: simulatedEventCount, eventsPerSecond: simulatedEventCount / (elapsedMs / 1000), elapsedMs };
}

describe.skipIf(!runLoadTest)('backend load baseline', () => {
  it('measures read routes and simulated indexer event processing', async () => {
    const readRoutes = await benchmarkReadRoutes();
    const indexer = await benchmarkIndexer();
    console.log(JSON.stringify({
      environment: { node: process.version, concurrency: requestConcurrency, durationMs: requestDurationMs },
      readRoutes,
      indexer,
      database: 'mocked; SQL results are deterministic in-memory fixtures',
      rpc: 'mocked; one in-process response carries the full event batch',
    }, null, 2));
  }, 60_000);
});