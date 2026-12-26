alter table daily_play add column seconds integer;
-- Null when the player gave up.
alter table daily_play add column score integer;

update daily_play
set seconds = cast(extract(epoch from (finished_at - started_at)) as integer)
where finished_at is not null;

-- The same formula as Score.java.
update daily_play
set score = cast(round(600 * power(0.85, clicks - 1)) as integer)
          + cast(round(400 * power(0.5, seconds / 180.0)) as integer)
where finished_at is not null and not gave_up;
