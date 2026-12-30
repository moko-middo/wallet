/**
 * 食べたもの（meal-log）の「提出」した日を、健康の財布に入れる。
 * 同じ住所（moko-middo.github.io）なので、この端末の IndexedDB を読むだけ（書きかえない）。
 */
import type { Earning } from './types'

export const MEAL = 'wallet.meal'
export const SUBMIT_YEN = 50
export const FULL_WEEK_SUBMIT_BONUS = 500

export type MealDays = Record<string, { done?: number }>

/** この端末の記録を読む。食べたものを使っていない端末では null */
export function readMealDays(): Promise<MealDays | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('meal-log')
      // まだ無いときは作らない（空で作ると、食べたもの側が保存できなくなる）
      req.onupgradeneeded = () => req.transaction?.abort()
      req.onerror = (e) => {
        e.preventDefault()
        resolve(null)
      }
      req.onsuccess = () => {
        const db = req.result
        db.onversionchange = () => db.close()
        try {
          const get = db.transaction('kv', 'readonly').objectStore('kv').get('state')
          get.onsuccess = () => resolve(get.result?.days ?? null)
          get.onerror = () => resolve(null)
        } catch {
          resolve(null)
        }
        db.close() // 始めた読みこみが終わってから閉じる
      }
    } catch {
      resolve(null)
    }
  })
}

/**
 * 写し（list）に、この端末の提出の記録を反映する。
 * 提出を取り消した日は消す。端末に記録がない日は、そのまま残す。
 */
export function applyMeals(list: Earning[], days: MealDays | null): Earning[] {
  if (!days) return list
  const out = new Map(list.map((e) => [e.id, e]))
  for (const [date, v] of Object.entries(days)) {
    if (v.done)
      out.set(`meal:${date}`, {
        id: `meal:${date}`,
        at: new Date(`${date}T12:00:00`).toISOString(), // 翌日に提出しても、記録した日の分
        label: '食事の記録を提出',
        amount: SUBMIT_YEN,
        detail: [],
      })
    else out.delete(`meal:${date}`)
  }
  return [...out.values()].sort((a, b) => a.id.localeCompare(b.id))
}
