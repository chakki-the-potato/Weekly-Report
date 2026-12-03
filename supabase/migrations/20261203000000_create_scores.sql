create table public.scores (
  id         bigint generated always as identity primary key,
  nickname   text not null check (char_length(btrim(nickname)) between 1 and 12),
  score      integer not null check (score > 0 and score <= 10000000),
  created_at timestamptz not null default now()
);

create index scores_score_idx on public.scores (score desc, created_at);

alter table public.scores enable row level security;

create policy "anyone can read scores" on public.scores for select to anon using (true);
create policy "anyone can add a score" on public.scores for insert to anon with check (true);

grant select, insert on public.scores to anon;
