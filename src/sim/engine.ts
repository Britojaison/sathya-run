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

// 5 waves x 3 lanes = 15 pooled blocks. Each wave activates 1..3 lanes depending on distance.
export const BLOCK_LAYOUT: ObstacleKind[] = [
  'bus', 'jump', 'slide',
  'rickshaw', 'jump', 'slide',
  'bus', 'jump', 'slide',
  'rickshaw', 'jump', 'slide',
  'bus', 'jump', 'slide',
]

export const LANE_WIDTH = 2.4
export const JUMP_DURATION = 0.84
export const JUMP_PEAK = 1.72
export const SLIDE_DURATION = 0.78

const INITIAL_COIN_LANES = [0, -1, 1, 0, -1, 1]
const INITIAL_WAVE_ACTIVE: [number, number][] = [
  [0, 0],     // Wave 0: bus in center
  [0, 1],     // Wave 1: jump in center
  [-1, 2],    // Wave 2: slide on left
  [1, 0],     // Wave 3: rickshaw on right
  [-1, 1],    // Wave 4: jump on left
]

export interface CoinState {
  x: number
  z: number
  visible: boolean
}

export interface BlockState {
  kind: ObstacleKind
  x: number
  z: number
  visible: boolean
}

export interface SimState {
  distance: number
  x: number
  lane: number
  jump: number
  slide: number
  boost: number
  count: number
  phase: number
  coins: CoinState[]
  blocks: BlockState[]
  phone: CoinState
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
    boost: 0,
    count: 0,
    phase: 0,
    coins: Array.from({ length: 36 }, (_, i) => ({
      x: INITIAL_COIN_LANES[Math.floor(i / 6)] * LANE_WIDTH,
      z: -5 - i * 3,
      visible: true,
    })),
    blocks: BLOCK_LAYOUT.map((kind, i) => {
      const wave = Math.floor(i / 3)
      const slot = i % 3
      const [lane, activeSlot] = INITIAL_WAVE_ACTIVE[wave]
      return {
        kind,
        x: lane * LANE_WIDTH,
        z: -36 - 22 * wave,
        visible: slot === activeSlot,
      }
    }),
    phone: {
      x: LANE_WIDTH,
      z: -280,
      visible: true,
    },
  }
  return sim
}

export function resetSim(sim: SimState): void {
  sim.distance = 0
  sim.x = 0
  sim.lane = 0
  sim.jump = 0
  sim.slide = 0
  sim.boost = 0
  sim.count = 0
  sim.phase = 0
  sim.blocks.forEach((b, i) => {
    const wave = Math.floor(i / 3)
    const slot = i % 3
    const [lane, activeSlot] = INITIAL_WAVE_ACTIVE[wave]
    b.x = lane * LANE_WIDTH
    b.z = -36 - 22 * wave
    b.visible = slot === activeSlot
  })
  sim.coins.forEach((c, i) => {
    c.visible = true
    c.x = INITIAL_COIN_LANES[Math.floor(i / 6)] * LANE_WIDTH
    c.z = -5 - i * 3
  })
  sim.phone.x = LANE_WIDTH
  sim.phone.z = -280
  sim.phone.visible = true
}

