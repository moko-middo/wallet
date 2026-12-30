# お財布

英語の練習アプリでかせいだお金を、ひとつのお財布にまとめるアプリです。

公開先: https://moko-middo.github.io/wallet/

- 各アプリ（英作文ドリル・スピーキング練習）は、自分の同期のファイル（`<アプリ>-data/sync.json`）に「かせいだ記録」を書く
- このアプリは、それを GitHub から読んで合計し、残高・PROGOS・自分へのごほうび・お金の出入りを出す
- 使ったお金・ごほうびのリスト・PROGOS の結果は、非公開リポジトリ `moko-middo/wallet-data` の `sync.json` に保存する
- 最初の 1 回だけ、英作文ドリルにあったお財布の記録（買ったごほうび・リスト・PROGOS）を引っ越す

## 健康の財布
英語とは残高を分けて、健康のごほうびに使う。同じ端末の同じブラウザで開くと、おうちトレ（`src/lib/sport.ts`）と食べたもの（`src/lib/meal.ts`）の記録を読む。
ストレッチだけの日 50円、筋トレや腹筋をした日 100円、食事の提出 1日 50円。月〜日の7日ぜんぶで、運動は +500円、提出は +500円。

## アプリを足すとき

`src/lib/sources.ts` の `SOURCES` に 1 行足す。かせいだ記録の形はどのアプリも同じ：

```
{ id, at, label, amount, detail: [{ label, amount }] }
```

- `id` は記録から決まる値にする（同じものを 2 回数えないように）
- `amount` は `detail` の合計（円）
- 声に出して話すアプリは `spoke: ['YYYY-MM-DD']`（話した日）も書く。月〜日の間に 3 日あると、お財布が +1,000 円を付ける（`src/lib/week.ts`）

## トークン

fine-grained token を 1 つ作り、Repository access で `wallet-data` と各アプリの `*-data` を選び、Contents を Read and write にする。
トークンはこのブラウザの中だけに保存し、同期のファイルには入れない。
