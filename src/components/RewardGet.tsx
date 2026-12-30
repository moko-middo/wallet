import { useState } from 'react'
import { yen } from '../lib/types'

const COLORS = ['#2f6f5e', '#ffe27a', '#e0a066', '#6fbfa6', '#ef7a66', '#7a4fb0']

/** ごほうびを受け取ったときのお祝い。満足度とひとことを残せる */
export function RewardGet(props: {
  name: string
  price: number
  /** がんばった日数（どれかのアプリでかせいだ日） */
  days: number
  /** 何をがんばったか */
  what: string
  onClose: (stars: number, comment: string) => void
}) {
  const [stars, setStars] = useState(5)
  const [comment, setComment] = useState('')
  const [pieces] = useState(() =>
    Array.from({ length: 80 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      duration: 2 + Math.random() * 1.6,
      color: COLORS[i % COLORS.length],
    })),
  )
  return (
    <div className="reward-get" role="dialog" aria-label="ごほうびゲット">
      <div className="confetti">
        {pieces.map((p, i) => (
          <span
            key={i}
            style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s` }}
          />
        ))}
      </div>
      <div className="reward-card">
        <div className="gift">🎁</div>
        <p className="get-title">ごほうびゲット！</p>
        <p className="get-name">{props.name}</p>
        <p className="get-effort">
          {yen(props.price)} は、これまでの <strong>{props.days}日間</strong>、{props.what}をがんばった成果です。
          <br />
          思いきり楽しんでください！
        </p>
        <p className="small muted">満足度</p>
        <div className="star-input" role="radiogroup" aria-label="満足度">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)} aria-label={`${n}`}>
              ★
            </button>
          ))}
        </div>
        <input
          className="get-comment"
          placeholder="ひとこと（例：最高においしかった！）"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <button className="primary-btn" onClick={() => props.onClose(stars, comment.trim())}>
          満足！
        </button>
      </div>
    </div>
  )
}
