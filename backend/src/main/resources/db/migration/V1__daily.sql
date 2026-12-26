create table daily_puzzle (
    puzzle_number integer primary key,
    start_title   varchar(255) not null,
    target_title  varchar(255) not null
);

-- One row per player per puzzle, created when they start.
create table daily_play (
    puzzle_number integer not null references daily_puzzle (puzzle_number),
    player        uuid not null,
    started_at    timestamp with time zone not null,
    finished_at   timestamp with time zone,
    gave_up       boolean default false not null,
    clicks        integer,
    -- Page titles in order, one per line.
    route         text,
    primary key (puzzle_number, player)
);
