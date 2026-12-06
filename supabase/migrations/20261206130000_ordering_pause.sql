insert into public.app_settings (key, value) values
  ('orders_paused', 'true'),
  ('orders_reopen_on', '2026-12-20')
on conflict (key) do update set value = excluded.value;

drop policy if exists "ordering pause is public" on public.app_settings;
create policy "ordering pause is public"
  on public.app_settings
  for select
  using (key in ('orders_paused', 'orders_reopen_on'));
