/**
 * 健康の財布の、運動の分。おうちトレは同じ住所（moko-middo.github.io）なので、この端末の記録（ouchi-tore:v1）を直接読む。
 * かせいだ分は wallet.sport に写して同期する（別の端末でも見られて、端末の記録が消えても減らないように）。
 */
import type { Earning } from './types'
import { mondayOf } from './week'

export const SPORT = 'wallet.sport'
export const STRETCH_YEN = 50
export const TRAINING_YEN = 100
export const FULL_WEEK_BONUS = 500

/** ごほうびの候補（1 タップで追加できる） */
export const SPORT_IDEAS: [string, number][] = [
  ['入浴剤', 1000], ['可愛い靴下', 1500], ['ピローミスト', 2000], ['アロマディフューザー', 4000],
  ['ウェア', 5000], ['パジャマ', 6000], ['ヘッドスパ', 6000], ['整体', 6000],
  ['ストレッチポール', 8000], ['シューズ', 12000], ['オーダー枕', 20000],
]

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** おうちトレの 1 日分。ストレッチ（id が s で始まる）だけなら 50 円、筋トレや腹筋もしていれば 100 円 */
function earning(date: string, done: string[]): Earning {
  const stretchOnly = done.every((id) => id.startsWith('s'))
  return {
    id: `sport:${date}`,
    at: new Date(`${date}T12:00:00`).toISOString(),
    label: stretchOnly ? 'ストレッチ' : 'トレーニング',
    amount: stretchOnly ? STRETCH_YEN : TRAINING_YEN,
    detail: [],
  }
}

/**
 * 写し（list）に、この端末のおうちトレの記録を反映する。
 * 今日のチェックを全部外したら今日の分は消す。それより前の分は、端末の記録が消えても残す。
 */
export function applyOuchiTore(list: Earning[]): Earning[] {
  let days: Record<string, { done?: string[] }>
  try {
    const raw = localStorage.getItem('ouchi-tore:v1')
    if (!raw) return list
    days = JSON.parse(raw).days ?? {}
  } catch {
    return list
  }
  const out = new Map(list.map((e) => [e.id, e]))
  out.delete(`sport:${dayKey(new Date())}`)
  for (const [date, v] of Object.entries(days)) {
    if (v.done?.length) out.set(`sport:${date}`, earning(date, v.done))
  }
  return [...out.values()].sort((a, b) => a.id.localeCompare(b.id))
}

/** 月〜日の 7 日ともやった週のボーナス（記録から毎回計算する） */
export function fullWeekBonuses(
  list: Earning[],
  { prefix = 'sport', label = '🏅 7日ぜんぶ運動した', amount = FULL_WEEK_BONUS } = {},
): Earning[] {
  const weeks = new Map<string, string[]>()
  for (const e of list) {
    const day = e.id.slice(e.id.indexOf(':') + 1)
    const w = mondayOf(day)
    weeks.set(w, [...(weeks.get(w) ?? []), day])
  }
  return [...weeks.entries()]
    .filter(([, days]) => days.length >= 7)
    .map(([week, days]) => ({
      id: `${prefix}week:${week}`,
      at: new Date(`${days.sort()[6]}T23:59:59`).toISOString(),
      label,
      amount,
      detail: [],
    }))
}
