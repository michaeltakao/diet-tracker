-- diet-tracker 試用の集計(採用率・継続・adherence・記録率) — 2026-12-24
--
-- 読み取り専用。1 本ずつ実行する。migration 026・032・033 の適用後に使う。
-- 6 か月調査の固定済みクエリ(cohort-queries.sql)は変えていない。これは試用のための別の集計。
--
-- 対象者 : consented_at と study_start_at が両方入っている人。
-- 期間   : day 0(study_start_at の JST の日付)から 28 日間。まだ終わっていない日は数えない
--          (as_of = 今日の JST の日付。前日までを使う)。
-- 期間を変えるときは、各クエリの先頭の p の days と as_of だけを変える。
-- 人数が少ないので検定はしない。対照群がないので、アプリの効果とは書かない。


-- T1. 採用率と実行率(参加者別 + 全体)
--     表示 = 項目の半分以上が画面に出た 1 件。採用率 = 採用 ÷ 表示、実行率 = 実行 ÷ 表示。
--     batch_adoption = 1 件以上採用した回 ÷ 表示した回(1 回に最大 5 件出るため、項目単位と分けて見る)。
with p as (select (now() at time zone 'Asia/Tokyo')::date as as_of, 28 as days),
who as (
  select id, (study_start_at at time zone 'Asia/Tokyo')::date as day0
  from public.profiles where consented_at is not null and study_start_at is not null
),
ev as (
  select e.* from public.rec_events e join who w on w.id = e.user_id cross join p
  where e.logged_date >= w.day0 and e.logged_date < least(w.day0 + p.days, p.as_of)
),
b as (select user_id, batch_id, bool_or(adopted_at is not null) as adopted from ev group by 1, 2)
select
  coalesce(ev.user_id::text, '全体')                                        as who,
  coalesce(ev.item_type, '計')                                              as item_type,
  count(*)                                                                  as shown,
  count(adopted_at)                                                         as adopted,
  count(executed_at)                                                        as executed,
  count(rejected_at)                                                        as rejected,
  round(count(adopted_at)::numeric / count(*), 3)                           as adoption_rate,
  round(count(executed_at)::numeric / count(*), 3)                          as execution_rate,
  case when ev.item_type is null then (
    select round(avg(b.adopted::int), 3) from b where ev.user_id is null or b.user_id = ev.user_id
  ) end                                                                     as batch_adoption
from ev
group by grouping sets ((ev.user_id, ev.item_type), (ev.user_id), (ev.item_type), ())
order by 1, 2;


-- T2. 継続(retention): 第 k 週(day 7(k−1) 〜 7k−1)に 1 日以上記録した人の割合。
--     分母は、その週が最後まで終わった参加者の全員(途中でやめた人も含む)。
with p as (select (now() at time zone 'Asia/Tokyo')::date as as_of, 28 as days),
who as (
  select id, (study_start_at at time zone 'Asia/Tokyo')::date as day0
  from public.profiles where consented_at is not null and study_start_at is not null
),
act as (
  select user_id, logged_date from public.food_logs
  union select user_id, logged_date from public.workout_logs
  union select user_id, logged_date from public.weight_logs
),
wk as (
  select w.id, k, w.day0 + 7 * (k - 1) as from_day, w.day0 + 7 * k as to_day
  from who w cross join p cross join lateral generate_series(1, p.days / 7) k
  where w.day0 + 7 * k <= p.as_of
)
select k as week, count(*) as participants,
  count(*) filter (where active) as active,
  round(avg(active::int), 3) as retention
from (
  select wk.k, exists (select 1 from act a where a.user_id = wk.id and a.logged_date >= wk.from_day and a.logged_date < wk.to_day) as active
  from wk
) s group by k order by k;


-- T3. 週の運動目標への adherence(参加者別)
--     月曜〜日曜の週ごとに、運動した日数 ÷ その週の月曜 0 時(JST)に有効だった目標。1 を上限にする。
--     目標がなかった週と、期間に丸ごと入らない週は数えない。
with p as (select (now() at time zone 'Asia/Tokyo')::date as as_of, 28 as days),
who as (
  select id, (study_start_at at time zone 'Asia/Tokyo')::date as day0
  from public.profiles where consented_at is not null and study_start_at is not null
),
wk as (
  select w.id, m::date as monday
  from who w cross join p cross join lateral generate_series(date_trunc('week', w.day0::timestamp), (w.day0 + p.days)::timestamp, interval '7 days') m
  where m::date >= w.day0 and m::date + 7 <= least(w.day0 + p.days, p.as_of)
),
s as (
  select wk.id, wk.monday,
    (select g.days_per_week from public.workout_goals g
      where g.user_id = wk.id and g.created_at <= (wk.monday::timestamp at time zone 'Asia/Tokyo')
      order by g.created_at desc limit 1) as goal,
    (select count(distinct l.logged_date) from public.workout_logs l
      where l.user_id = wk.id and l.logged_date >= wk.monday and l.logged_date < wk.monday + 7) as done
  from wk
)
select id as user_id, count(*) as weeks_with_goal,
  count(*) filter (where done >= goal) as weeks_reached,
  round(avg(least(1, done::numeric / goal)), 3) as adherence
from s where goal is not null group by id order by id;


-- T4. 記録率(参加者別): 記録のある日数 ÷ 期間のうち終わった日数。
with p as (select (now() at time zone 'Asia/Tokyo')::date as as_of, 28 as days),
who as (
  select w.id, w.day0, least(p.days, p.as_of - w.day0) as elapsed
  from (select id, (study_start_at at time zone 'Asia/Tokyo')::date as day0
        from public.profiles where consented_at is not null and study_start_at is not null) w cross join p
)
select w.id as user_id, w.elapsed as days,
  round((select count(distinct logged_date) from public.food_logs    f where f.user_id = w.id and f.logged_date >= w.day0 and f.logged_date < w.day0 + w.elapsed)::numeric / w.elapsed, 3) as food_rate,
  round((select count(distinct logged_date) from public.workout_logs f where f.user_id = w.id and f.logged_date >= w.day0 and f.logged_date < w.day0 + w.elapsed)::numeric / w.elapsed, 3) as workout_rate,
  round((select count(distinct logged_date) from public.weight_logs  f where f.user_id = w.id and f.logged_date >= w.day0 and f.logged_date < w.day0 + w.elapsed)::numeric / w.elapsed, 3) as weight_rate
from who w where w.elapsed > 0 order by w.id;
