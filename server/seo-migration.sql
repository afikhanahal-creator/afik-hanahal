-- The SEO agent's runs (scripts/seo-agent.mjs → POST /api/meta/seo-report; the admin's "SEO וחשיפה" screen reads them).
-- kind: 'crawl' (daily site audit) · 'ai' (one AI-visibility question) · 'gsc' (a weekly Search Console snapshot).
-- Service key only (RLS on, no policies). Old rows are pruned by the API (≤ 400 crawls / 2000 AI answers / 200 snapshots).
create table if not exists public.seo_runs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('crawl', 'ai', 'gsc', 'ga')),
  summary jsonb not null default '{}'::jsonb,
  pages jsonb,
  issues jsonb,
  changes jsonb
);
create index if not exists seo_runs_kind_at on public.seo_runs (kind, at desc);
alter table public.seo_runs enable row level security;

-- 2026-12-05: kind 'ga' (the weekly Google Analytics snapshot: organic search and AI-assistant visits)
alter table public.seo_runs drop constraint if exists seo_runs_kind_check;
alter table public.seo_runs add constraint seo_runs_kind_check check (kind in ('crawl', 'ai', 'gsc', 'ga'));
