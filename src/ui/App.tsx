import { useEffect, useRef, useState } from 'react'
import { GameEngine, type HudSnapshot } from '../render/GameEngine'
import type { GameAction, GamePhase } from '../sim/engine'
import { sound } from '../audio/sound'

const VALID_ACTIONS = new Set<string>(['Left', 'Right', 'Up', 'Down', 'Escape'])

export function App() {
  const mainRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)
  const pointerStartRef = useRef<[number, number] | null>(null)

  const [phase, setPhase] = useState<GamePhase>('home')
  const [muted, setMuted] = useState(() => sound.isMuted())
  const [hud, setHud] = useState({ distance: 0, coins: 0 })
  const [result, setResult] = useState<HudSnapshot>({
    distance: 0,
    coins: 0,
    score: 0,
    best: 0,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const container = mainRef.current
    if (!canvas || !container) return

    const engine = new GameEngine(canvas, container, {
      onPhaseChange: (nextPhase, snapshot) => {
        setPhase(nextPhase)
        setResult(snapshot)
        setHud({ distance: snapshot.distance, coins: snapshot.coins })
      },
      onHudUpdate: (distance, coins) => {
        setHud({ distance, coins })
      },
    })
    engineRef.current = engine

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      const key = e.key.replace('Arrow', '')
      if (VALID_ACTIONS.has(key)) {
        engine.action(key as GameAction)
      }
    }
    const onVisibilityChange = () => {
      if (document.hidden && engine.getPhase() === 'run') {
        engine.stop(true)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = [e.clientX, e.clientY]
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const start = pointerStartRef.current
    if (!start) return
    pointerStartRef.current = null
    const dx = e.clientX - start[0]
    const dy = e.clientY - start[1]
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 23) {
      const action: GameAction =
        Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'Right' : 'Left') : dy > 0 ? 'Down' : 'Up'
      engineRef.current?.action(action)
    }
  }

  const paused = phase === 'pause'

  return (
    <main ref={mainRef} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      <canvas ref={canvasRef} />

      <nav hidden={phase !== 'run'}>
        <button aria-label="Pause" onClick={() => engineRef.current?.stop(true)}>
          Ⅱ
        </button>
        <span>{hud.distance} m</span>
        <b>🪙 {hud.coins}</b>
        <button
          aria-label={muted ? 'Unmute' : 'Mute'}
          onClick={() => setMuted(sound.toggleMute(phase === 'run'))}
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </nav>

      <section id="home" hidden={phase !== 'home'}>
        <button onClick={() => engineRef.current?.startNewRun()}>PLAY NOW</button>
        <small>Swipe or use arrow keys to dodge, jump and slide</small>
        <small>JAYANAGAR • PRACTICE RUN</small>
      </section>

      <section id="result" hidden={phase !== 'pause' && phase !== 'over'}>
        <h1>{paused ? 'Paused' : `${result.score} points`}</h1>
        <strong>
          {result.distance} m &nbsp;•&nbsp; {result.coins} coins
          {paused ? '' : `  •  Best ${result.best}`}
        </strong>
        <button
          onClick={() =>
            paused ? engineRef.current?.resume() : engineRef.current?.startNewRun()
          }
        >
          {paused ? 'RESUME' : 'PLAY AGAIN'}
        </button>
        <small>Practice scores stay on this device</small>
      </section>
    </main>
  )
}
