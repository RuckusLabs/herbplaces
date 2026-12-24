-- Makers are account-owned businesses. They do not create places, pins or place memberships.
-- Apply after 202612230001_maker_membership.sql.
begin;

create table public.maker_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  draft jsonb not null default '{}',
  published jsonb,
  published_slug text generated always as (published->>'slug') stored unique,
  status text not null default 'draft' check (status in ('draft','published')),
  version integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.maker_uploads (
  path text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  url text not null unique,
  created_at timestamptz not null default now()
);
create index maker_uploads_by_owner on public.maker_uploads(owner_id, created_at);

alter table public.maker_profiles enable row level security;
alter table public.maker_uploads enable row level security;
revoke all on public.maker_profiles, public.maker_uploads from public, anon, authenticated;
grant all on public.maker_profiles, public.maker_uploads to service_role;

-- Keep lapsed makers visible, hiding their products without changing either saved snapshot.
-- Project individual rows so a profile lookup can use the unique published_slug index.
create function place_management_private.published_maker(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when place_management_private.maker_access(m.owner_id)
    then m.published else jsonb_set(m.published, '{products}', '[]') end
  from public.maker_profiles m where m.id = p_id and m.published is not null
$$;
revoke all on function place_management_private.published_maker(uuid) from public;
grant execute on function place_management_private.published_maker(uuid) to anon, authenticated;
create view public.public_makers with (security_barrier = true) as
  select published_slug as slug, place_management_private.published_maker(id) as profile
  from public.maker_profiles where published_slug is not null;
revoke all on public.public_makers from public, anon, authenticated;
grant select on public.public_makers to anon, authenticated;

-- The upload service checks each file's signature and per-type size before storage.
-- Public URLs use opaque names. Disallow browser writes even under legacy permissive policies.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('maker-media', 'maker-media', true, 31457280,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm']);
create policy maker_media_server_writes on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'maker-media') with check (bucket_id <> 'maker-media');

create function public.register_maker_upload(p_user_id uuid, p_path text, p_url text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from auth.users where id = p_user_id and email_confirmed_at is not null) then
    raise exception 'Confirm your email before uploading media.';
  end if;
  if place_management_private.maker_access(p_user_id) is not true then
    raise exception 'An active maker membership is required to upload media.';
  end if;
  if p_path is null or p_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp4|webm)$'
    or p_url is null or length(p_url) > 2048
    or p_url not like '%/storage/v1/object/public/maker-media/' || p_path
    or not exists(select 1 from storage.objects where bucket_id = 'maker-media' and name = p_path)
  then raise exception 'Invalid maker upload.'; end if;
  -- Serialize quota checks so concurrent uploads cannot exceed the rolling allowance.
  perform pg_advisory_xact_lock(hashtextextended('maker-media:' || p_user_id::text, 0));
  if (select count(*) >= 150 or (p_path ~ '\.(mp4|webm)$' and count(*) filter (where path ~ '\.(mp4|webm)$') >= 25)
      from public.maker_uploads where owner_id = p_user_id and created_at > now() - interval '24 hours')
  then raise exception 'Daily maker upload limit reached. Try again later.'; end if;
  insert into public.maker_uploads(owner_id, path, url) values (p_user_id, p_path, p_url);
end $$;
revoke all on function public.register_maker_upload(uuid,text,text) from public, anon, authenticated;
grant execute on function public.register_maker_upload(uuid,text,text) to service_role;

create function place_management_private.check_maker_media(p_owner uuid, p_url text, p_video boolean)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists(select 1 from public.maker_uploads
    where owner_id = p_owner and url = p_url and (path ~ '\.(mp4|webm)$') = p_video)
  then raise exception 'Choose media uploaded for this maker in the correct format.'; end if;
end $$;

-- Allow unfinished drafts, but require complete profile and product details to publish.
-- All keys are public-facing. Reject unrecognized fields instead of publishing arbitrary JSON.
create function place_management_private.check_maker_fields(p_fields jsonb, p_product boolean, p_publish boolean)
returns void language plpgsql immutable set search_path = '' as $$
declare
  limits jsonb := '{"name":120,"slug":80,"description":4000,"seo_title":70,"seo_description":180}';
  field text;
  link text;
begin
  limits := limits || case when p_product then '{"price":11,"buy_url":2048,"video":2048}'::jsonb
    else '{"tagline":160,"website":2048,"logo":2048,"banner":2048}'::jsonb end;
  for field in select jsonb_object_keys(p_fields) loop
    if not limits ? field or jsonb_typeof(p_fields->field) <> 'string'
      or length(p_fields->>field) > (limits->>field)::integer
    then raise exception 'Invalid maker field: %.', field; end if;
  end loop;
  if p_publish and (coalesce(p_fields->>'name','') !~ '[^[:space:]]'
    or coalesce(p_fields->>'description','') !~ '[^[:space:]]'
    or coalesce(p_fields->>'slug','') = '')
  then raise exception 'Enter a name, description and URL slug for the maker and each product.'; end if;
  if coalesce(p_fields->>'slug','') <> '' and p_fields->>'slug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  then raise exception 'Use lowercase letters, numbers and single hyphens in URL slugs.'; end if;
  link := coalesce(p_fields->>(case when p_product then 'buy_url' else 'website' end),'');
  if (p_product and p_publish and link = '') or (link <> '' and (
    link !~ '^https://([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]([A-Za-z0-9-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:]\\]*)?$'
    or substring(link from '^https://[^/?#:]+:([0-9]{1,5})')::integer > 65535))
  then raise exception 'Use an HTTPS link for the website and each product.'; end if;
  if p_product and (p_publish or coalesce(p_fields->>'price','') <> '')
    and coalesce(p_fields->>'price','') !~ '^[0-9]{1,8}(\.[0-9]{1,2})?$'
  then raise exception 'Enter a USD price with up to two decimal places.'; end if;
