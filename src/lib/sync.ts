/**
 * GitHub とのやりとり。
 *
 * - 読むだけ：各アプリの同期のファイル（eisakubun-data の sync.json・listening.json、speaking-data の sync.json）から、かせいだ記録を読む
 * - 読み書き：このお財布の記録（wallet-data の sync.json）。使ったお金・ごほうびのリスト・PROGOS の結果
 *   合わせ方は英作文ドリルと同じ 3 方向マージ（両方で増えたものは両方残し、どちらかで消したものは消す）
 * - 最初の 1 回だけ、英作文ドリルにあったお財布の記録（sakubun.wallet・sakubun.rewards・sakubun.progos）を引っ越す
 *
 * トークンはこの端末の localStorage（wallet.sync）にだけ置く。同期のファイルには入れない。
 * 同じ住所（moko-middo.github.io）のほかのアプリと混ざらないように、ここで使う名前はすべて wallet. で始める。
 */
import { OWNER, SOURCES, WALLET_REPO } from './sources'
import { applyOuchiTore, SPORT } from './sport'
import { applyMeals, MEAL, readMealDays } from './meal'
import type { Earning } from './types'

const CONFIG_KEY = 'wallet.sync'
const BASE_KEY = 'wallet.sync.base'
export const ENTRIES = 'wallet.entries'
export const REWARDS = 'wallet.rewards'
export const PROGOS = 'wallet.progos'
const MIGRATED = 'wallet.migrated'
const LISTS = [ENTRIES, REWARDS]
const VALUES = [PROGOS, MIGRATED]
/** 健康の財布の、かせいだ記録 */
const HEALTH = [SPORT, MEAL]
const KEYS = [...LISTS, ...VALUES, ...HEALTH]
/** 各アプリのかせいだ記録の写し（電波がないときも見られるように） */
export const earnedKey = (app: string) => `wallet.earned.${app}`

type Item = Record<string, unknown>
type Data = Record<string, unknown>

export interface SyncConfig {
  token: string
  lastSyncedAt?: string
  error?: string
  /** 読めなかったアプリ（app → 理由） */
  sourceErrors?: Record<string, string>
}

export function loadConfig(): SyncConfig | null {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function saveConfig(config: SyncConfig | null) {
  if (config) localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
  else {
    localStorage.removeItem(CONFIG_KEY)
    localStorage.removeItem(BASE_KEY)
  }
}

// ── 合わせ方 ──────────────────────────────────

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const arr = (v: unknown) => (Array.isArray(v) ? (v as Item[]) : [])

function mergeList(local: unknown, remote: unknown, base: unknown) {
  const id = (x: Item) => String(x.id)
  const l = arr(local)
  const r = arr(remote)
  const baseIds = new Set(arr(base).map(id))
  const localIds = new Set(l.map(id))
  const remoteIds = new Set(r.map(id))
  const out = new Map<string, Item>()
  for (const x of [...r, ...l]) {
    const k = id(x)
    // 前回の同期のときにあって、どちらかで消えたものは消したとみなす
    if (baseIds.has(k) && (!localIds.has(k) || !remoteIds.has(k))) continue
    out.set(k, x)
  }
  const list = [...out.values()]
  if (list.every((x) => typeof x.at === 'string')) list.sort((a, b) => String(a.at).localeCompare(String(b.at)))
  return list
}

export function merge(local: Data, remote: Data, base: Data): Data {
  const out: Data = {}
  for (const key of LISTS) out[key] = mergeList(local[key], remote[key], base[key])
  for (const key of VALUES) {
    // その端末ではじめて同期するとき（基準がない）は、GitHub の値を使う
    const changedHere = base[key] !== undefined && !same(local[key], base[key])
    out[key] = changedHere || remote[key] === undefined ? local[key] : remote[key]
  }
  // 健康の分は GitHub の値を優先して合わせる（もとの記録がある端末が、このあと上書きする）
  for (const key of HEALTH) {
    const m = new Map<string, Item>()
    for (const x of [...arr(local[key]), ...arr(remote[key])]) m.set(String(x.id), x)
    if (m.size) out[key] = [...m.values()]
  }
  for (const key of KEYS) if (out[key] === undefined) delete out[key]
  return out
}

/** 英作文ドリルにあったお財布の記録を、まだなら引っ越す（同じ ID のものは二重に入れない） */
function migrateFromEisakubun(data: Data, eisakubun: Data | undefined): Data {
  const done = arr(data[MIGRATED]).map(String)
  if (!eisakubun || done.includes('eisakubun')) return data
  const union = (a: unknown, b: unknown) => {
    const m = new Map<string, Item>()
    for (const x of [...arr(a), ...arr(b)]) m.set(String(x.id), x)
    return [...m.values()].sort((x, y) => String(x.at ?? '').localeCompare(String(y.at ?? '')))
  }
  return {
    ...data,
    [ENTRIES]: union(data[ENTRIES], eisakubun['sakubun.wallet']),
    [REWARDS]: union(data[REWARDS], eisakubun['sakubun.rewards']),
    [PROGOS]: data[PROGOS] ?? eisakubun['sakubun.progos'],
    [MIGRATED]: [...done, 'eisakubun'],
  }
}

// ── GitHub とのやりとり ──────────────────────────

const fileUrl = (repo: string, path = 'sync.json') => `https://api.github.com/repos/${OWNER}/${repo}/contents/${path}`
const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
})

const toBase64 = (s: string) => {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(bin)
}
const fromBase64 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)))

class SyncError extends Error {}

