-- Reconcile against Jodo before using this staff-only release.
create or replace function public.show_release_unpaid_hold(p_ref text)
returns boolean language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare b public.show_bookings%rowtype;
begin
 if not public.is_show_admin() then raise exception 'not_allowed'; end if;
 select * into b from public.show_bookings where ref=p_ref for update;
 if not found then raise exception 'not_found'; end if;
 if b.payment_status<>'pending' or b.payment_submitted_at is not null or b.payment_utr is not null or b.checkout_opened_at is null then raise exception 'review_required'; end if;
 update public.show_bookings set payment_status='rejected',office_note='Unpaid hold released after Jodo reconciliation',reviewed_at=now() where id=b.id;
 insert into public.show_audit(actor,action,ref) values(auth.uid(),'release_unpaid_hold',b.ref);
 return true;
end $$;
revoke all on function public.show_release_unpaid_hold(text) from public,anon,authenticated;
grant execute on function public.show_release_unpaid_hold(text) to authenticated;