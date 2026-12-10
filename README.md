# 출발점 · Departure Desk

A Seoul Builder Day prototype, started during the event on 2026-12-10. It answers one question: “When do I leave for my next event?”

## Try the main flow

1. Open the demo and let it create a private, anonymous Supabase demo session.
2. Select **안내 화면 열기** to open a second tab in the same browser profile.
3. On the control tab, select **교통 지연 +13분**. PostgreSQL recalculates the departure time. The second tab receives the saved update through Supabase Realtime.
4. **출발 시각 시험** shows an alert preview. Mark **출발하기 → 도착 확인 → 참석 기록**. The saved status is reflected on both tabs.

## What Supabase does

Postgres holds each journey and calculates departure as event start minus transit time and check-in buffer. Supabase Auth creates an isolated anonymous session; RLS limits each journey to the owning session. Realtime syncs status and revised departure between tabs of that session.

## Scope

All venues, routes and schedules shown here are fictional demo presets. No actual Luma feed, calendar writes, GPS, traffic API, native push or background navigation is enabled. The alert is a web preview, not a scheduled iOS notification. No personal records, credentials or existing company code were used.

## Setup

Create a dedicated Supabase project. Apply the SQL in `supabase/migrations/` and enable anonymous sign-ins in the project. Copy `.env.example` to `.env.local` and use the project's HTTPS URL and **publishable** key, never a secret or service-role key.

```sh
npm ci
npm test
npm run dev
npm run build
```
