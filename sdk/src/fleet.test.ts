import { describe, it, expect, vi } from 'vitest';
import { decodeInvokeArgs } from './xdr.testutil.js';
import { StarboundClient } from './client.js';
import { Keypair, scValToNative, StrKey } from '@stellar/stellar-sdk';
import {
  getUnitCost,
  getUnitUpkeep,
  calculateFleetAttack,
  calculateFleetDefense,
  isFleetEmpty,
  Fleet,
  FleetClient,
  unitTypeToScVal,
} from './fleet.js';

// ── getUnitCost ───────────────────────────────────────────────────────────────

describe('getUnitCost', () => {
  it('returns correct cost for Scout', () => {
    const cost = getUnitCost('Scout');
    expect(cost.iron).toBe(10n);
    expect(cost.energy).toBe(5n);
  });

  it('returns correct cost for Fighter', () => {
    const cost = getUnitCost('Fighter');
    expect(cost.iron).toBe(25n);
    expect(cost.energy).toBe(15n);
  });

  it('returns correct cost for Cruiser', () => {
    const cost = getUnitCost('Cruiser');
    expect(cost.iron).toBe(60n);
    expect(cost.energy).toBe(40n);
  });

  it('returns correct cost for Dreadnought', () => {
    const cost = getUnitCost('Dreadnought');
    expect(cost.iron).toBe(150n);
    expect(cost.energy).toBe(100n);
  });
});

// ── getUnitUpkeep ─────────────────────────────────────────────────────────────

describe('getUnitUpkeep', () => {
  it('returns correct upkeep for Scout', () => {
    const upkeep = getUnitUpkeep('Scout');
    expect(upkeep.energy).toBe(1n);
  });

  it('returns correct upkeep for Fighter', () => {
    const upkeep = getUnitUpkeep('Fighter');
    expect(upkeep.energy).toBe(2n);
  });

  it('returns correct upkeep for Cruiser', () => {
    const upkeep = getUnitUpkeep('Cruiser');
    expect(upkeep.energy).toBe(5n);
  });

  it('returns correct upkeep for Dreadnought', () => {
    const upkeep = getUnitUpkeep('Dreadnought');
    expect(upkeep.energy).toBe(12n);
  });
});

// ── calculateFleetAttack ──────────────────────────────────────────────────────

describe('calculateFleetAttack', () => {
  it('returns 0 for an empty fleet', () => {
    const fleet = emptyFleet();
    expect(calculateFleetAttack(fleet)).toBe(0);
  });

  it('calculates attack for scouts only', () => {
    const fleet = { ...emptyFleet(), scouts: 3 };
    expect(calculateFleetAttack(fleet)).toBe(6); // 3 * 2
  });

  it('calculates attack for mixed fleet', () => {
    const fleet = { ...emptyFleet(), scouts: 1, fighters: 1, cruisers: 1, dreadnoughts: 1 };
    expect(calculateFleetAttack(fleet)).toBe(49); // 2 + 5 + 12 + 30
  });

  it('calculates attack for dreadnoughts only', () => {
    const fleet = { ...emptyFleet(), dreadnoughts: 2 };
    expect(calculateFleetAttack(fleet)).toBe(60); // 2 * 30
  });
});

// ── calculateFleetDefense ─────────────────────────────────────────────────────

describe('calculateFleetDefense', () => {
  it('returns 0 for an empty fleet', () => {
    const fleet = emptyFleet();
    expect(calculateFleetDefense(fleet)).toBe(0);
  });

  it('calculates defense for fighters only', () => {
    const fleet = { ...emptyFleet(), fighters: 4 };
    expect(calculateFleetDefense(fleet)).toBe(12); // 4 * 3
  });

  it('calculates defense for mixed fleet', () => {
    const fleet = { ...emptyFleet(), scouts: 1, fighters: 1, cruisers: 1, dreadnoughts: 1 };
    expect(calculateFleetDefense(fleet)).toBe(32); // 1 + 3 + 8 + 20
  });
});

// ── isFleetEmpty ──────────────────────────────────────────────────────────────

