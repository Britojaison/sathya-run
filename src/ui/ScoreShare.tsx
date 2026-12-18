import { useEffect, useState } from 'react'

const handle = (import.meta.env.VITE_INSTAGRAM_HANDLE || 'sathya.karnataka').replace(/^@/, '').trim()
const account = handle ? `@${handle}` : 'Sathya Karnataka'

export function SocialEligibility() {
  return <>To be eligible for prizes, post your game rank card as an Instagram Story, tag {account} using an Instagram mention, and follow the {account} page. Sathya will check these requirements before awarding prizes. Sharing or downloading a card alone does not confirm eligibility.</>
}

export function ScoreShare({ rank }: { rank: number }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [status, setStatus] = useState('')
  const [sharing, setSharing] = useState(false)
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    let cancelled = false
    let url = ''
    setFile(null)
    setPreview('')
    const canvas = document.createElement('canvas')
    canvas.width = 1080; canvas.height = 1920
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1920)
    gradient.addColorStop(0, '#d91925'); gradient.addColorStop(.48, '#43152d'); gradient.addColorStop(1, '#06172b')
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, 1920)
    ctx.strokeStyle = '#ffffff15'; ctx.lineWidth = 2
    for (let x = -1000; x < 1600; x += 130) {
      ctx.beginPath(); ctx.moveTo(x, 1920); ctx.lineTo(540 + x * .12, 950); ctx.stroke()
    }
    ctx.textAlign = 'center'
    const text = (value: string, y: number, size: number, color = '#ffffff') => {
      ctx.fillStyle = color; ctx.font = `900 ${size}px system-ui`; ctx.fillText(value, 540, y, 940)
    }
    const loadImage = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    })
    void Promise.all([loadImage('/assets/store.jpg'), loadImage('/assets/logo.png')]).then(([store, logo]) => {
    if (cancelled) return
    if (store) {
      ctx.save(); ctx.beginPath(); ctx.roundRect(48, 110, 984, 650, 40); ctx.clip()
      const scale = Math.max(984/store.width,650/store.height)
      ctx.drawImage(store,540-store.width*scale/2,110+(650-store.height*scale)/2,store.width*scale,store.height*scale)
      const shade=ctx.createLinearGradient(0,110,0,760)
      shade.addColorStop(0,'#03142855'); shade.addColorStop(1,'#071426')
      ctx.fillStyle=shade; ctx.fillRect(48,110,984,650); ctx.restore()
    }
    if (logo) ctx.drawImage(logo,390,160,300,300*logo.height/logo.width)
    else text('SATHYA',300,100)
    text('JAYANAGAR RUN',440,42,'#ffe55c')
    text('RUN & WIN',565,108)
    text('EXCITING PRIZES',655,76,'#ffe55c')
    ctx.fillStyle='#08172f'; ctx.beginPath(); ctx.roundRect(80,750,920,550,44); ctx.fill()
    ctx.strokeStyle='#ffd943'; ctx.lineWidth=3; ctx.stroke()
    text('MY LEADERBOARD RANK',840,34,'#ffffffaa')
    text(`#${rank.toLocaleString('en-IN')}`,1050,190,'#ffe55c')
    text('SATHYA RUN',1140,34)
    text('Rank at the time of this run',1230,28,'#ffffffaa')
    text('THINK YOU CAN BEAT ME?',1390,43)
    ctx.fillStyle='#ffe55c'; ctx.beginPath(); ctx.roundRect(180,1440,720,125,62); ctx.fill()
    text('PLAY AT SATHYA.RUN',1520,48,'#071426')
    canvas.toBlob(blob => {
      if (cancelled || !blob) return
      const next = new File([blob], `sathya-rank-${rank}.png`, { type: 'image/png' })
      url = URL.createObjectURL(next)
      setFile(next); setPreview(url)
    }, 'image/png')
    })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [rank])

  const share = async () => {
    if (!file) return
    if (!navigator.canShare?.({ files: [file] })) {
      setFallback(true)
      setStatus('This browser cannot share images directly. Open sathya.run in your phone’s browser, or save the card below.')
      return
    }
    setSharing(true)
    try {
      await navigator.share({ files: [file], title: 'My Sathya Run rank' })
      setStatus(`Remember to add a mention for ${account} and follow the page. Posting is completed in Instagram.`)
    } catch (error) {
      if ((error as Error).name !== 'AbortError') { setFallback(true); setStatus('Sharing was unavailable. You can save the image below as a fallback.') }
    } finally { setSharing(false) }
  }
  return <div className="score-share" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()}>
    <h2>Share your rank</h2>
    {preview && <img src={preview} alt={`Sathya Run story card showing leaderboard rank ${rank}`} />}
    <div className="share-actions">
      <button disabled={!file || sharing} onClick={share}>SHARE STORY</button>
      {fallback && preview && <a href={preview} download={`sathya-rank-${rank}.png`}>SAVE STORY IMAGE</a>}
      <button onClick={async()=>{
        try { await navigator.clipboard.writeText(`I'm ranked #${rank} in Sathya Run! Can you beat me? Run & win prizes: https://sathya.run ${handle ? `@${handle}` : ''}`); setStatus('Caption copied. Add a mention in Instagram when posting.') }
        catch { setStatus('Could not copy. Share the image using the buttons above.') }
      }}>COPY CAPTION</button>
      {handle && <a href={`https://www.instagram.com/${encodeURIComponent(handle)}/`} target="_blank" rel="noopener noreferrer">OPEN INSTAGRAM PAGE</a>}
    </div>
    <small>Tap Share story, then choose Instagram / Stories if available. Add an @sathya.karnataka mention and follow the page. Your device controls which sharing apps appear.</small>
    <small role="status" aria-live="polite">{status}</small>
  </div>
}
