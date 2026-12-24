-- Lets a client's quotation link show the payments recorded against it. Returns payment entries only.
create or replace function public.quote_payments(p_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(jsonb_build_object('a', p->'a', 'n', p->>'n', 'm', p->>'m', 'd', p->>'d'))
    from jsonb_array_elements(q.payload->'pays') p), '[]'::jsonb)
  from public.jp_quote_library q
  where p_key ~ '^[A-Za-z0-9]{6,40}$'
    and jsonb_typeof(q.payload->'pays') = 'array'
    and (q.payload->>'pt' = p_key or q.payload->>'link' = 'https://q.sakkhi.co.in/' || p_key)
  order by q.updated_at desc
  limit 1
$$;
revoke all on function public.quote_payments(text) from public;
grant execute on function public.quote_payments(text) to anon, authenticated;