describe('isFleetEmpty', () => {
  it('returns true when fleet has no units', () => {
    expect(isFleetEmpty(emptyFleet())).toBe(true);
  });

  it('returns false when fleet has scouts', () => {
    expect(isFleetEmpty({ ...emptyFleet(), scouts: 1 })).toBe(false);
  });

  it('returns false when fleet has only dreadnoughts', () => {
    expect(isFleetEmpty({ ...emptyFleet(), dreadnoughts: 1 })).toBe(false);
  });
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function emptyFleet(): Fleet {
  return {
    scouts: 0,
    fighters: 0,
    cruisers: 0,
    dreadnoughts: 0,
    location: 0,
    lastMoved: 0,
  };
}

// ── FleetClient.getFleet ─────────────────────────────────────────────────────

const PLAYER = Keypair.random().publicKey();
const FLEET_ID = StrKey.encodeContract(Buffer.alloc(32, 7));

function makeClient(overrides: Record<string, ReturnType<typeof vi.fn>>): StarboundClient {
  return { contractIds: { fleet: FLEET_ID }, ...overrides } as unknown as StarboundClient;
}

describe('FleetClient.getFleet', () => {
  it("maps the contract's snake_case last_moved field to the SDK's camelCase shape", async () => {
    const simulateReadCall = vi.fn().mockResolvedValue({
      scouts: 2,
      fighters: 1,
      cruisers: 0,
      dreadnoughts: 0,
      location: 5,
      last_moved: 1000n,
    });
    const fleetClient = new FleetClient(makeClient({ simulateReadCall }));

    const fleet = await fleetClient.getFleet(PLAYER);

    expect(fleet).toEqual({
      scouts: 2,
      fighters: 1,
      cruisers: 0,
      dreadnoughts: 0,
      location: 5,
      lastMoved: 1000,
    });
  });

  it('calls get_fleet with the player address', async () => {
    const simulateReadCall = vi.fn().mockResolvedValue({
      scouts: 0, fighters: 0, cruisers: 0, dreadnoughts: 0, location: 0, last_moved: 0n,
    });
    const fleetClient = new FleetClient(makeClient({ simulateReadCall }));

    await fleetClient.getFleet(PLAYER);

    expect(simulateReadCall).toHaveBeenCalledWith(FLEET_ID, 'get_fleet', [expect.anything()]);
  });
});

// ── unitTypeToScVal ──────────────────────────────────────────────────────────

describe('unitTypeToScVal', () => {
  it('encodes a unit type as a one-symbol vec, matching resourceTypeToScVal\'s pattern', () => {
    const scVal = unitTypeToScVal('Dreadnought');

    expect(scValToNative(scVal)).toEqual(['Dreadnought']);
  });
});

// ── FleetClient.buildUnit ────────────────────────────────────────────────────

describe('FleetClient.buildUnit', () => {
  it('submits a build_unit call for the given player, unit type, and count', async () => {
    const submitTransaction = vi.fn().mockResolvedValue({ status: 'SUCCESS' });
    const fleetClient = new FleetClient(makeClient({ submitTransaction }));
    const sign = vi.fn();

    await fleetClient.buildUnit(PLAYER, 'Fighter', 3, sign);

    expect(submitTransaction).toHaveBeenCalledTimes(1);
    const options = submitTransaction.mock.calls[0][0];
    expect(options.sourceAddress).toBe(PLAYER);
    expect(options.sign).toBe(sign);

    const args = decodeInvokeArgs(options.operation);
    expect(args[0]).toBe(PLAYER);
    expect(args[1]).toEqual(['Fighter']);
    expect(args[2]).toBe(3);
  });
});

// ── FleetClient.moveFleet ────────────────────────────────────────────────────

describe('FleetClient.moveFleet', () => {
  it('submits a move_fleet call for the given player and target system', async () => {
    const submitTransaction = vi.fn().mockResolvedValue({ status: 'SUCCESS' });
    const fleetClient = new FleetClient(makeClient({ submitTransaction }));
    const sign = vi.fn();

    await fleetClient.moveFleet(PLAYER, 4, sign);

    expect(submitTransaction).toHaveBeenCalledTimes(1);
    const options = submitTransaction.mock.calls[0][0];
    expect(options.sourceAddress).toBe(PLAYER);
    expect(options.sign).toBe(sign);

    const args = decodeInvokeArgs(options.operation);
    expect(args[0]).toBe(PLAYER);
    expect(args[1]).toBe(4);
  });
});

// ── Property-based tests: fleet combat math ──────────────────────────────────

const UNIT_KEYS = ['scouts', 'fighters', 'cruisers', 'dreadnoughts'] as const;
type UnitKey = (typeof UNIT_KEYS)[number];

const ATTACK_PER_UNIT: Record<UnitKey, number> = {
  scouts: 2,
  fighters: 5,
  cruisers: 12,
  dreadnoughts: 30,
};
const DEFENSE_PER_UNIT: Record<UnitKey, number> = {
  scouts: 1,
  fighters: 3,
  cruisers: 8,
  dreadnoughts: 20,
};

/** How many random fleets each property is checked against. */
const PROPERTY_RUNS = 200;

/**
 * Deterministic PRNG (mulberry32). A fixed seed means every run checks the same
 * fleets, so a failing property can be reproduced exactly.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fleet holding 0–50 of each unit type. */
function randomFleet(random: () => number): Fleet {
  const count = () => Math.floor(random() * 51);
  return {
    ...emptyFleet(),
    scouts: count(),
    fighters: count(),
    cruisers: count(),
    dreadnoughts: count(),
  };
}

function scaleFleet(fleet: Fleet, factor: number): Fleet {
  return {
    ...fleet,
    scouts: fleet.scouts * factor,
    fighters: fleet.fighters * factor,
    cruisers: fleet.cruisers * factor,
    dreadnoughts: fleet.dreadnoughts * factor,
  };
}

function mergeFleets(a: Fleet, b: Fleet): Fleet {
  return {
    ...a,
    scouts: a.scouts + b.scouts,
    fighters: a.fighters + b.fighters,
    cruisers: a.cruisers + b.cruisers,
    dreadnoughts: a.dreadnoughts + b.dreadnoughts,
  };
}

function withOneMore(fleet: Fleet, unit: UnitKey): Fleet {
  return { ...fleet, [unit]: fleet[unit] + 1 };
}

describe('fleet combat math — property checks', () => {
  it('attack and defense are never negative', () => {
    const random = seededRandom(1);
    for (let i = 0; i < PROPERTY_RUNS; i++) {
      const fleet = randomFleet(random);
      expect(calculateFleetAttack(fleet)).toBeGreaterThanOrEqual(0);
      expect(calculateFleetDefense(fleet)).toBeGreaterThanOrEqual(0);
    }
  });

  it('attack and defense are zero exactly when the fleet is empty', () => {
    const random = seededRandom(2);
    for (let i = 0; i < PROPERTY_RUNS; i++) {
      const fleet = randomFleet(random);
      const empty = isFleetEmpty(fleet);
      expect(calculateFleetAttack(fleet) === 0).toBe(empty);
      expect(calculateFleetDefense(fleet) === 0).toBe(empty);
    }
  });

  it('attack and defense scale linearly with unit count', () => {
    const random = seededRandom(3);
    for (let i = 0; i < PROPERTY_RUNS; i++) {
      const fleet = randomFleet(random);
      const factor = 1 + Math.floor(random() * 10);
      const scaled = scaleFleet(fleet, factor);
      expect(calculateFleetAttack(scaled)).toBe(calculateFleetAttack(fleet) * factor);
      expect(calculateFleetDefense(scaled)).toBe(calculateFleetDefense(fleet) * factor);
    }
  });

  it('attack and defense are additive across fleets', () => {
    const random = seededRandom(4);
    for (let i = 0; i < PROPERTY_RUNS; i++) {
      const a = randomFleet(random);
      const b = randomFleet(random);
      const merged = mergeFleets(a, b);
      const attackSum = calculateFleetAttack(a) + calculateFleetAttack(b);
      const defenseSum = calculateFleetDefense(a) + calculateFleetDefense(b);
      expect(calculateFleetAttack(merged)).toBe(attackSum);
      expect(calculateFleetDefense(merged)).toBe(defenseSum);
    }
  });

  it("adding one unit raises attack and defense by exactly that unit type's stats", () => {
    const random = seededRandom(5);
    for (let i = 0; i < PROPERTY_RUNS; i++) {
      const fleet = randomFleet(random);
      const unit = UNIT_KEYS[Math.floor(random() * UNIT_KEYS.length)];
      const next = withOneMore(fleet, unit);
      const attackGain = calculateFleetAttack(next) - calculateFleetAttack(fleet);
      const defenseGain = calculateFleetDefense(next) - calculateFleetDefense(fleet);
      expect(attackGain).toBe(ATTACK_PER_UNIT[unit]);
      expect(defenseGain).toBe(DEFENSE_PER_UNIT[unit]);
    }
  });
});
