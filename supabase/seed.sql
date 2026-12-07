-- Business setup that is safe to publish (no staff personal data).
-- Staff are added in the app by the owner (see docs/SETUP.md).
insert into public.outlet_groups (code, name, tiers, monthly_target) values
  ('KGR', 'Kangar', '[{"min": 2400, "amount": 20}, {"min": 2800, "amount": 35}]', null),
  ('PNG', 'Bayan Lepas + Bukit Mertajam', '[]', null)
on conflict (code) do nothing;

insert into public.outlets (code, group_code, name, b_start, b_end) values
  ('ECO', 'KGR', 'Kangar 1 – Eco District', '15:30', '23:30'),
  ('HUB', 'KGR', 'Kangar 2 – Cloud District', '15:30', '23:30'),
  ('BL', 'PNG', 'Eco District Bayan Lepas', '16:00', '24:00'),
  ('BM', 'PNG', 'Eco District Bukit Mertajam', '15:00', '23:00')
on conflict (code) do nothing;
