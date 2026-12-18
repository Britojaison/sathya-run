import { useEffect, useState } from 'react'
import posterUrl from '../../concepts/rank-story.webp'

const handle = (import.meta.env.VITE_INSTAGRAM_HANDLE || 'sathya.karnataka').replace(/^@/, '').trim()
const account = handle ? `@${handle}` : 'Sathya Karnataka'

export function SocialEligibility() {
  return <><strong>Required for prize eligibility</strong> — You must post your rank card to your Instagram Story, tag <strong>{account}</strong> in that story and follow the account.</>
}

export function ScoreShare({ rank, score, date }: { rank: number; score: number; date: string }) {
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
    const poster = new Image()
    poster.onerror = () => {
      if (!cancelled) setStatus('The story image could not load. Please try again after your next run.')
    }
    poster.onload = () => {
      if (cancelled) return
      ctx.drawImage(poster, 0, 0, canvas.width, canvas.height)
      ctx.textAlign = 'center'
      ctx.save()
      ctx.translate(533, 1250)
      ctx.rotate(-0.046)
      ctx.fillStyle = '#ffffff'
      ctx.font = '800 43px system-ui'
      ctx.fillText('MY LEADERBOARD RANK', 0, -80)
      const label = '#' + rank.toLocaleString('en-IN')
      ctx.font = '900 170px system-ui'
      const size = Math.min(170, Math.floor(170 * 690 / ctx.measureText(label).width))
      ctx.font = '900 ' + size + 'px system-ui'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#ffdf53'
      ctx.fillText(label, 0, 18)
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 36px system-ui'
      ctx.fillText(`${score.toLocaleString('en-IN')} points   ·   ${date}`, 0, 134, 690)
      ctx.restore()
      ctx.fillStyle = '#fff'
      ctx.font = '800 45px system-ui'
      ctx.fillText('Run & win prizes', 540, 1630)
      ctx.fillStyle = '#ffe266'
      ctx.font = '900 68px system-ui'
      ctx.fillText('sathya.run', 540, 1712)

      canvas.toBlob(blob => {
        if (cancelled) return
        if (!blob) { setStatus('Could not prepare the story image.'); return }
        const next = new File([blob], `sathya-rank-${rank}.png`, { type: 'image/png' })
        url = URL.createObjectURL(next)
        setFile(next)
        setPreview(url)
      }, 'image/png')
    }
    poster.src = posterUrl
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [rank, score, date])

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
    <h2>Your rank story</h2>
    {preview && <img src={preview} alt={`Sathya Run rank #${rank}, ${score} points on ${date}`} />}
    <div className="share-actions">
      <button disabled={!file || sharing} onClick={share}>SHARE STORY</button>
      {fallback && preview && <a href={preview} download={`sathya-rank-${rank}.png`}>SAVE STORY IMAGE</a>}
      <button onClick={async()=>{
        try { await navigator.clipboard.writeText(`I'm ranked #${rank} in Sathya Run! Can you beat me? Run & win prizes: https://sathya.run ${handle ? `@${handle}` : ''}`); setStatus('Caption copied. Add a mention in Instagram when posting.') }
        catch { setStatus('Could not copy. Share the image using the buttons above.') }
      }}>COPY CAPTION</button>
      {handle && <a href={`https://www.instagram.com/${encodeURIComponent(handle)}/`} target="_blank" rel="noopener noreferrer">OPEN INSTAGRAM PAGE</a>}
    </div>
    <p className="prize-requirement"><SocialEligibility /></p>
    <small role="status" aria-live="polite">{status}</small>
  </div>
}
