-- Repair deployments where the action RPC was installed before the hook column.
alter table public.turns
  add column if not exists hook text;

notify pgrst, 'reload schema';
