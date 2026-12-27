create table if not exists public.huddle_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table if not exists public.huddle_user_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge text not null check (badge in ('founder', 'verified', 'supporter', 'moderator')),
  granted_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, badge)
);

create table if not exists public.huddle_admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('badge_granted', 'badge_removed', 'user_suspended', 'user_banned', 'user_unbanned', 'server_joined', 'server_left')),
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.huddle_servers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '',
  category text not null default 'community',
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique default substring(replace(gen_random_uuid()::text, '-', '') from 1 for 12),
  icon_url text,
  banner_url text,
  is_verified boolean not null default false,
  features jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.huddle_servers add column if not exists description text not null default '';
alter table public.huddle_servers add column if not exists category text not null default 'community';
alter table public.huddle_servers add column if not exists visibility text not null default 'private';
alter table public.huddle_servers add column if not exists banner_url text;
alter table public.huddle_servers add column if not exists is_verified boolean not null default false;
alter table public.huddle_servers add column if not exists features jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.huddle_servers'::regclass
      and conname = 'huddle_servers_visibility_check'
  ) then
    alter table public.huddle_servers
      add constraint huddle_servers_visibility_check check (visibility in ('public', 'private'));
  end if;
end;
$$;

create table if not exists public.huddle_server_members (
  server_id uuid not null references public.huddle_servers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

create table if not exists public.huddle_channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.huddle_servers(id) on delete cascade,
  name text not null check (name ~ '^[a-z0-9][a-z0-9_-]{0,29}$'),
  kind text not null default 'text' check (kind in ('text', 'voice')),
  channel_type text not null default 'text',
  category text not null default 'General',
  description text not null default '',
  sort_order integer not null default 0,
  is_private boolean not null default false,
  is_nsfw boolean not null default false,
  slowmode_seconds integer not null default 0,
  auto_delete_hours integer not null default 0,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (server_id, name)
);

