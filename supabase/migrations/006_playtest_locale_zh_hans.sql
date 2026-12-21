-- 006: the two play-test tables accept Simplified Chinese ('zh-Hans').
--
-- 002 was applied to the live database before 'zh-Hans' joined its locale lists. Rerunning 002 updates its two
-- functions but not its two tables (create table if not exists), so a Simplified Chinese player's events and
-- feedback would pass the function and then be refused by the table. This widens the two checks; no row is
-- changed or removed. Run it, then rerun 002 (idempotent).
--
-- Check afterwards ('zh-Hans' must show twice):
--   select conrelid::regclass, conname, pg_get_constraintdef(oid) from pg_constraint
--   where conrelid in ('public.playtest_events'::regclass, 'public.playtest_feedback'::regclass) and contype = 'c';

begin;

alter table public.playtest_events drop constraint if exists playtest_events_locale_check;
alter table public.playtest_events add constraint playtest_events_locale_check
  check (locale in ('zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi'));

alter table public.playtest_feedback drop constraint if exists playtest_feedback_locale_check;
alter table public.playtest_feedback add constraint playtest_feedback_locale_check
  check (locale in ('zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi'));

commit;
