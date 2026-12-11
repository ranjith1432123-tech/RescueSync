-- RescueSync PostgreSQL / Supabase Schema (Phase 1 & 2)
-- Only use VITE_SUPABASE_ANON_KEY on the frontend with appropriate RLS policies.
-- NEVER expose service_role keys in frontend code.

create table if not exists public.incident_reports (
  uuid uuid primary key,
  sos_id text unique,
  is_sos boolean not null default false,
  category text not null,
  title text not null,
  description text not null,
  affected_people integer,
  life_threatening boolean not null default false,
  coordinates jsonb,
  location_status text not null,
  location_note text not null default '',
  reporter_id text not null,
  reporter_locale text not null default 'en',
  created_at timestamptz not null,
  updated_at timestamptz not null,
  cancelled_at timestamptz,
  cancellation_reason text,
  priority jsonb not null,
  server_acknowledged_at timestamptz not null default now()
);

create table if not exists public.incident_activity_events (
  id uuid primary key,
  incident_uuid uuid not null references public.incident_reports(uuid) on delete cascade,
  event_type text not null,
  actor_id text not null,
  actor_role text not null,
  timestamp timestamptz not null,
  summary text not null,
  metadata jsonb
);

create index if not exists idx_incident_reports_created_at
  on public.incident_reports (created_at desc);

create index if not exists idx_activity_events_incident_uuid
  on public.incident_activity_events (incident_uuid, timestamp asc);
