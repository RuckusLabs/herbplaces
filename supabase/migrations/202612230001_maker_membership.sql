-- A maker membership belongs to an account, independently of any place or Bloom plan.
begin;

create table public.maker_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'none',
  paid_until timestamptz,
  paid_invoice_id text,
  refunded_invoice_ids text[] not null default '{}',
  cancel_at_period_end boolean not null default false,
  checkout_nonce uuid,
  checkout_session_id text,
  checkout_expires_at timestamptz,
  sync_version integer not null default 0
);
alter table public.maker_memberships enable row level security;
revoke all on public.maker_memberships from public, anon, authenticated;
grant all on public.maker_memberships to service_role;

-- prepare_user_removal and guard_user_removal lock the same management_users row.
-- Prevent checkout during account deletion and block deletion during open billing.
create trigger guard_removing_maker before insert or update on public.maker_memberships
  for each row execute function place_management_private.guard_user_removal();

create function place_management_private.guard_maker_billing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.maker_memberships where user_id = new.user_id and
    (status not in ('none','canceled','incomplete_expired') or checkout_expires_at > now()))
  then raise exception 'You cannot remove a user with an open maker subscription.'; end if;
  return new;
end $$;
revoke all on function place_management_private.guard_maker_billing() from public, anon, authenticated;
create trigger guard_open_maker_billing before insert on place_management_private.user_removals
  for each row execute function place_management_private.guard_maker_billing();

create function place_management_private.maker_access(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.maker_memberships
    where user_id = p_user_id and status = 'active' and paid_until > now()
    and (paid_invoice_id is null or paid_invoice_id <> all(refunded_invoice_ids)))
$$;
revoke all on function place_management_private.maker_access(uuid) from public, anon, authenticated;

create function public.get_maker_membership() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.maker_memberships%rowtype;
begin
  if not place_management_private.confirmed_user() then raise exception 'Confirm your email first.'; end if;
  select * into m from public.maker_memberships where user_id = auth.uid();
  return jsonb_build_object('active', place_management_private.maker_access(auth.uid()),
    'status', coalesce(m.status, 'none'), 'paid_until', m.paid_until,
    'cancel_at_period_end', coalesce(m.cancel_at_period_end, false), 'has_customer', m.stripe_customer_id is not null);
end $$;
revoke all on function public.get_maker_membership() from public, anon, authenticated;
grant execute on function public.get_maker_membership() to authenticated;

create function public.reserve_maker_checkout(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.maker_memberships%rowtype;
begin
  if not exists(select 1 from auth.users where id = p_user_id and email_confirmed_at is not null)
  then raise exception 'Confirm your email before starting a maker membership.'; end if;
  insert into public.maker_memberships(user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into m from public.maker_memberships where user_id = p_user_id for update;
  if m.status not in ('none','canceled','incomplete_expired') then
    raise exception 'Manage the existing maker subscription in billing.';
  end if;
  -- Reuse the same nonce on retries. A new Checkout session needs at least 30 minutes.
  if m.checkout_nonce is null or m.checkout_expires_at is null or m.checkout_expires_at <= now()
    or (m.checkout_session_id is null and m.checkout_expires_at < now() + interval '31 minutes') then
    update public.maker_memberships
      set checkout_nonce = gen_random_uuid(), checkout_session_id = null,
          checkout_expires_at = date_trunc('second', now()) + interval '1 hour'
      where user_id = p_user_id returning * into m;
  end if;
  return to_jsonb(m);
end $$;
revoke all on function public.reserve_maker_checkout(uuid) from public, anon, authenticated;
grant execute on function public.reserve_maker_checkout(uuid) to service_role;

-- Check access before receiving a potentially large file. Registration checks again.
create function public.maker_upload_allowed(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select place_management_private.maker_access(p_user_id)
$$;
revoke all on function public.maker_upload_allowed(uuid) from public, anon, authenticated;
grant execute on function public.maker_upload_allowed(uuid) to service_role;

-- Track full refunds even if Stripe delivers them before invoice.paid.
-- The access check compares only the current paid invoice.
create function public.record_maker_refund(p_customer text, p_invoice text) returns void
language sql security definer set search_path = '' as $$
  update public.maker_memberships set refunded_invoice_ids = array_append(refunded_invoice_ids, p_invoice),
    sync_version = sync_version + 1
  where stripe_customer_id = p_customer and p_invoice is not null and p_invoice <> all(refunded_invoice_ids)
$$;
revoke all on function public.record_maker_refund(text,text) from public, anon, authenticated;
grant execute on function public.record_maker_refund(text,text) to service_role;

commit;
