-- Funções de trigger não devem ser chamáveis via /rpc
revoke execute on function ac_appt_guard() from authenticated, public, anon;
revoke execute on function ac_audit() from authenticated, public, anon;
revoke execute on function ac_touch() from authenticated, public, anon;
revoke execute on function ac_norm_client() from authenticated, public, anon;