end $$;

create function place_management_private.validate_maker(p_owner uuid, p_draft jsonb, p_publish boolean)
returns void language plpgsql stable set search_path = '' as $$
declare
  product jsonb;
  image jsonb;
  slugs text[] := '{}';
  urls text[];
begin
  if jsonb_typeof(p_draft) is distinct from 'object' or octet_length(p_draft::text) > 1000000
    or jsonb_typeof(p_draft->'products') is distinct from 'array'
    or jsonb_array_length(p_draft->'products') > 20
  then raise exception 'Use up to 20 products for a maker.'; end if;
  perform place_management_private.check_maker_fields(p_draft - 'products', false, p_publish);
  if p_draft->>'logo' <> '' then perform place_management_private.check_maker_media(p_owner, p_draft->>'logo', false); end if;
  if p_draft->>'banner' <> '' then perform place_management_private.check_maker_media(p_owner, p_draft->>'banner', false); end if;
  for product in select value from jsonb_array_elements(p_draft->'products') loop
    if jsonb_typeof(product) <> 'object' or jsonb_typeof(product->'images') is distinct from 'array'
      or jsonb_array_length(product->'images') > 5
    then raise exception 'Use up to 5 photos per product.'; end if;
    perform place_management_private.check_maker_fields(product - 'images', true, p_publish);
    if product->>'slug' <> '' then
      if product->>'slug' = any(slugs) then raise exception 'Each product needs a unique URL slug.'; end if;
      slugs := array_append(slugs, product->>'slug');
    end if;
    if product->>'video' <> '' then perform place_management_private.check_maker_media(p_owner, product->>'video', true); end if;
    urls := '{}';
    for image in select value from jsonb_array_elements(product->'images') loop
      if jsonb_typeof(image) <> 'object' or image - 'url' - 'alt' <> '{}'::jsonb
        or jsonb_typeof(image->'url') is distinct from 'string' or image->>'url' = any(urls)
        or jsonb_typeof(image->'alt') is distinct from 'string' or length(image->>'alt') > 200
      then raise exception 'Choose distinct product photos with descriptions up to 200 characters.'; end if;
      perform place_management_private.check_maker_media(p_owner, image->>'url', false);
      urls := array_append(urls, image->>'url');
    end loop;
  end loop;
end $$;

create function place_management_private.maker_result(m public.maker_profiles) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',m.id, 'draft',m.draft, 'status',m.status, 'version',m.version,
    'published_slug',m.published_slug)
$$;
revoke all on function place_management_private.check_maker_media(uuid,text,boolean),
  place_management_private.check_maker_fields(jsonb,boolean,boolean),
  place_management_private.validate_maker(uuid,jsonb,boolean),
  place_management_private.maker_result(public.maker_profiles) from public, anon, authenticated;

create function public.get_my_maker() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not place_management_private.confirmed_user() then raise exception 'Confirm your email first.'; end if;
  if place_management_private.maker_access(auth.uid()) is not true then
    return (select jsonb_build_object('version', version, 'published_slug', published_slug)
      from public.maker_profiles where owner_id = auth.uid() and published is not null);
  end if;
  return (select place_management_private.maker_result(m) from public.maker_profiles m where owner_id = auth.uid());
end $$;

create function public.save_my_maker(p_draft jsonb, p_version integer, p_publish boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.maker_profiles%rowtype;
begin
  if not place_management_private.confirmed_user() then raise exception 'Confirm your email first.'; end if;
  if place_management_private.maker_access(auth.uid()) is not true then
    raise exception 'An active maker membership is required to edit your profile.';
  end if;
  if p_publish is null then raise exception 'Choose whether to publish or save a draft.'; end if;
  insert into public.maker_profiles(owner_id) values (auth.uid()) on conflict (owner_id) do nothing;
  select * into m from public.maker_profiles where owner_id = auth.uid() for update;
  if m.version is distinct from p_version then
    raise exception using message = 'Someone updated this maker profile. Reload before saving.', errcode = 'PT409';
  end if;
  perform place_management_private.validate_maker(auth.uid(), p_draft, p_publish);
  update public.maker_profiles
    set draft = p_draft, published = case when p_publish then p_draft else published end,
        status = case when p_publish then 'published' else 'draft' end,
        version = version + 1, updated_at = now()
    where id = m.id returning * into m;
  return place_management_private.maker_result(m);
exception when unique_violation then
  raise exception 'That maker URL slug is already taken. Please choose another.';
end $$;

create function public.unpublish_my_maker(p_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.maker_profiles%rowtype;
begin
  if not place_management_private.confirmed_user() then raise exception 'Confirm your email first.'; end if;
  update public.maker_profiles
    set published = null, status = 'draft', version = version + 1, updated_at = now()
    where owner_id = auth.uid() and version = p_version and published is not null returning * into m;
  if not found then
    raise exception using message = 'Reload before unpublishing this maker profile.', errcode = 'PT409';
  end if;
  -- A lapsed member may remove a public listing but cannot use this RPC to retrieve a private draft.
  if place_management_private.maker_access(auth.uid()) is not true then return null; end if;
  return place_management_private.maker_result(m);
end $$;

revoke all on function public.get_my_maker(), public.save_my_maker(jsonb,integer,boolean),
  public.unpublish_my_maker(integer) from public, anon, authenticated;
grant execute on function public.get_my_maker(), public.save_my_maker(jsonb,integer,boolean),
  public.unpublish_my_maker(integer) to authenticated;
commit;
