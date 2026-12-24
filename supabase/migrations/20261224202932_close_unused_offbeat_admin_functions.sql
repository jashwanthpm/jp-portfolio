-- The Offbeat admin page uses the offbeat-admin Edge Function. These older direct
-- calls are unused, so only the server may run them. Nothing is dropped.
revoke execute on function
  public.offbeat_change_pass(text, text),
  public.offbeat_delete(text, uuid),
  public.offbeat_e_update(text, uuid, text, text, date, numeric),
  public.offbeat_list(text),
  public.offbeat_mark(text, uuid, boolean),
  public.offbeat_t_delete(text, uuid),
  public.offbeat_t_list(text),
  public.offbeat_t_set(text, uuid, text),
  public.offbeat_t_update(text, uuid, text, text)
from public, anon, authenticated;
-- Undo: grant execute on function <name> to anon, authenticated;
