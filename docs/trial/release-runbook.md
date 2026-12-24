# 試用版を本番に出す手順

**状態(2026-12-25): どの手順も未実行。** 1 つ進むごとに確認し、失敗したらそこで止める。

## 0. 出す前に決めること
- 倫理手続きと、教授の了承。**終わるまで URL を配らない。**
- 同意書の第 6 項。今の文は「おすすめで持病・服薬が Google に送信される」だが、この版では送らない。Google に送るのは料理と成分表示の写真だけ。文を直してから署名をもらう。
- Gemini を無料枠のまま使うか、有料枠にするか、止めるか。

## 1. PR と migration の順番
1. PR #21 をマージ → 本番に出たことを確認 → `026` を適用
2. Vercel の Production に `NEXT_PUBLIC_STUDY_BUILD=1` を設定(ないと本番ビルドが止まる)→ PR #22 をマージ
3. PR #24 をマージ → `029` を適用
4. PR #32 をマージ
5. DB のバックアップを取り、`031` → `032` → `033` → `034` → `035` を番号順に適用。**この版のデプロイより先に行う**(`031` がないと指示を確認できず、おすすめが出ない)
6. `feat/mvp-complete` を push して PR を作り、確認してマージ

`supabase/drafts/030_drop_unused_tables.sql` は適用しない。

## 2. 適用後の確認(読み取りのみ)
```sql
select tablename, rowsecurity from pg_tables where schemaname = 'public'
  and tablename in ('user_instructions','workout_menus','workout_goals','rec_events','participant_codes');
-- 5 行とも rowsecurity = true
select has_table_privilege('authenticated','public.ai_usage','DELETE') as del,
       has_table_privilege('authenticated','public.ai_usage','UPDATE') as upd,
       has_table_privilege('authenticated','public.participant_codes','SELECT') as codes;
-- 3 つとも false
```

## 3. 自分のアカウントで確認(iPhone)
この版を出すと、`consented_at` が空のアカウントは「同意書の確認を待っています」で止まる。**自分のアカウントも同じ。**
1. Google でログイン → 待ち画面が出る
2. `consent-roster.sql` の R2 で印を付ける → 「もう一度確認する」→ アプリが開く
3. ホーム画面に追加して開き直す(上下の余白、下のメニュー)
4. 設定で「納豆・医師の指示」を登録 → ホームのおすすめに納豆がなく、代わりが出る
5. 運動メニューを作る → まとめて記録 → 取り消す → 週の回数が変わる
6. 食事を手入力で 1 件、写真で 1 件記録
7. 機内モードで食事を 1 件記録 → 戻す → サーバーに 1 行ある
8. 研究者アカウントで `/research` を開き、出力に `user_id`・名前・メールがない
9. **試験用の別アカウント**で「すべての記録を削除」と「アカウントとすべてのデータを削除」→ ログインし直して空になっている

## 4. 戻し方
- 画面の不具合: Vercel で 1 つ前のデプロイに戻す。`031`〜`035` は追加だけなので、前の版でもそのまま動く。

## 5. 集計
`docs/trial/trial-metrics.sql` を 1 本ずつ実行する。検算は `scripts/db-check.mjs`。
