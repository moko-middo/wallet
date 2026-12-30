/** 各アプリが書く「かせいだ記録」（どのアプリも同じ形） */
export interface Line {
  label: string
  amount: number
}
export interface Earning {
  id: string
  at: string
  label: string
  amount: number
  detail: Line[]
  /** 声に出して話した日（YYYY-MM-DD）。英会話とスピーキングだけ */
  spoke?: string[]
}

/** お財布で使ったお金・もらったボーナス（PROGOS の結果など） */
export interface Entry {
  id: string
  at: string
  label: string
  /** 使ったらマイナス、ボーナスはプラス */
  amount: number
  /** 自分へのごほうびを受け取ったときの満足度（★1〜5）とひとこと */
  reward?: { stars?: number; comment?: string }
  /** どの財布か（なければ英語） */
  purse?: 'sport'
}

export interface Reward {
  id: string
  name: string
  price: number
  purse?: 'sport'
}

export const LEVELS = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = (typeof LEVELS)[number]

export interface Progos {
  /** 前回の結果 */
  last: Level
  /** これまでで一番よかった結果 */
  best: Level
  /** 受けたが、まだ結果を入れていない */
  pending: boolean
}

export const PROGOS_PRICE = 10000

/** PROGOS の結果によるボーナス（英作文ドリルと同じ。どれも受験料より多い） */
export function progosBonus(result: Level, last: Level, best: Level): { amount: number; label: string } {
  const r = LEVELS.indexOf(result)
  if (r >= LEVELS.indexOf('B2') && LEVELS.indexOf(best) < LEVELS.indexOf('B2'))
    return { amount: 20000, label: `PROGOS ${result}（初の B2 以上！）` }
  if (r > LEVELS.indexOf(last)) return { amount: 15000, label: `PROGOS ${result}（${last} からレベルアップ）` }
  if (r === LEVELS.indexOf(last)) return { amount: 12000, label: `PROGOS ${result}（レベル維持）` }
  return { amount: 11000, label: `PROGOS ${result}（受験ボーナス）` }
}

export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`
