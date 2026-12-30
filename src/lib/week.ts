import type { Earning } from './types'

/**
 * 週（月〜日）に3日、声に出して話したらボーナス。
 * 話した日は、英会話ドリルとスピーキング練習の「かせいだ記録」の spoke（YYYY-MM-DD）を合わせて数える。
 * 記録からいつも計算し直すので、保存はしない。
 */
export const WEEK_DAYS = 3
export const WEEK_BONUS = 1000

const pad = (n: number) => String(n).padStart(2, '0')
export function mondayOf(date: string) {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function weekBonuses(lists: Earning[][]): Earning[] {
  const weeks = new Map<string, Set<string>>()
  for (const day of lists.flat().flatMap((e) => e.spoke ?? [])) {
    const w = mondayOf(day)
    weeks.set(w, (weeks.get(w) ?? new Set()).add(day))
  }
  return [...weeks.entries()]
    .filter(([, days]) => days.size >= WEEK_DAYS)
    .map(([week, days]) => ({
      id: `week:${week}`,
      at: new Date(`${[...days].sort()[WEEK_DAYS - 1]}T23:59:59`).toISOString(), // 3日目に入ったことにする
      label: `🗣 週に${WEEK_DAYS}日話した`,
      amount: WEEK_BONUS,
      detail: [],
    }))
}
