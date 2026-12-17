import { useEffect, useRef, useState } from 'react'
import { GameEngine, type HudSnapshot } from '../render/GameEngine'
import type { GameAction, GamePhase } from '../sim/engine'
import { sound } from '../audio/sound'
import { api } from './api'
import {
  isFirebaseConfigured,
  resetOtpRecaptcha,
  sendPhoneOtp,
  verifyPhoneOtp,
} from './firebase'

const VALID_ACTIONS = new Set<string>(['Left', 'Right', 'Up', 'Down', 'Escape'])

export function App() {
  const [player, setPlayer] = useState<{name:string}|null>(null)
  const [name,setName] = useState('')
  const [phone,setPhone] = useState('')
  const [code,setCode] = useState('')
  const [sent,setSent] = useState(false)
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const [board,setBoard] = useState<{entries:{rank:number;name:string;score:number}[];me:{rank:number;score:number}|null}|null>(null)
  const [showBoard,setShowBoard] = useState(false)
  const runId = useRef<string|null>(null)
  const pending = useRef<unknown>(null)
  useEffect(() => { api('/me').then(d=>setPlayer(d.player)).catch(()=>setMessage('Start the API server to sign in.')) },[])
  const submit = async () => {
    if (!pending.current) return
    try {
      const data=await api('/runs/finish',pending.current)
      setBoard(data)
      pending.current=null
      setMessage(`Verified score ${data.score} · Your rank #${data.me.rank}`)
    } catch(e) { setMessage((e as Error).message + ' — use Retry submission.'); }
  }
  const startPractice = () => {
    runId.current = null
    pending.current = null
    setMessage('')
    engineRef.current?.startNewRun()
  }
  const start = async () => {
    setBusy(true); setMessage('')
    try {
      if(pending.current) throw new Error('Retry your previous score submission first')
      const run=await api('/runs/start',{})
      runId.current=run.id
      engineRef.current?.startNewRun(run.seed)
    } catch(e) { setMessage((e as Error).message) }
    finally { setBusy(false) }
  }
  const authenticate = async () => {
    setBusy(true); setMessage('')
    try {
      if (isFirebaseConfigured()) {
        if (sent) {
          const idToken = await verifyPhoneOtp(code)
          const data = await api('/auth/firebase', { name: name.trim(), idToken })
          setPlayer(data.player)
          setMessage('Signed in. Ready to run!')
        } else {
          const trimmed = name.trim()
          if (trimmed.length < 2 || trimmed.length > 40) {
            throw new Error('Enter your name (2-40 characters)')
          }
          await sendPhoneOtp(phone)
          setSent(true)
          setMessage('OTP sent via SMS')
        }
      } else if(sent) {
        const data=await api('/auth/verify',{phone,code}); setPlayer(data.player); setMessage('Signed in. Ready to run!')
      } else {
        const data=await api('/auth/request',{name,phone}); setSent(true); setMessage(data.developmentCode ? `Development OTP: ${data.developmentCode}` : 'Code sent')
      }
    } catch(e) { setMessage((e as Error).message) }
    finally { setBusy(false) }
  }
  const mainRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)
  const pointerStartRef = useRef<[number, number] | null>(null)

  const [phase, setPhase] = useState<GamePhase>('home')
  const [muted, setMuted] = useState(() => sound.isMuted())
  const [hud, setHud] = useState({ distance: 0, coins: 0, boost: 0 })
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
        setHud({ distance: snapshot.distance, coins: snapshot.coins, boost: 0 })
        if(nextPhase==='over' && runId.current) {
          pending.current={id:runId.current,...engineRef.current?.replay()}
          setMessage('Verifying your score…')
          void submit()
        }
      },
      onHudUpdate: (distance, coins, boost) => {
        setHud({ distance, coins, boost })
      },
    })
    engineRef.current = engine

    const onKeyDown = (e: KeyboardEvent) => {
      if (engine.getPhase() !== 'run') sound.unlockAndPlayBgm()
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
      if (document.hidden) sound.pauseBgm()
      else if (engine.getPhase() !== 'run') sound.unlockAndPlayBgm()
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
    if (engineRef.current?.getPhase() !== 'run') sound.unlockAndPlayBgm()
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
          onClick={() => setMuted(sound.toggleMute(false))}
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </nav>

      {phase === 'run' && hud.boost > 0 && (
        <div className="boost-pill" role="status">
          📱 1.45× SPEED BOOST · {hud.boost}s
        </div>
      )}

      <section id="home" hidden={phase !== 'home'}>
        {!player && <div className="login">
          {!sent ? <><input aria-label="Name" placeholder="Your name" maxLength={40} value={name} onChange={e=>setName(e.target.value)}/><input aria-label="Mobile number" placeholder="Mobile number" inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></> : <input aria-label="OTP" placeholder="6 digit OTP" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/>}
          <button disabled={busy} onClick={authenticate}>{sent?'VERIFY OTP':'SEND OTP'}</button>
          {sent && <button disabled={busy} onClick={()=>{resetOtpRecaptcha();setSent(false);setCode('')}}>CHANGE / RESEND</button>}
          <div id="recaptcha-container" />
        </div>}
        {player ? <><small>Hello, {player.name}</small><button disabled={busy} onClick={start}>PLAY NOW</button></> : <button onClick={startPractice}>PRACTICE RUN</button>}
        <small role="status">{message}</small>
        <button onClick={()=>{setShowBoard(true);api('/leaderboard').then(setBoard).catch(e=>setMessage(e.message))}}>LEADERBOARD</button>
        <small>Swipe or use arrow keys to dodge, jump and slide</small>
        <small>JAYANAGAR • DEVELOPMENT COMPETITION</small>
      </section>

      <section id="result" hidden={phase !== 'pause' && phase !== 'over'}>
        <h1>{paused ? 'Paused' : `${result.score} points`}</h1>
        <strong>
          {result.distance} m &nbsp;•&nbsp; {result.coins} coins
          {paused ? '' : `  •  Best ${result.best}`}
        </strong>
        <button
          onClick={() =>
            paused ? engineRef.current?.resume() : runId.current ? void start() : startPractice()
          }
        >
          {paused ? 'RESUME' : 'PLAY AGAIN'}
        </button>
        <small role="status">{message}</small>
        {!paused && pending.current != null && <button onClick={submit}>Retry submission</button>}
        {!paused && board?.me && <strong>Your position #{board.me.rank} · Best {board.me.score}</strong>}
        {!paused && <button onClick={()=>{setShowBoard(true);api('/leaderboard').then(setBoard).catch(e=>setMessage(e.message))}}>LEADERBOARD</button>}
      </section>
      {showBoard && <section className="leaderboard"><h1>Leaderboard</h1><small>Prize to be announced · Closes December 23, 2026, noon IST</small><ol>{board?.entries.map(entry=><li key={entry.rank}>#{entry.rank} {entry.name} — {entry.score}</li>)}</ol>{!board?.entries.length && <p>No verified scores yet.</p>}<button onClick={()=>setShowBoard(false)}>BACK</button></section>}
      {phase !== 'run' && <button className="menu-sound" aria-label={muted ? 'Unmute' : 'Mute'} onClick={()=>setMuted(sound.toggleMute(true))}>{muted?'🔇':'🔊'}</button>}
    </main>
  )
}
