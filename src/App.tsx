import { useEffect, useMemo, useState } from 'react'
import { SyncSettings, useSyncConfig } from './components/SyncSettings'
import { RewardGet } from './components/RewardGet'
import { SOURCES } from './lib/sources'
import { earnedKey, ENTRIES, PROGOS, REWARDS, syncNow } from './lib/sync'
import {
  LEVELS, PROGOS_PRICE, progosBonus, yen, type Earning, type Entry, type Level, type Progos, type Reward,
} from './lib/types'
import { weekBonuses } from './lib/week'
import { useStored } from './lib/useStored'

const md = (iso: string) => {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
const localDay = (iso: string) => new Date(iso).toLocaleDateString('sv-SE')

/** 先頭の絵文字（「✏️ 」など）を外す */
const noEmoji = (label: string) => label.replace(/^\S+\s/, '')

/** 「スピーチを完成 ×2・カードが育った ×1」のように、記録の種類ごとの数（絵文字は外す） */
function countLabels(xs: Earning[]) {
  const counts = new Map<string, number>()
  for (const x of xs) {
    const label = noEmoji(x.label)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts.entries()].map(([l, n]) => (n > 1 ? `${l} ×${n}` : l)).join('・')
}

/** 履歴に最初に出す件数（「もっと見る」で全部） */
const HISTORY = 10

type Tab = 'home' | 'rewards' | 'history' | 'settings'
const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'お財布' },
  { id: 'rewards', label: 'ごほうび' },
  { id: 'history', label: '履歴' },
  { id: 'settings', label: '設定' },
]

