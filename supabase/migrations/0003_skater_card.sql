-- Public profile pages (#skater/NAME): one read-only function hands out a skater's public card.
-- progress stays own-row only; this returns just the profile row and the parts of progress a profile
-- shows (XP, career counters, trophies, the fit, best lines) plus COUNTS of parks and stars, never the
-- list of parks (that is where someone skates).
create or replace function public.skater_card(p_name text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'skater_name', pr.skater_name,
    'board_color', pr.board_color,
    'created_at', pr.created_at,
    'progress', jsonb_build_object(
      'xp', coalesce((pg.data->>'xp')::bigint, 0),
      'stats', coalesce(pg.data->'stats', '{}'::jsonb),
      'done', coalesce(pg.data->'done', '[]'::jsonb),
      'look', coalesce(pg.data->'look', '{}'::jsonb),
      'top', coalesce(pg.data->'top', '[]'::jsonb),
      'parks', case when jsonb_typeof(pg.data->'parks') = 'array' then jsonb_array_length(pg.data->'parks') else 0 end,
      'stars', coalesce((select sum(jsonb_array_length(v)) from jsonb_each(case when jsonb_typeof(pg.data->'stars') = 'object' then pg.data->'stars' else '{}'::jsonb end) as e(k, v) where jsonb_typeof(v) = 'array'), 0),
      'fullParks', coalesce((select count(*) from jsonb_each(case when jsonb_typeof(pg.data->'stars') = 'object' then pg.data->'stars' else '{}'::jsonb end) as e(k, v) where jsonb_typeof(v) = 'array' and jsonb_array_length(v) >= 3), 0)
    )
  )
  from profiles pr left join progress pg on pg.user_id = pr.id
  where pr.skater_name = p_name and p_name ~ '^[A-Za-z0-9_-]{3,16}$'
  limit 1;
$$;
revoke all on function public.skater_card(text) from public;
grant execute on function public.skater_card(text) to anon, authenticated;
