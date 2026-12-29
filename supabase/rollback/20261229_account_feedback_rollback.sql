-- Undoes 20261229_account_feedback.sql. Deletes all feedback messages, so export them first if you want them.
-- Accounts already deleted by their owners do not come back. Put the previous app version back first.
begin;
drop function if exists public.delete_my_account(text);
drop table if exists public.feedback;
drop function if exists private.feedback_limit();
notify pgrst, 'reload schema';
commit;
