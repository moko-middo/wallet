/**
 * お金をかせぐアプリの一覧。新しいアプリを足すときは、ここに 1 行足す。
 * 各アプリは、自分の同期のファイル（<repo>/<path>（ふつうは sync.json）の data.<key>）に「かせいだ記録」を書いている。
 */
export interface Source {
  app: string
  name: string
  icon: string
  repo: string
  /** 同期のファイル（なければ sync.json） */
  path?: string
  key: string
  url: string
}

export const SOURCES: Source[] = [
  {
    app: 'eisakubun',
    name: '英作文ドリル',
    icon: '✏️',
    repo: 'eisakubun-data',
    key: 'sakubun.earnings',
    url: 'https://moko-middo.github.io/eisakubun/',
  },
  {
    app: 'speaking',
    name: 'スピーキング練習',
    icon: '🎤',
    repo: 'speaking-data',
    key: 'speaking.earnings',
    url: 'https://moko-middo.github.io/speaking/',
  },
  {
    app: 'listening',
    name: '聞き取りドリル',
    icon: '👂',
    repo: 'eisakubun-data',
    path: 'listening.json',
    key: 'listening.earnings',
    url: 'https://moko-middo.github.io/listening/',
  },
  {
    app: 'conversation',
    name: '英会話ドリル',
    icon: '💬',
    repo: 'speaking-data',
    path: 'conversation.json',
    key: 'conversation.earnings',
    url: 'https://moko-middo.github.io/conversation/',
  },
]

export const OWNER = 'moko-middo'
export const WALLET_REPO = 'wallet-data'