alter table public.huddle_channels add column if not exists channel_type text not null default 'text';
alter table public.huddle_channels add column if not exists category text not null default 'General';
alter table public.huddle_channels add column if not exists description text not null default '';
alter table public.huddle_channels add column if not exists sort_order integer not null default 0;
alter table public.huddle_channels add column if not exists is_nsfw boolean not null default false;
alter table public.huddle_channels add column if not exists slowmode_seconds integer not null default 0;
alter table public.huddle_channels add column if not exists auto_delete_hours integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.huddle_channels'::regclass
      and conname = 'huddle_channels_channel_type_check'
  ) then
    alter table public.huddle_channels add constraint huddle_channels_channel_type_check
      check (channel_type in ('text', 'voice', 'video', 'announcement', 'flash'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.huddle_channels'::regclass
      and conname = 'huddle_channels_slowmode_check'
  ) then
    alter table public.huddle_channels add constraint huddle_channels_slowmode_check
      check (slowmode_seconds >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.huddle_channels'::regclass
      and conname = 'huddle_channels_auto_delete_check'
  ) then
    alter table public.huddle_channels add constraint huddle_channels_auto_delete_check
      check (auto_delete_hours >= 0);
  end if;
end;
$$;

create table if not exists public.huddle_channel_members (
  channel_id uuid not null references public.huddle_channels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);

create table if not exists public.huddle_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  name text check (name is null or char_length(name) between 1 and 50),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.huddle_conversation_members (
  conversation_id uuid not null references public.huddle_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.huddle_friendships (
  requester_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  primary key (requester_id, recipient_id),
  check (requester_id <> recipient_id)
);

create unique index if not exists huddle_friendships_pair_unique
  on public.huddle_friendships (
    least(requester_id, recipient_id),
    greatest(requester_id, recipient_id)
  );

create table if not exists public.huddle_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references public.huddle_channels(id) on delete cascade,
  conversation_id uuid references public.huddle_conversations(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check ((channel_id is not null) <> (conversation_id is not null))
);

create index if not exists huddle_channels_server_created_idx
  on public.huddle_channels(server_id, created_at);
create index if not exists huddle_messages_channel_created_idx
  on public.huddle_messages(channel_id, created_at desc);
create index if not exists huddle_messages_conversation_created_idx
  on public.huddle_messages(conversation_id, created_at desc);
create index if not exists huddle_friendships_recipient_status_idx
  on public.huddle_friendships(recipient_id, status);

create or replace function public.huddle_is_server_member(target_server uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.huddle_server_members
    where server_id = target_server and user_id = auth.uid()
  );
$$;

create or replace function public.huddle_is_server_admin(target_server uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.huddle_server_members
    where server_id = target_server
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.huddle_is_channel_member(target_channel uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.huddle_channel_members
    where channel_id = target_channel and user_id = auth.uid()
  );
$$;

create or replace function public.huddle_is_conversation_member(target_conversation uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.huddle_conversation_members
    where conversation_id = target_conversation and user_id = auth.uid()
  );
$$;

create or replace function public.huddle_are_friends(first_user uuid, second_user uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.huddle_friendships
    where status = 'accepted'
      and (
        (requester_id = first_user and recipient_id = second_user)
        or (requester_id = second_user and recipient_id = first_user)
      )
  );
$$;

create or replace function public.huddle_can_read_channel(target_channel uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.huddle_channels c
    where c.id = target_channel
      and public.huddle_is_server_member(c.server_id)
      and (
        not c.is_private
        or public.huddle_is_channel_member(c.id)
        or c.created_by = auth.uid()
        or public.huddle_is_server_admin(c.server_id)
      )
  );
$$;

create or replace function public.huddle_create_profile()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  chosen_username text;
  chosen_name text;
begin
  chosen_username := lower(nullif(new.raw_user_meta_data ->> 'username', ''));
  if chosen_username is null or chosen_username !~ '^[a-z0-9_]{3,24}$' then
    chosen_username := 'member_' || substring(replace(new.id::text, '-', '') from 1 for 8);
  end if;
  chosen_name := left(coalesce(
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    chosen_username
  ), 40);

  insert into public.huddle_profiles (id, username, display_name)
  values (new.id, chosen_username, chosen_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists huddle_auth_user_created on auth.users;
create trigger huddle_auth_user_created
  after insert on auth.users
  for each row execute function public.huddle_create_profile();

insert into public.huddle_profiles (id, username, display_name)
select
  u.id,
  case
    when lower(coalesce(u.raw_user_meta_data ->> 'username', '')) ~ '^[a-z0-9_]{3,24}$'
      and not exists (
        select 1 from public.huddle_profiles p
        where p.username = lower(u.raw_user_meta_data ->> 'username') and p.id <> u.id
      )
    then lower(u.raw_user_meta_data ->> 'username')
    else 'member_' || substring(replace(u.id::text, '-', '') from 1 for 8)
  end,
  left(coalesce(
    nullif(u.raw_user_meta_data ->> 'name', ''),
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'username', ''),
    'Huddle member'
  ), 40)
from auth.users u
on conflict (id) do nothing;

create or replace function public.huddle_create_server_defaults()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.huddle_server_members (server_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  insert into public.huddle_channels (server_id, name, kind, created_by)
  values (new.id, 'general', 'text', new.owner_id);
  return new;
end;
$$;

drop trigger if exists huddle_server_created on public.huddle_servers;
create trigger huddle_server_created
  after insert on public.huddle_servers
  for each row execute function public.huddle_create_server_defaults();

create or replace function public.join_huddle_server(p_invite_code text)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  target_server uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a server.';
  end if;

  select id into target_server
  from public.huddle_servers
  where invite_code = lower(trim(p_invite_code));

  if target_server is null then
    raise exception 'That server invite is invalid.';
  end if;

  insert into public.huddle_server_members (server_id, user_id, role)
  values (target_server, auth.uid(), 'member')
  on conflict (server_id, user_id) do nothing;

  return target_server;
end;
$$;

revoke all on function public.join_huddle_server(text) from public;
grant execute on function public.join_huddle_server(text) to authenticated;

create or replace function public.huddle_list_public_servers()
returns table (
  id uuid,
  name text,
  description text,
  category text,
  icon_url text,
  banner_url text,
  is_verified boolean,
  member_count bigint,
  features jsonb
)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select
    s.id,
    s.name,
    s.description,
    s.category,
    s.icon_url,
    s.banner_url,
    s.is_verified,
    count(m.user_id)::bigint,
    s.features
  from public.huddle_servers s
  left join public.huddle_server_members m on m.server_id = s.id
  where s.visibility = 'public'
    and auth.uid() is not null
    and not exists (
      select 1 from public.huddle_server_members mine
      where mine.server_id = s.id and mine.user_id = auth.uid()
    )
  group by s.id
  order by s.is_verified desc, s.name
  limit 100;
$$;

revoke all on function public.huddle_list_public_servers() from public, anon;
grant execute on function public.huddle_list_public_servers() to authenticated;

create or replace function public.join_huddle_public_server(p_server_id uuid)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  target_server uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a network.';
  end if;

  select id into target_server
  from public.huddle_servers
  where id = p_server_id and visibility = 'public';

  if target_server is null then
    raise exception 'That public network is unavailable.';
  end if;

  insert into public.huddle_server_members (server_id, user_id, role)
  values (target_server, auth.uid(), 'member')
  on conflict (server_id, user_id) do nothing;

  return target_server;
end;
$$;

revoke all on function public.join_huddle_public_server(uuid) from public;
grant execute on function public.join_huddle_public_server(uuid) to authenticated;

create or replace function public.huddle_create_direct_conversation(target_user uuid)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  conversation_id uuid;
begin
  if auth.uid() is null or target_user = auth.uid() then
    raise exception 'Choose another Huddle member.';
  end if;
  if not public.huddle_are_friends(auth.uid(), target_user) then
    raise exception 'You can only message an accepted friend.';
  end if;

  select c.id into conversation_id
  from public.huddle_conversations c
  where c.kind = 'direct'
    and exists (
      select 1 from public.huddle_conversation_members m
      where m.conversation_id = c.id and m.user_id = auth.uid()
    )
    and exists (
      select 1 from public.huddle_conversation_members m
      where m.conversation_id = c.id and m.user_id = target_user
    )
    and (
      select count(*) from public.huddle_conversation_members m
      where m.conversation_id = c.id
    ) = 2
  limit 1;

  if conversation_id is not null then
    return conversation_id;
  end if;

  insert into public.huddle_conversations (kind, created_by)
  values ('direct', auth.uid())
  returning id into conversation_id;

  insert into public.huddle_conversation_members (conversation_id, user_id)
  values (conversation_id, auth.uid()), (conversation_id, target_user);
  return conversation_id;
end;
$$;

create or replace function public.huddle_create_group_conversation(p_name text, p_member_ids uuid[])
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  conversation_id uuid;
  unique_member_ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'Sign in to start a group conversation.';
  end if;
  select array_agg(distinct member_id) into unique_member_ids
  from unnest(coalesce(p_member_ids, '{}'::uuid[])) as requested(member_id);

  if coalesce(cardinality(unique_member_ids), 0) < 2 or cardinality(unique_member_ids) > 49 then
    raise exception 'Choose between 2 and 49 friends for a group conversation.';
  end if;
  if auth.uid() = any(unique_member_ids) then
    raise exception 'Do not include yourself in the friend list.';
  end if;
  if exists (
    select 1 from unnest(unique_member_ids) as requested(member_id)
    where not public.huddle_are_friends(auth.uid(), requested.member_id)
  ) then
    raise exception 'Group conversations can only include accepted friends.';
  end if;

  insert into public.huddle_conversations (kind, name, created_by)
  values ('group', nullif(trim(p_name), ''), auth.uid())
  returning id into conversation_id;

  insert into public.huddle_conversation_members (conversation_id, user_id)
  values (conversation_id, auth.uid());
  insert into public.huddle_conversation_members (conversation_id, user_id)
  select conversation_id, requested.member_id
  from unnest(unique_member_ids) as requested(member_id);
  return conversation_id;
end;
$$;

revoke all on function public.huddle_create_direct_conversation(uuid) from public;
revoke all on function public.huddle_create_group_conversation(text, uuid[]) from public;
grant execute on function public.huddle_create_direct_conversation(uuid) to authenticated;
grant execute on function public.huddle_create_group_conversation(text, uuid[]) to authenticated;

alter table public.huddle_profiles enable row level security;
alter table public.huddle_user_badges enable row level security;
alter table public.huddle_admin_audit enable row level security;
alter table public.huddle_servers enable row level security;
alter table public.huddle_server_members enable row level security;
alter table public.huddle_channels enable row level security;
alter table public.huddle_channel_members enable row level security;
alter table public.huddle_conversations enable row level security;
alter table public.huddle_conversation_members enable row level security;
alter table public.huddle_friendships enable row level security;
alter table public.huddle_messages enable row level security;

grant select on public.huddle_profiles to authenticated;
grant update (username, display_name) on public.huddle_profiles to authenticated;
grant select (user_id, badge) on public.huddle_user_badges to authenticated;
revoke all on public.huddle_admin_audit from anon, authenticated;
grant select, delete on public.huddle_servers to authenticated;
revoke insert, update on public.huddle_servers from authenticated;
revoke insert (is_verified), update (is_verified) on public.huddle_servers from authenticated;
grant insert (name, description, category, visibility, owner_id, invite_code, icon_url, banner_url, features)
  on public.huddle_servers to authenticated;
grant update (name, description, category, visibility, owner_id, invite_code, icon_url, banner_url, features)
  on public.huddle_servers to authenticated;
grant select, insert, update on public.huddle_server_members to authenticated;
grant select, insert, update, delete on public.huddle_channels to authenticated;
grant select, insert, delete on public.huddle_channel_members to authenticated;
grant select, update, delete on public.huddle_conversations to authenticated;
revoke insert on public.huddle_conversations from authenticated;
grant select, delete on public.huddle_conversation_members to authenticated;
revoke insert on public.huddle_conversation_members from authenticated;
grant select, insert, delete on public.huddle_friendships to authenticated;
revoke update on public.huddle_friendships from authenticated;
grant update (status) on public.huddle_friendships to authenticated;
grant select, insert, update, delete on public.huddle_messages to authenticated;

drop policy if exists huddle_profiles_read on public.huddle_profiles;
create policy huddle_profiles_read on public.huddle_profiles
  for select to authenticated using (true);
drop policy if exists huddle_profiles_update_self on public.huddle_profiles;
create policy huddle_profiles_update_self on public.huddle_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists huddle_user_badges_read on public.huddle_user_badges;
create policy huddle_user_badges_read on public.huddle_user_badges
  for select to authenticated using (true);

drop policy if exists huddle_servers_read_member on public.huddle_servers;
create policy huddle_servers_read_member on public.huddle_servers
  for select to authenticated using (public.huddle_is_server_member(id));
drop policy if exists huddle_servers_create_self on public.huddle_servers;
create policy huddle_servers_create_self on public.huddle_servers
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists huddle_servers_update_admin on public.huddle_servers;
create policy huddle_servers_update_admin on public.huddle_servers
  for update to authenticated using (public.huddle_is_server_admin(id))
  with check (public.huddle_is_server_admin(id));
drop policy if exists huddle_servers_delete_owner on public.huddle_servers;
create policy huddle_servers_delete_owner on public.huddle_servers
  for delete to authenticated using (
    exists (
      select 1 from public.huddle_server_members m
      where m.server_id = id and m.user_id = auth.uid() and m.role = 'owner'
    )
  );

drop policy if exists huddle_server_members_read on public.huddle_server_members;
create policy huddle_server_members_read on public.huddle_server_members
  for select to authenticated using (public.huddle_is_server_member(server_id));
drop policy if exists huddle_server_members_add_self on public.huddle_server_members;
create policy huddle_server_members_add_self on public.huddle_server_members
  for insert to authenticated with check (user_id = auth.uid() and role = 'member');
drop policy if exists huddle_server_members_manage on public.huddle_server_members;
create policy huddle_server_members_manage on public.huddle_server_members
  for all to authenticated using (public.huddle_is_server_admin(server_id))
  with check (public.huddle_is_server_admin(server_id));

drop policy if exists huddle_channels_read on public.huddle_channels;
create policy huddle_channels_read on public.huddle_channels
  for select to authenticated using (
    public.huddle_is_server_member(server_id)
    and (
      not is_private
      or public.huddle_is_channel_member(id)
      or created_by = auth.uid()
      or public.huddle_is_server_admin(server_id)
    )
  );
drop policy if exists huddle_channels_create on public.huddle_channels;
create policy huddle_channels_create on public.huddle_channels
  for insert to authenticated with check (
    created_by = auth.uid() and public.huddle_is_server_admin(server_id)
  );
drop policy if exists huddle_channels_update on public.huddle_channels;
create policy huddle_channels_update on public.huddle_channels
  for update to authenticated using (public.huddle_is_server_admin(server_id))
  with check (public.huddle_is_server_admin(server_id));
drop policy if exists huddle_channels_delete on public.huddle_channels;
create policy huddle_channels_delete on public.huddle_channels
  for delete to authenticated using (public.huddle_is_server_admin(server_id));

drop policy if exists huddle_channel_members_read on public.huddle_channel_members;
create policy huddle_channel_members_read on public.huddle_channel_members
  for select to authenticated using (
    public.huddle_is_server_member((select server_id from public.huddle_channels where id = channel_id))
  );
drop policy if exists huddle_channel_members_manage on public.huddle_channel_members;
create policy huddle_channel_members_manage on public.huddle_channel_members
  for all to authenticated using (
    exists (
      select 1 from public.huddle_channels c
      where c.id = channel_id and public.huddle_is_server_admin(c.server_id)
    )
  ) with check (
    exists (
      select 1 from public.huddle_channels c
      where c.id = channel_id and public.huddle_is_server_admin(c.server_id)
    )
  );

drop policy if exists huddle_conversations_read on public.huddle_conversations;
create policy huddle_conversations_read on public.huddle_conversations
  for select to authenticated using (public.huddle_is_conversation_member(id));
drop policy if exists huddle_conversations_create on public.huddle_conversations;
create policy huddle_conversations_create on public.huddle_conversations
  for insert to authenticated with check (created_by = auth.uid());
drop policy if exists huddle_conversations_rename on public.huddle_conversations;
create policy huddle_conversations_rename on public.huddle_conversations
  for update to authenticated using (
    created_by = auth.uid() and kind = 'group' and public.huddle_is_conversation_member(id)
  ) with check (created_by = auth.uid() and kind = 'group');
drop policy if exists huddle_conversations_delete on public.huddle_conversations;
create policy huddle_conversations_delete on public.huddle_conversations
  for delete to authenticated using (created_by = auth.uid());

drop policy if exists huddle_conversation_members_read on public.huddle_conversation_members;
create policy huddle_conversation_members_read on public.huddle_conversation_members
  for select to authenticated using (public.huddle_is_conversation_member(conversation_id));
drop policy if exists huddle_conversation_members_create on public.huddle_conversation_members;
create policy huddle_conversation_members_create on public.huddle_conversation_members
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists huddle_conversation_members_remove on public.huddle_conversation_members;
create policy huddle_conversation_members_remove on public.huddle_conversation_members
  for delete to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.huddle_conversations c
      where c.id = conversation_id and c.created_by = auth.uid() and c.kind = 'group'
    )
  );

drop policy if exists huddle_friendships_read on public.huddle_friendships;
create policy huddle_friendships_read on public.huddle_friendships
  for select to authenticated using (requester_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists huddle_friendships_request on public.huddle_friendships;
create policy huddle_friendships_request on public.huddle_friendships
  for insert to authenticated with check (requester_id = auth.uid() and status = 'pending');
drop policy if exists huddle_friendships_update on public.huddle_friendships;
create policy huddle_friendships_update on public.huddle_friendships
  for update to authenticated using (
    recipient_id = auth.uid() or (requester_id = auth.uid() and status = 'declined')
  ) with check (
    (recipient_id = auth.uid() and status in ('accepted', 'declined'))
    or (requester_id = auth.uid() and status = 'pending')
  );
drop policy if exists huddle_friendships_remove on public.huddle_friendships;
create policy huddle_friendships_remove on public.huddle_friendships
  for delete to authenticated using (requester_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists huddle_messages_read on public.huddle_messages;
create policy huddle_messages_read on public.huddle_messages
  for select to authenticated using (
    (channel_id is not null and public.huddle_can_read_channel(channel_id))
    or (conversation_id is not null and public.huddle_is_conversation_member(conversation_id))
  );
drop policy if exists huddle_messages_create on public.huddle_messages;
create policy huddle_messages_create on public.huddle_messages
  for insert to authenticated with check (
    author_id = auth.uid()
    and (
      (channel_id is not null and public.huddle_can_read_channel(channel_id))
      or (conversation_id is not null and public.huddle_is_conversation_member(conversation_id))
    )
  );
drop policy if exists huddle_messages_edit_own on public.huddle_messages;
create policy huddle_messages_edit_own on public.huddle_messages
  for update to authenticated using (author_id = auth.uid())
  with check (author_id = auth.uid());
drop policy if exists huddle_messages_delete_own on public.huddle_messages;
create policy huddle_messages_delete_own on public.huddle_messages
  for delete to authenticated using (author_id = auth.uid());

alter table realtime.messages enable row level security;
drop policy if exists huddle_presence_read on realtime.messages;
create policy huddle_presence_read on realtime.messages
  for select to authenticated using (
    extension = 'presence' and topic = 'huddle:presence' and auth.uid() is not null
  );
drop policy if exists huddle_presence_write on realtime.messages;
create policy huddle_presence_write on realtime.messages
  for insert to authenticated with check (
    extension = 'presence' and topic = 'huddle:presence' and auth.uid() is not null
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'huddle_messages'
  ) then
    alter publication supabase_realtime add table public.huddle_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'huddle_friendships'
  ) then
    alter publication supabase_realtime add table public.huddle_friendships;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'huddle_conversation_members'
  ) then
    alter publication supabase_realtime add table public.huddle_conversation_members;
  end if;
end;
$$;