function explain(status: number, repo: string) {
  if (status === 401) return 'トークンが正しくないか、期限が切れています'
  if (status === 403) return `トークンに ${repo} の権限がありません（Contents: Read and write にしてください）`
  if (status === 404) return `リポジトリ ${repo} が見つかりません（トークンで ${repo} を選んでいるか確認してください）`
  return `GitHub との通信に失敗しました（${status}）`
}

async function readFile(token: string, repo: string, path?: string): Promise<{ data: Data; sha?: string }> {
  const res = await fetch(fileUrl(repo, path), { headers: headers(token), cache: 'no-store' })
  if (res.status === 404) {
    // ファイルがまだない（はじめての同期）か、リポジトリが見えないかを区別する
    const r = await fetch(`https://api.github.com/repos/${OWNER}/${repo}`, { headers: headers(token) })
    if (!r.ok) throw new SyncError(explain(r.status, repo))
    return { data: {} }
  }
  if (!res.ok) throw new SyncError(explain(res.status, repo))
  const body = await res.json()
  return { data: JSON.parse(fromBase64(body.content)).data ?? {}, sha: body.sha }
}

async function writeFile(token: string, data: Data, sha?: string) {
  const content = toBase64(JSON.stringify({ app: 'wallet', version: 1, savedAt: new Date().toISOString(), data }, null, 1))
  const res = await fetch(fileUrl(WALLET_REPO), {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify({ message: `sync ${new Date().toISOString()}`, content, ...(sha ? { sha } : {}) }),
  })
  if (res.status === 409 || res.status === 422) return false // ほかの端末が先に書いた
  if (!res.ok) throw new SyncError(explain(res.status, WALLET_REPO))
  return true
}

const readLocal = (): Data => {
  const d: Data = {}
  for (const key of KEYS) {
    const v = localStorage.getItem(key)
    if (v !== null) d[key] = JSON.parse(v)
  }
  return d
}

/** 同期で手元の記録が書きかわったときのイベント（画面を読み直す） */
export const STORAGE_SYNCED = 'wallet-storage-synced'
/** 同期の状態が変わったときのイベント */
export const SYNC_CHANGED = 'wallet-sync-changed'

/** おうちトレと食べたものの記録を、手元の健康の財布に反映する（電波がなくても動く） */
export async function refreshHealth() {
  const meals = await readMealDays()
  const apply = (key: string, fn: (list: Earning[]) => Earning[]) => {
    const prev = localStorage.getItem(key) ?? '[]'
    const next = JSON.stringify(fn(JSON.parse(prev)))
    if (prev === next) return false
    localStorage.setItem(key, next)
    return true
  }
  const a = apply(SPORT, applyOuchiTore)
  const b = apply(MEAL, (list) => applyMeals(list, meals))
  if (a || b) window.dispatchEvent(new Event(STORAGE_SYNCED))
}

let running: Promise<void> | null = null

/**
 * 各アプリのかせいだ記録を読み、お財布の記録を GitHub と合わせる。
 * 同時に呼ばれたら 1 回にまとめる。結果は設定（lastSyncedAt / error / sourceErrors）に残す
 */
export function syncNow(): Promise<void> {
  running ??= (async () => {
    await refreshHealth()
    const config = loadConfig()
    if (!config) return
    const sourceErrors: Record<string, string> = {}
    try {
      // 1. 各アプリのかせいだ記録を読む（読めないアプリがあっても、ほかは続ける）
      let eisakubunData: Data | undefined
      let changed = false
      for (const s of SOURCES) {
        try {
          const { data } = await readFile(config.token, s.repo, s.path)
          if (s.app === 'eisakubun') eisakubunData = data
          const earned = Array.isArray(data[s.key]) ? data[s.key] : []
          const prev = localStorage.getItem(earnedKey(s.app))
          const next = JSON.stringify(earned)
          if (prev !== next) {
            localStorage.setItem(earnedKey(s.app), next)
            changed = true
          }
        } catch (e) {
          sourceErrors[s.app] = e instanceof SyncError ? e.message : '通信できませんでした'
        }
      }

      // 2. お財布の記録を合わせる
      for (let attempt = 0; attempt < 3; attempt++) {
        const remote = await readFile(config.token, WALLET_REPO)
        const local = readLocal()
        const base: Data = JSON.parse(localStorage.getItem(BASE_KEY) ?? '{}')
        const merged = migrateFromEisakubun(merge(local, remote.data, base), eisakubunData)
        const sport = applyOuchiTore((merged[SPORT] ?? []) as Earning[])
        if (sport.length) merged[SPORT] = sport
        const meal = applyMeals((merged[MEAL] ?? []) as Earning[], await readMealDays())
        if (meal.length || merged[MEAL]) merged[MEAL] = meal
        if (!same(merged, local)) {
          for (const [k, v] of Object.entries(merged)) localStorage.setItem(k, JSON.stringify(v))
          changed = true
        }
        if (!same(merged, remote.data) && !(await writeFile(config.token, merged, remote.sha))) continue
        localStorage.setItem(BASE_KEY, JSON.stringify(merged))
        saveConfig({ token: config.token, lastSyncedAt: new Date().toISOString(), sourceErrors })
        if (changed) window.dispatchEvent(new Event(STORAGE_SYNCED))
        return
      }
      throw new SyncError('ほかの端末と同時に保存したため、同期できませんでした。もう一度お試しください')
    } catch (e) {
      const message = e instanceof SyncError ? e.message : '通信できませんでした（電波のよいところで自動でやり直します）'
      saveConfig({ ...config, error: message, sourceErrors })
    } finally {
      window.dispatchEvent(new Event(SYNC_CHANGED))
    }
  })().finally(() => {
    running = null
  })
  return running
}

let timer: number | undefined
/** 少し待ってから同期する */
export function scheduleSync(ms = 3_000) {
  if (!loadConfig()) return
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void syncNow(), ms)
}
