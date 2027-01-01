-- Accounts and saved projects. Safe to run again.

create table if not exists users (
  id         bigint primary key,  -- GitHub's numeric user id; logins can change
  login      text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,    -- SHA-256; the token itself is only in the browser
  user_id    bigint not null references users on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user_id on sessions (user_id);

create table if not exists projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     bigint not null references users on delete cascade,
  name        text not null,
  config      jsonb not null,     -- getFormState() from site/app.js
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists projects_user_id on projects (user_id);