export function applySimAction(sim: SimState, action: GameAction): void {
  if (action === 'Left' || action === 'Right') {
    sim.lane = clamp(sim.lane + (action === 'Left' ? -1 : 1), -1, 1)
  } else if (action === 'Up' && !sim.jump) {
    sim.slide = 0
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

function placePhone(sim: SimState, baseZ: number, rng: () => number): void {
  let targetZ = baseZ
  let clearLanes: number[] = []
  for (let attempt = 0; attempt < 3; attempt++) {
    clearLanes = [-1, 0, 1].filter(lane => {
      const lx = lane * LANE_WIDTH
      return !sim.blocks.some(
        b => b.visible && Math.abs(b.x - lx) < 0.5 && Math.abs(b.z - targetZ) < 9
      )
    })
    if (clearLanes.length > 0) break
    targetZ -= 8
  }
  if (clearLanes.length === 0) clearLanes = [-1, 0, 1]
  sim.phone.x = clearLanes[Math.floor(rng() * clearLanes.length)] * LANE_WIDTH
  sim.phone.z = targetZ
  sim.phone.visible = true
}

function spawnWave(
  sim: SimState,
  wave: number,
  nextZ: number,
  rng: () => number
): void {
  // Shuffle the 3 lanes deterministically
  const lanes = [-1, 0, 1]
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = lanes[i]
    lanes[i] = lanes[j]
    lanes[j] = tmp
  }

  // Difficulty scales with distance: more multi-lane blocks & forced jump/slide waves
  const roll = rng()
  let activeCount = 1
  if (sim.distance > 300) {
    activeCount = roll < 0.35 ? 3 : roll < 0.9 ? 2 : 1
  } else if (sim.distance > 90) {
    activeCount = roll < 0.15 ? 3 : roll < 0.7 ? 2 : 1
  } else if (sim.distance > 30) {
    activeCount = roll < 0.45 ? 2 : 1
  }

  // Guarantee at least one passable lane: slot 0 can be bus/rickshaw, slots 1 & 2 are jump/slide.
  const base = wave * 3
  const pickMask = [false, false, false]
  if (activeCount === 1) {
    pickMask[Math.floor(rng() * 3)] = true
  } else if (activeCount === 2) {
    // 2 obstacles: leave 1 lane completely open
    const skip = Math.floor(rng() * 3)
    for (let s = 0; s < 3; s++) pickMask[s] = s !== skip
  } else {
    // 3 obstacles: 1 vehicle + jump + slide (always solvable by jumping or sliding!)
    pickMask[0] = pickMask[1] = pickMask[2] = true
  }

  for (let s = 0; s < 3; s++) {
    const b = sim.blocks[base + s]
    b.x = lanes[s] * LANE_WIDTH
    b.z = nextZ
    const overlapsPhone =
      sim.phone.visible &&
      Math.abs(b.x - sim.phone.x) < 0.5 &&
      Math.abs(nextZ - sim.phone.z) < 9
    b.visible = pickMask[s] && !overlapsPhone
  }
}

export function stepSim(
  sim: SimState,
  dt: number,
  rng: () => number = Math.random
): { height: number; crashed: boolean; collected: number; gotBoost: boolean } {
  const baseSpeed = Math.min(26, 10 + sim.distance * 0.028)
  const boostMult = sim.boost > 0 ? 1.45 : 1
  const step = dt * baseSpeed * boostMult
  sim.distance += step
  sim.phase += dt * Math.min(21, 12.5 + sim.distance * 0.014) * (sim.boost > 0 ? 1.25 : 1)
  sim.x = damp(sim.x, sim.lane * LANE_WIDTH, 15, dt)
  sim.jump = Math.max(0, sim.jump - dt)
  sim.slide = Math.max(0, sim.slide - dt)
  sim.boost = Math.max(0, sim.boost - dt)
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

  let gotBoost = false
  sim.phone.z += step
  if (sim.phone.z > 6) {
    placePhone(sim, sim.phone.z - (420 + Math.floor(rng() * 200)), rng)
  }
  if (
    sim.phone.visible &&
    Math.abs(sim.phone.z) < 0.85 &&
    Math.abs(sim.x - sim.phone.x) < 0.9 &&
    height < 1.3
  ) {
    sim.boost = 10
    sim.phone.visible = false
    gotBoost = true
  }

  let crashed = false
  const waveGap = Math.max(15.5, 22 - sim.distance * 0.012)
  for (let w = 0; w < 5; w++) {
    const base = w * 3
    for (let s = 0; s < 3; s++) {
      sim.blocks[base + s].z += step
    }
    if (sim.blocks[base].z > 7) {
      let minZ = Infinity
      for (let k = 0; k < 5; k++) {
        if (k !== w) minZ = Math.min(minZ, sim.blocks[k * 3].z)
      }
      spawnWave(sim, w, Math.min(-36, minZ - waveGap), rng)
    }
    for (let s = 0; s < 3; s++) {
      const b = sim.blocks[base + s]
      if (!b.visible) continue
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
  }

  return { height, crashed, collected, gotBoost }
}
