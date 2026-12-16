export type GamePhase = 'home' | 'run' | 'pause' | 'over'
export type GameAction = 'Left' | 'Right' | 'Up' | 'Down' | 'Escape'
export type ObstacleKind = 'bus' | 'jump' | 'slide' | 'rickshaw'

export interface ObstacleRule {
  kind: ObstacleKind
  hitZ: number
  jumpClearHeight?: number
  slideClears?: boolean
}

export const OBSTACLE_RULES: Record<ObstacleKind, ObstacleRule> = {
  bus: { kind: 'bus', hitZ: 4.2 },
  rickshaw: { kind: 'rickshaw', hitZ: 1.38 },
  jump: { kind: 'jump', hitZ: 0.37, jumpClearHeight: 0.84 },
  slide: { kind: 'slide', hitZ: 0.37, slideClears: true },
}

export const BLOCK_LAYOUT: ObstacleKind[] = [
  'bus',
  'jump',
  'slide',
  'rickshaw',
  'jump',
  'slide',
  'bus',
  'jump',
  'slide',
]

export const LANE_WIDTH = 2.4
export const JUMP_DURATION = 0.84
export const JUMP_PEAK = 1.72
export const SLIDE_DURATION = 0.78

const INITIAL_BLOCK_LANES = [0, 0, -1, 1, -1, 0, 1, 0, -1]
const INITIAL_COIN_LANES = [0, -1, 1, 0, -1, 1]

export interface CoinState {
  x: number
  z: number
  visible: boolean
}

export interface BlockState {
  kind: ObstacleKind
  x: number
  z: number
}

export interface SimState {
  distance: number
  x: number
  lane: number
  jump: number
  slide: number
  count: number
  phase: number
  coins: CoinState[]
  blocks: BlockState[]
}

function damp(a: number, b: number, lambda: number, dt: number): number {
  return a + (b - a) * (1 - Math.exp(-lambda * dt))
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function createSim(): SimState {
  const sim: SimState = {
    distance: 0,
    x: 0,
    lane: 0,
    jump: 0,
    slide: 0,
    count: 0,
    phase: 0,
    coins: Array.from({ length: 36 }, (_, i) => ({
      x: INITIAL_COIN_LANES[Math.floor(i / 6)] * LANE_WIDTH,
      z: -5 - i * 3,
      visible: true,
    })),
    blocks: BLOCK_LAYOUT.map((kind, i) => ({
      kind,
      x: INITIAL_BLOCK_LANES[i] * LANE_WIDTH,
      z: -36 - 19 * i,
    })),
  }
  return sim
}

export function resetSim(sim: SimState): void {
  sim.distance = 0
  sim.x = 0
  sim.lane = 0
  sim.jump = 0
  sim.slide = 0
  sim.count = 0
  sim.phase = 0
  sim.blocks.forEach((b, i) => {
    b.x = INITIAL_BLOCK_LANES[i] * LANE_WIDTH
    b.z = -36 - 19 * i
  })
  sim.coins.forEach((c, i) => {
    c.visible = true
    c.x = INITIAL_COIN_LANES[Math.floor(i / 6)] * LANE_WIDTH
    c.z = -5 - i * 3
  })
}

export function applySimAction(sim: SimState, action: GameAction): void {
  if (action === 'Left' || action === 'Right') {
    sim.lane = clamp(sim.lane + (action === 'Left' ? -1 : 1), -1, 1)
  } else if (action === 'Up' && !sim.jump && !sim.slide) {
    sim.jump = JUMP_DURATION
  } else if (action === 'Down' && !sim.slide) {
    sim.jump = 0
    sim.slide = SLIDE_DURATION
  }
}

export function getJumpHeight(jump: number): number {
  return jump ? JUMP_PEAK * Math.sin((Math.PI * jump) / JUMP_DURATION) : 0
}

export function computeScore(distance: number, count: number): number {
  return Math.floor(distance) + count * 10
}

export function stepSim(
  sim: SimState,
  dt: number,
  rng: () => number = Math.random
): { height: number; crashed: boolean; collected: number } {
  const step = dt * Math.min(22, 9.5 + sim.distance * 0.022)
  sim.distance += step
  sim.phase += dt * Math.min(19, 12 + sim.distance * 0.012)
  sim.x = damp(sim.x, sim.lane * LANE_WIDTH, 15, dt)
  sim.jump = Math.max(0, sim.jump - dt)
  sim.slide = Math.max(0, sim.slide - dt)
  const height = getJumpHeight(sim.jump)

  let collected = 0
  for (const c of sim.coins) {
    c.z += step
    if (c.z > 4) {
      c.z -= 108
      c.visible = true
    }
    if (
      c.visible &&
      Math.abs(c.z) < 0.65 &&
      Math.abs(sim.x - c.x) < 0.78 &&
      height < 1.06
    ) {
      sim.count++
      collected++
      c.visible = false
    }
  }

  let crashed = false
  for (const b of sim.blocks) {
    b.z += step
    if (b.z > 6) {
      b.z -= 171
      b.x = LANE_WIDTH * (Math.floor(rng() * 3) - 1)
    }
    const rule = OBSTACLE_RULES[b.kind]
    if (Math.abs(b.z) < rule.hitZ && Math.abs(sim.x - b.x) < 1.23) {
      const clearedByJump =
        rule.jumpClearHeight !== undefined && height >= rule.jumpClearHeight
      const clearedBySlide = Boolean(rule.slideClears && sim.slide > 0)
      if (!clearedByJump && !clearedBySlide) {
        crashed = true
      }
    }
  }

  return { height, crashed, collected }
}
