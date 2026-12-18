import { useEffect, useRef, useState } from 'react'
import { GameEngine, type HudSnapshot } from '../render/GameEngine'
import type { GameAction, GamePhase } from '../sim/engine'
import { sound } from '../audio/sound'
import { api } from './api'
import { ScoreShare, SocialEligibility } from './ScoreShare'

const VALID_ACTIONS = new Set<string>(['Left', 'Right', 'Up', 'Down', 'Escape'])

export function App() {
  const [player, setPlayer] = useState<{name:string;last4?:string}|null>(null)
  const [name,setName] = useState('')
  const [phone,setPhone] = useState('')
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const [shareResult,setShareResult] = useState<{rank:number; score:number; date:string} | null>(null)
  const finishedAt = useRef(0)
  const [board,setBoard] = useState<{entries:{rank:number;name:string;score:number;coins?:number}[];me:{rank:number;name?:string;score:number;coins?:number}|null}|null>(null)
  const [showBoard,setShowBoard] = useState(false)
  const [showRules,setShowRules] = useState(false)
  const runId = useRef<string|null>(null)
  const pending = useRef<unknown>(null)
  useEffect(() => { api('/me').then(d=>setPlayer(d.player)).catch(()=>setMessage('Start the API server to sign in.')) },[])
  const submit = async () => {
    if (!pending.current) return
    try {
      const data=await api('/runs/finish',pending.current)
      setBoard(data)
      if (data.me?.rank) {
        const date = new Intl.DateTimeFormat('en-IN', {
          day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
        }).format(finishedAt.current)
        setShareResult({ rank: data.me.rank, score: data.score, date })
      }
      pending.current=null
      setMessage(`Verified score ${data.score} · Your rank #${data.me.rank}`)
    } catch(e) { setMessage((e as Error).message + ' — use Retry submission.'); }
  }
  const start = async () => {
    setBusy(true); setMessage('')
    try {
      if(pending.current) throw new Error('Retry your previous score submission first')
      const run=await api('/runs/start',{})
      setShareResult(null)
      runId.current=run.id
      engineRef.current?.startNewRun(run.seed)
    } catch(e) { setMessage((e as Error).message) }
    finally { setBusy(false) }
  }
  const register = async () => {
    const cleanName = name.trim()
    const cleanPhone = phone.replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '')
    if (cleanName.length < 2 || cleanName.length > 40) {
      setMessage('Enter your name (2-40 characters)')
      return
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone) || /^(\d)\1{9}$/.test(cleanPhone)) {
      setMessage('Enter a valid 10-digit Indian mobile number (starts with 6-9)')
      return
    }
    setBusy(true); setMessage('')
    try {
      const data = await api('/auth/register', { name: cleanName, phone: cleanPhone })
      setPlayer(data.player)
      setMessage('Ready to run!')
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
          finishedAt.current = Date.now()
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
          onClick={() => setMuted(sound.toggleMute(true))}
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
          <input aria-label="Name" placeholder="Your name" maxLength={40} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/>
          <input aria-label="Mobile number" placeholder="10-digit mobile number" inputMode="numeric" autoComplete="tel" maxLength={13} value={phone} onChange={e=>setPhone(e.target.value.replace(/[^\d+\s-]/g,''))}/>
          <button disabled={busy} onClick={register}>ENTER TO PLAY</button>
        </div>}
        {player && <><small>Hello, {player.name}{player.last4 ? ` (••${player.last4})` : ''}</small><button disabled={busy} onClick={start}>PLAY NOW</button></>}
        <small role="status">{message}</small>
        <div className="home-actions">
          <button onClick={()=>{setShowBoard(true);api('/leaderboard').then(setBoard).catch(e=>setMessage(e.message))}}>LEADERBOARD</button>
          <button onClick={()=>setShowRules(true)}>PRIZES & RULES</button>
        </div>
        <small>Swipe or use arrow keys to dodge, jump and slide</small>
        <small>JAYANAGAR • GRAND OPENING</small>
      </section>

      <section id="result" hidden={phase !== 'pause' && phase !== 'over'}>
        <h1>{paused ? 'Paused' : `${result.score} points`}</h1>
        <strong>
          {result.distance} m &nbsp;•&nbsp; {result.coins} coins
          {paused ? '' : `  •  Best ${result.best}`}
        </strong>
        <button
          onClick={() =>
            paused ? engineRef.current?.resume() : void start()
          }
        >
          {paused ? 'RESUME' : 'PLAY AGAIN'}
        </button>
        <small role="status">{message}</small>
        {!paused && pending.current != null && <button onClick={submit}>Retry submission</button>}
        {!paused && board?.me && <strong>Your position #{board.me.rank} · Best {board.me.score}</strong>}
        {phase === 'over' && (shareResult ? <ScoreShare {...shareResult} /> : <small>Your rank card will be ready after score verification.</small>)}
        <div className="home-actions">
          {!paused && <button onClick={()=>{setShowBoard(true);api('/leaderboard').then(setBoard).catch(e=>setMessage(e.message))}}>LEADERBOARD</button>}
          <button onClick={()=>setShowRules(true)}>PRIZES & RULES</button>
        </div>
      </section>
      {showBoard && (
        <section className="leaderboard">
          <h1>Leaderboard</h1>
          <small>1st Rank: iPhone · Top Ranks: Exciting Gifts · Prizes announced in January</small>
          <ol>
            {board?.entries.map(entry => {
              const isMe = board.me?.rank === entry.rank
              return (
                <li key={entry.rank} className={isMe ? 'me-row' : undefined}>
                  #{entry.rank} {entry.name}{isMe ? ' (You)' : ''} — {entry.score} pts{entry.coins !== undefined ? ` (${entry.coins} coins)` : ''}
                </li>
              )
            })}
          </ol>
          {!board?.entries.length && <p>No verified scores yet.</p>}
          {board?.me && (
            <div className="leaderboard-me">
              Your Rank: #{board.me.rank} {board.me.name ?? player?.name ?? ''} — {board.me.score} pts{board.me.coins !== undefined ? ` (${board.me.coins} coins)` : ''}
            </div>
          )}
          <button onClick={()=>setShowBoard(false)}>BACK</button>
        </section>
      )}
      {showRules && (
        <section className="rules-modal" role="dialog" aria-modal="true" aria-label="Prizes and Rules">
          <h1>Prizes & Rules</h1>
          <div className="rules-card">
            <h2>🏆 Grand Opening Prizes</h2>
            <ul>
              <li><strong>1st Rank:</strong> Brand new <strong>iPhone</strong></li>
              <li><strong>Next Top Ranks:</strong> Exciting gifts from <strong>Sathya</strong></li>
              <li><strong>Announcement:</strong> Winners &amp; prizes will be announced in <strong>January</strong>.</li>
            </ul>
            <h2>📜 Competition Rules</h2>
            <ul>
              <li><strong>Instagram Eligibility:</strong> <SocialEligibility /></li>
              <li><strong>Venue Presence:</strong> Winner must be physically present at <strong>Sathya Showroom, Jayanagar, Bangalore</strong>; otherwise the prize passes to the next eligible rank.</li>
              <li><strong>Tie-Breaker:</strong> In case of a tie in score, <strong>collected Sathya coins</strong> will decide the winner.</li>
              <li><strong>Fair Play:</strong> One registration per 10-digit Indian mobile number. Runs are verified server-side.</li>
              <li><strong>Final Decision:</strong> All decisions by <strong>Sathya Management</strong> are final and binding.</li>
            </ul>
          </div>
          <button onClick={()=>setShowRules(false)}>CLOSE</button>
        </section>
      )}
      {phase !== 'run' && <button className="menu-sound" aria-label={muted ? 'Unmute' : 'Mute'} onClick={()=>setMuted(sound.toggleMute(true))}>{muted?'🔇':'🔊'}</button>}
    </main>
  )
}