export default function App() {
  const sync = useSyncConfig()
  const [tab, setTab] = useState<Tab>('home')
  const [entries, setEntries] = useStored<Entry[]>(ENTRIES, [])
  const [rewards, setRewards] = useStored<Reward[]>(REWARDS, [])
  const [progos, setProgos] = useStored<Progos>(PROGOS, { last: 'B1', best: 'B1', pending: false })
  // 各アプリのかせいだ記録（同期で読みこんだ写し）
  const earned = SOURCES.map((s) => ({ source: s, list: useStored<Earning[]>(earnedKey(s.app), [], false)[0] }))

  // 開いたとき・電波が戻ったとき・アプリを離れたときに同期する
  useEffect(() => {
    void syncNow()
    const onHide = () => document.visibilityState === 'hidden' && void syncNow()
    const onShow = () => document.visibilityState === 'visible' && void syncNow()
    const onOnline = () => void syncNow()
    document.addEventListener('visibilitychange', onHide)
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  const weekly = weekBonuses(earned.map((e) => e.list))
  const weeklyTotal = weekly.reduce((s, e) => s + e.amount, 0)
  const earnedTotal = earned.reduce((s, e) => s + e.list.reduce((t, x) => t + x.amount, 0), 0) + weeklyTotal
  const bonus = entries.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0)
  const spent = entries.filter((e) => e.amount < 0).reduce((s, e) => s - e.amount, 0)
  const balance = earnedTotal + bonus - spent

  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [result, setResult] = useState<Level>(progos.last)
  const [showAll, setShowAll] = useState(false)
  const [got, setGot] = useState<{ id: string; name: string; price: number } | null>(null)
  const shelf = entries.filter((e) => e.reward).sort((a, b) => b.at.localeCompare(a.at))

  const history = useMemo(
    () =>
      [
        // 同じアプリの同じ日のかせぎは 1 行にまとめる
        ...earned.flatMap(({ source, list }) => {
          const days = new Map<string, Earning[]>()
          for (const x of list) days.set(localDay(x.at), [...(days.get(localDay(x.at)) ?? []), x])
          return [...days.entries()].map(([day, xs]) => {
            const one = xs.length === 1
            return {
              key: `${source.app}:${day}`,
              at: xs.map((x) => x.at).sort().at(-1)!,
              label: `${source.icon} ${source.name}`,
              sub: one ? noEmoji(xs[0].label) : countLabels(xs),
              detail: one ? xs[0].detail : [],
              amount: xs.reduce((t, x) => t + x.amount, 0),
            }
          })
        }),
        ...weekly.map((e) => ({ key: e.id, at: e.at, label: e.label, sub: '', detail: [], amount: e.amount })),
        ...entries.map((e) => ({
          key: e.id, at: e.at, label: e.reward ? `🎁 ${e.label}` : e.label, sub: '', detail: [], amount: e.amount,
        })),
      ].sort((a, b) => b.at.localeCompare(a.at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, ...earned.map((e) => e.list)],
  )
  // がんばった日数（どれかのアプリでかせいだ日）
  const effortDays = new Set(earned.flatMap((e) => e.list.map((x) => localDay(x.at)))).size

  const addEntry = (label: string, amount: number, reward?: Entry['reward']) => {
    const id = crypto.randomUUID()
    setEntries((prev) => [...prev, { id, at: new Date().toISOString(), label, amount, ...(reward ? { reward } : {}) }])
    return id
  }

  const left = PROGOS_PRICE - balance

  if (!sync) {
    return (
      <div className="app">
        <Header />
        <section className="rewards">
          <p>英語の練習アプリでかせいだお金を、ここにまとめます。まず GitHub とつないでください。</p>
          <SyncSettings />
        </section>
      </div>
    )
  }

  return (
    <div className="app">
      <Header />
      {sync.error && (
        <button className="sync-warning" onClick={() => setTab('settings')}>
          ⚠️ {sync.error}（設定タブで確認）
        </button>
      )}
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      <section className="rewards">
        {tab === 'home' && (
          <>
            <div className="balance-card">
              <span className="muted small">いまの残高</span>
              <strong>💰 {yen(balance)}</strong>
              <span className="muted small">
                これまでにかせいだ {yen(earnedTotal + bonus)}・使った {yen(spent)}
              </span>
            </div>

            <ul className="source-list">
              {earned.map(({ source, list }) => (
                <li key={source.app}>
                  <a href={source.url}>
                    {source.icon} {source.name}
                  </a>
                  <strong>{yen(list.reduce((t, x) => t + x.amount, 0))}</strong>
                </li>
              ))}
              {weeklyTotal > 0 && (
                <li>
                  <span>🗣 週に3日話したボーナス</span>
                  <strong>{yen(weeklyTotal)}</strong>
                </li>
              )}
              {bonus > 0 && (
                <li>
                  <span>🎯 PROGOS のボーナス</span>
                  <strong>{yen(bonus)}</strong>
                </li>
              )}
            </ul>

          </>
        )}
        {tab === 'rewards' && (
          <>
            <div className="progos-card">
              <div className="progos-head">
                <strong>🎯 PROGOS を受ける</strong>
                <span>{yen(PROGOS_PRICE)}</span>
              </div>
              {progos.pending ? (
                <div className="progos-result">
                  <p>結果のレベルを入れて、ボーナスをもらいましょう（前回 {progos.last}）</p>
                  <div className="row">
                    <select value={result} onChange={(e) => setResult(e.target.value as Level)} aria-label="PROGOS の結果">
                      {LEVELS.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <button
                      className="primary-btn"
                      onClick={() => {
                        const b = progosBonus(result, progos.last, progos.best)
                        addEntry(b.label, b.amount)
                        const best = LEVELS.indexOf(result) > LEVELS.indexOf(progos.best) ? result : progos.best
                        setProgos(() => ({ last: result, best, pending: false }))
                      }}
                    >
                      ボーナスをもらう（+{yen(progosBonus(result, progos.last, progos.best).amount)}）
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="bar">
                    <div className="bar-fill" style={{ width: `${Math.min(100, (Math.max(balance, 0) / PROGOS_PRICE) * 100)}%` }} />
                  </div>
                  <p className="small">{left > 0 ? `あと ${yen(left)}` : '受けられます！'}</p>
                  <button
                    className="primary-btn"
                    disabled={left > 0}
                    onClick={() => {
                      if (!confirm(`PROGOS を受けたことにして ${yen(PROGOS_PRICE)} 使いますか？`)) return
                      addEntry('PROGOS を受けた', -PROGOS_PRICE)
                      setProgos((p) => ({ ...p, pending: true }))
                    }}
                  >
                    PROGOS を受けた（−{yen(PROGOS_PRICE)}）
                  </button>
                </>
              )}
              <details className="progos-rules">
                <summary className="small">結果によるボーナス（前回 {progos.last}）</summary>
                <ul className="small">
                  <li>初めて B2 以上：+20,000円</li>
                  <li>前回よりレベルアップ：+15,000円</li>
                  <li>前回と同じレベル：+12,000円</li>
                  <li>それ以外（受けただけで）：+11,000円</li>
                </ul>
              </details>
            </div>

            <h3 className="section-title">自分へのごほうび</h3>
            {rewards.length === 0 && <p className="muted small">貯まったら使いたいごほうびを登録しておきましょう。</p>}
            <ul className="reward-list">
              {rewards.map((r) => {
                const ready = balance >= r.price
                return (
                  <li key={r.id} className={ready ? 'ready' : ''}>
                    <div className="reward-head">
                      <strong>{r.name}</strong>
                      <span>{yen(r.price)}</span>
                    </div>
                    <div className="bar">
                      <div className="bar-fill" style={{ width: `${Math.min(100, (Math.max(balance, 0) / r.price) * 100)}%` }} />
                    </div>
                    <div className="reward-foot">
                      {ready ? (
                        <button
                          className="primary-btn get-btn"
                          onClick={() => {
                            if (!confirm(`「${r.name}」を受け取って、${yen(r.price)} 使いますか？`)) return
                            const id = addEntry(r.name, -r.price, {})
                            // 受け取ったごほうびは「ほしいもの」から「手に入れたごほうび」へ
                            setRewards((prev) => prev.filter((x) => x.id !== r.id))
                            setGot({ id, name: r.name, price: r.price })
                          }}
                        >
                          🎁 ごほうびを受け取る
                        </button>
                      ) : (
                        <span className="muted small">
                          あと {yen(r.price - balance)}（{Math.floor((Math.max(balance, 0) / r.price) * 100)}%）
                        </span>
                      )}
                      <button
                        className="link-btn small delete-link"
                        onClick={() =>
                          confirm(`「${r.name}」をリストから消しますか？`) && setRewards((prev) => prev.filter((x) => x.id !== r.id))
                        }
                      >
                        削除
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <form
              className="reward-form"
              onSubmit={(e) => {
                e.preventDefault()
                const p = Number(price.replace(/[^\d]/g, ''))
                if (!name.trim() || !p) return
                setRewards((prev) => [...prev, { id: crypto.randomUUID(), name: name.trim(), price: p }])
                setName('')
                setPrice('')
              }}
            >
              <input placeholder="例：カフェでケーキ" value={name} onChange={(e) => setName(e.target.value)} aria-label="ごほうびの名前" />
              <input placeholder="1000" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="金額" />
              <span>円</span>
              <button className="sub-btn" type="submit" disabled={!name.trim() || !Number(price.replace(/[^\d]/g, ''))}>
                追加
              </button>
            </form>

            {shelf.length > 0 && (
              <>
                <h3 className="section-title">🏆 手に入れたごほうび</h3>
                <ul className="shelf">
                  {shelf.map((e) => (
                    <li key={e.id}>
                      <div className="reward-head">
                        <strong>🎁 {e.label}</strong>
                        <span className="muted small">{md(e.at)}</span>
                      </div>
                      <div className="shelf-meta">
                        <span className="stars">
                          {e.reward?.stars ? '★'.repeat(e.reward.stars) + '☆'.repeat(5 - e.reward.stars) : ''}
                        </span>
                        <span className="muted small">{yen(-e.amount)}</span>
                      </div>
                      {e.reward?.comment && <p className="shelf-comment">「{e.reward.comment}」</p>}
                    </li>
                  ))}
                </ul>
              </>
            )}

          </>
        )}
        {tab === 'history' && (
          <>
            <h3 className="section-title">お金の出入り</h3>
            <ul className="history">
              {(showAll ? history : history.slice(0, HISTORY)).map((h) => (
                <li key={h.key}>
                  <div className="history-row">
                    <span className="muted small">{md(h.at)}</span>
                    <span>{h.label}</span>
                    <strong className={h.amount < 0 ? 'minus' : 'plus'}>
                      {h.amount > 0 ? '+' : '−'}
                      {yen(Math.abs(h.amount))}
                    </strong>
                  </div>
                  {(h.sub || h.detail.length > 0) && (
                    <p className="muted small">
                      {[h.sub, ...h.detail.map((l) => `${l.label} +${l.amount}`)].filter(Boolean).join('・')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {!showAll && history.length > HISTORY && (
              <button className="link-btn small more" onClick={() => setShowAll(true)}>
                もっと見る（全 {history.length} 件）
              </button>
            )}

          </>
        )}
        {tab === 'settings' && <SyncSettings />}
      </section>
      {got && (
        <RewardGet
          name={got.name}
          price={got.price}
          days={effortDays}
          onClose={(stars, comment) => {
            setEntries((prev) => prev.map((e) => (e.id === got.id ? { ...e, reward: { stars, comment } } : e)))
            setGot(null)
          }}
        />
      )}
    </div>
  )
}

function Header() {
  return (
    <header className="header">
      <div className="header-row">
        <h1>
          お<span>財布</span>
        </h1>
      </div>
    </header>
  )
}
