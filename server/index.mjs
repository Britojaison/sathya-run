import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomInt, randomBytes, createHash, createVerify, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createSim, applySimAction, stepSim, computeScore } from '../src/sim/engine.ts'
import { seededRandom } from '../src/sim/random.ts'

const production = process.env.NODE_ENV === 'production'
const firebaseProjectId = process.env.FIREBASE_PROJECT_ID || ''

let cachedCerts = {}
let certsExpiresAt = 0
async function getFirebaseCerts() {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length) return cachedCerts
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  )
  if (!res.ok) throw new Error('Unable to fetch Firebase public keys')
  const maxAge = Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] || 3600)
  cachedCerts = await res.json()
  certsExpiresAt = Date.now() + maxAge * 1000
  return cachedCerts
}

async function verifyFirebaseIdToken(idToken) {
  if (!firebaseProjectId) fail('Firebase auth is not configured', 503)
  const parts = String(idToken || '').split('.')
  if (parts.length !== 3) fail('Invalid Firebase token', 401)
  const [headerB64, payloadB64, sigB64] = parts
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'))
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
  if (header.alg !== 'RS256' || !header.kid) fail('Invalid token header', 401)
  const certs = await getFirebaseCerts()
  const pem = certs[header.kid]
  if (!pem) fail('Unknown signing key', 401)
  const verifier = createVerify('RSA-SHA256')
  verifier.update(`${headerB64}.${payloadB64}`)
  if (!verifier.verify(pem, Buffer.from(sigB64, 'base64url'))) fail('Invalid token signature', 401)
  const nowSec = Math.floor(Date.now() / 1000)
  if (payload.aud !== firebaseProjectId) fail('Invalid token audience', 401)
  if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) fail('Invalid token issuer', 401)
  if (!payload.sub || payload.exp <= nowSec || payload.iat > nowSec + 300) fail('Token expired', 401)
  return payload
}
const databasePath = process.env.DATABASE_PATH || 'server/data/game.sqlite'
mkdirSync(dirname(databasePath), { recursive: true })
const db = new DatabaseSync(databasePath)
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, phone TEXT UNIQUE, name TEXT);
CREATE TABLE IF NOT EXISTS challenges (phone TEXT PRIMARY KEY, name TEXT, hash TEXT, expires INTEGER, attempts INTEGER, sent INTEGER);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, player TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, player TEXT, seed INTEGER, started INTEGER, score INTEGER, coins INTEGER DEFAULT 0, finished INTEGER);
CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER, expires INTEGER);`)
try { db.exec('ALTER TABLE runs ADD COLUMN coins INTEGER DEFAULT 0') } catch {}
const hash = value => createHash('sha256').update(value).digest('hex')
const token = () => randomBytes(24).toString('hex')
const cutoff = Date.parse(process.env.CAMPAIGN_END || '2026-12-23T12:00:00+05:30')
if (!Number.isFinite(cutoff)) throw new Error('Invalid CAMPAIGN_END')
const formatName = raw =>
  String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, ch => ch.toUpperCase())
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }) }
function standings(player) {
  const rows = db.prepare(`SELECT p.id, p.name, r.score, COALESCE(r.coins,0) coins, r.finished achieved
    FROM players p JOIN runs r ON r.id=(
      SELECT r2.id FROM runs r2 WHERE r2.player=p.id AND r2.score IS NOT NULL
      ORDER BY r2.score DESC, COALESCE(r2.coins,0) DESC, r2.finished ASC LIMIT 1
    )
    ORDER BY r.score DESC, coins DESC, achieved ASC, p.id ASC`).all()
  const meIndex = rows.findIndex(r => r.id === player)
  return { entries: rows.slice(0,100).map((r,i) => ({ name:r.name, score:r.score, coins:r.coins, rank:i+1 })),
    me: meIndex >= 0 ? { rank: meIndex + 1, name: rows[meIndex].name, score: rows[meIndex].score, coins: rows[meIndex].coins } : null,
    closesAt: new Date(cutoff).toISOString(), closed: Date.now()>=cutoff }
}
createServer(async (req,res) => {
  const send = (status, data) => { res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(data)) }
  try {
    const requestPath = new URL(req.url,'http://localhost').pathname
    if (req.method === 'GET' && requestPath === '/api/health') {
      db.prepare('SELECT 1').get()
      const mode = production ? (Date.now() >= cutoff ? 'closed' : 'open') : 'development'
      return send(200, { status: 'ok', competition: mode })
    }
    if (!['GET','POST'].includes(req.method)) fail('Method not allowed',405)
    if (req.method==='POST' && req.headers['content-type']?.split(';')[0]!=='application/json') fail('JSON required',415)
    let raw=''
    for await (const chunk of req) { raw+=chunk; if(Buffer.byteLength(raw)>150000) fail('Request too large',413) }
    let body={}; try { body=raw?JSON.parse(raw):{} } catch { fail('Invalid JSON') }
    const path = new URL(req.url,'http://localhost').pathname
    const cookie=req.headers.cookie?.match(/(?:^|; )sathya_session=([a-f0-9]+)/)?.[1]
    const session=cookie && db.prepare('SELECT player FROM sessions WHERE token=? AND expires>?').get(hash(cookie),Date.now())
    const player=session?.player
    if(path==='/api/me' && req.method==='GET') {
      const row = player ? db.prepare('SELECT id,name,phone FROM players WHERE id=?').get(player) : null
      return send(200,{ player: row ? { id: row.id, name: row.name, last4: row.phone.slice(-4) } : null })
    }
    if(path==='/api/leaderboard' && req.method==='GET') return send(200,standings(player))
    if(path==='/api/auth/register' && req.method==='POST') {
      const phone=String(body.phone||'').replace(/\D/g,'').replace(/^(?:91|0)(?=\d{10}$)/,'')
      const name=formatName(body.name)
      if(!/^[6-9]\d{9}$/.test(phone)||/^(\d)\1{9}$/.test(phone)||name.length<2||name.length>40) fail('Enter your name and a valid 10-digit Indian mobile number')
      const now=Date.now(), key=req.socket.remoteAddress||'unknown'
      const limit=db.prepare('SELECT * FROM limits WHERE key=?').get(key)
      if(limit?.expires>now && limit.count>=20) fail('Too many requests. Try again later',429)
      db.prepare('INSERT OR REPLACE INTO limits VALUES (?,?,?)').run(key,limit?.expires>now?limit.count+1:1,limit?.expires>now?limit.expires:now+3600000)
      let p=db.prepare('SELECT * FROM players WHERE phone=?').get(phone)
      if(!p) { p={id:token(),name,phone}; db.prepare('INSERT INTO players VALUES (?,?,?)').run(p.id,phone,p.name) }
      else if(p.name!==name) { db.prepare('UPDATE players SET name=? WHERE id=?').run(name,p.id); p.name=name }
      const secret=token()
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(secret),p.id,now+7*86400000)
      res.setHeader('Set-Cookie',`sathya_session=${secret}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${production?'; Secure':''}`)
      return send(200,{player:{id:p.id,name:p.name,last4:phone.slice(-4)}})
    }
    if(path==='/api/auth/firebase' && req.method==='POST') {
      const name=String(body.name||'').trim()
      if(name.length<2||name.length>40) fail('Enter your name (2-40 characters)')
      const payload=await verifyFirebaseIdToken(body.idToken)
      const phone=String(payload.phone_number||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'')
      if(!/^[6-9]\d{9}$/.test(phone)) fail('A valid Indian mobile number is required')
      let p=db.prepare('SELECT * FROM players WHERE phone=?').get(phone)
      if(!p) { p={id:token(),name}; db.prepare('INSERT INTO players VALUES (?,?,?)').run(p.id,phone,p.name) }
      const secret=token()
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(secret),p.id,Date.now()+7*86400000)
      res.setHeader('Set-Cookie',`sathya_session=${secret}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${production?'; Secure':''}`)
      return send(200,{player:{id:p.id,name:p.name}})
    }
    if(!production && path==='/api/auth/request' && req.method==='POST') {
      const phone=String(body.phone||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'')
      const name=String(body.name||'').trim()
      if(!/^[6-9]\d{9}$/.test(phone)||name.length<2||name.length>40) fail('Enter your name and a valid Indian mobile number')
      const now=Date.now(), key=req.socket.remoteAddress
      const limit=db.prepare('SELECT * FROM limits WHERE key=?').get(key)
      if(limit?.expires>now && limit.count>=20) fail('Too many requests. Try again later',429)
      db.prepare('INSERT OR REPLACE INTO limits VALUES (?,?,?)').run(key,limit?.expires>now?limit.count+1:1,limit?.expires>now?limit.expires:now+3600000)
      const old=db.prepare('SELECT sent FROM challenges WHERE phone=?').get(phone)
      if(old && now-old.sent<60000) fail('Wait 60 seconds before requesting another code',429)
      const code=String(randomInt(100000,1000000))
      db.prepare('INSERT OR REPLACE INTO challenges VALUES (?,?,?,?,?,?)').run(phone,name,hash(code),now+300000,0,now)
      return send(200,{developmentCode:code,message:'Local development code. SMS is not connected.'})
    }
    if(!production && path==='/api/auth/verify' && req.method==='POST') {
      const phone=String(body.phone||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'')
      const c=db.prepare('SELECT * FROM challenges WHERE phone=?').get(phone)
      if(!c||c.expires<Date.now()||c.attempts>=5) fail('Code expired or too many attempts. Request a new code')
      db.prepare('UPDATE challenges SET attempts=attempts+1 WHERE phone=?').run(phone)
      if(!timingSafeEqual(Buffer.from(c.hash),Buffer.from(hash(String(body.code))))) fail('Incorrect code')
      let p=db.prepare('SELECT * FROM players WHERE phone=?').get(phone)
      if(!p) { p={id:token(),name:c.name}; db.prepare('INSERT INTO players VALUES (?,?,?)').run(p.id,phone,p.name) }
      db.prepare('DELETE FROM challenges WHERE phone=?').run(phone)
      const secret=token()
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(secret),p.id,Date.now()+7*86400000)
      res.setHeader('Set-Cookie',`sathya_session=${secret}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`)
      return send(200,{player:{id:p.id,name:p.name}})
    }
    if(!player) fail('Please sign in',401)
    if(path==='/api/runs/start' && req.method==='POST') {
      if(Date.now()>=cutoff) fail('Competition has ended',403)
      const last=db.prepare('SELECT started FROM runs WHERE player=? ORDER BY started DESC LIMIT 1').get(player)
      if(last && Date.now()-last.started<1000) fail('Please wait before starting again',429)
      const id=token(),seed=randomInt(0,2147483647)
      db.prepare('INSERT INTO runs (id,player,seed,started) VALUES (?,?,?,?)').run(id,player,seed,Date.now())
      return send(200,{id,seed})
    }
    if(path==='/api/runs/finish' && req.method==='POST') {
      const run=db.prepare('SELECT * FROM runs WHERE id=? AND player=?').get(body.id,player)
      if(!run) fail('Run not found',404)
      if(run.score!==null) return send(200,{score:run.score,...standings(player)})
      if(Date.now()>=cutoff) fail('Competition has ended',403)
      const {ticks,inputs}=body
      if(!Number.isInteger(ticks)||ticks<1||ticks>108000||!Array.isArray(inputs)||inputs.length>10000) fail('Invalid replay')
      if(ticks/60>(Date.now()-run.started)/1000+1) fail('Run timing is invalid')
      let previous=-1
      for(const input of inputs) {
        if(!Number.isInteger(input.tick)||input.tick<previous||input.tick<0||input.tick>=ticks||!['Left','Right','Up','Down'].includes(input.action)) fail('Invalid input')
        previous=input.tick
      }
      const sim=createSim(),rng=seededRandom(run.seed); let cursor=0,crashed=false
      for(let tick=0;tick<ticks;tick++) {
        while(inputs[cursor]?.tick===tick) applySimAction(sim,inputs[cursor++].action)
        crashed=stepSim(sim,1/60,rng).crashed
        if(crashed && tick!==ticks-1) fail('Replay continued after collision')
      }
      if(!crashed) fail('Run has not ended')
      const score=computeScore(sim.distance,sim.count)
      db.prepare('UPDATE runs SET score=?,coins=?,finished=? WHERE id=? AND score IS NULL').run(score,sim.count,Date.now(),run.id)
      return send(200,{score,...standings(player)})
    }
    fail('Not found',404)
  } catch(error) { if(!error.status) console.error(error); send(error.status||500,{error:error.status?error.message:'Server error'}) }
}).listen(Number(process.env.PORT||3001),production?'0.0.0.0':'127.0.0.1',()=>console.log(`Competition API started (${production?'maintenance':'development'})`))
