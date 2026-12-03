drop policy "anyone can add a score" on public.scores;

revoke insert on public.scores from anon;
