import { useEffect, useState } from 'react'
import { OWNER, SOURCES, WALLET_REPO } from '../lib/sources'
import { loadConfig, saveConfig, SYNC_CHANGED, syncNow, type SyncConfig } from '../lib/sync'

/** 同期の設定と状態を読み、変わったら読み直す */
export function useSyncConfig() {
  const [config, setConfig] = useState<SyncConfig | null>(loadConfig)
  useEffect(() => {
    const reload = () => setConfig(loadConfig())
    window.addEventListener(SYNC_CHANGED, reload)
    return () => window.removeEventListener(SYNC_CHANGED, reload)
  }, [])
  return config
}

const time = (iso: string) =>
  new Date(iso).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

const repos = [...new Set([WALLET_REPO, ...SOURCES.map((s) => s.repo)])]

export function SyncSettings() {
  const config = useSyncConfig()
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async () => {
    setBusy(true)
    await syncNow()
    setBusy(false)
  }

  if (!config) {
    return (
      <div className="sync">
        <h3 className="section-title">GitHub とつなぐ</h3>
        <p className="muted small">
          各アプリでかせいだお金を GitHub から読みこみ、お財布の記録を非公開リポジトリ（{OWNER}/{WALLET_REPO}）に保存します。
        </p>
        <ol className="sync-steps small">
          <li>
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
              トークン（Fine-grained token）を作る
            </a>
          </li>
          <li>Repository access は「Only select repositories」で、{repos.join('・')} の {repos.length} つを選ぶ</li>
          <li>Permissions の Contents を「Read and write」にする</li>
          <li>できたトークン（github_pat_ で始まる文字）を下に貼りつけて「つなぐ」</li>
        </ol>
        <form
          className="sync-form"
          onSubmit={async (e) => {
            e.preventDefault()
            const t = token.trim()
            if (!t) return
            if (!t.startsWith('github_pat_') && !confirm('github_pat_ で始まっていません。トークンではない文字かもしれません。このままつなぎますか？')) return
            saveConfig({ token: t })
            setToken('')
            await run()
          }}
        >
          <input
            type="password"
            placeholder="github_pat_..."
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoComplete="off"
            aria-label="GitHub のトークン"
          />
          <button className="primary-btn" type="submit" disabled={!token.trim() || busy}>
            つなぐ
          </button>
        </form>
        {token.trim() && (
          <p className="muted small">
            貼りつけた文字：{token.trim().slice(0, 15)}…（{token.trim().length}文字）
          </p>
        )}
        <p className="muted small">トークンはこのブラウザの中だけに保存され、同期のファイルには入りません。</p>
      </div>
    )
  }

  const sourceErrors = Object.entries(config.sourceErrors ?? {})
  return (
    <div className="sync">
      <h3 className="section-title">GitHub とつなぐ</h3>
      {config.error ? (
        <p className="sync-status ng">⚠️ {config.error}</p>
      ) : (
        <p className="sync-status ok">
          ☁️ つながっています{config.lastSyncedAt && `（最後の同期: ${time(config.lastSyncedAt)}）`}
        </p>
      )}
      {sourceErrors.map(([app, msg]) => (
        <p key={app} className="sync-status ng">
          ⚠️ {SOURCES.find((s) => s.app === app)?.name ?? app}：{msg}
        </p>
      ))}
      <p className="muted small">開いたとき・使ったとき・アプリを閉じたときに、自動で同期します。</p>
      <div className="actions backup-actions">
        <button
          className="sub-btn"
          onClick={() =>
            confirm('この端末で GitHub とのつながりを切りますか？（記録は消えません）') &&
            (saveConfig(null), window.dispatchEvent(new Event(SYNC_CHANGED)))
          }
        >
          つながりを切る
        </button>
        <button className="primary-btn" onClick={run} disabled={busy}>
          {busy ? '同期中…' : '今すぐ同期'}
        </button>
      </div>
    </div>
  )
}
