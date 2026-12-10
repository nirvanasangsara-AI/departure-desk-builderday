# 출발점 · Departure Desk

A Seoul Builder Day prototype, started during the event on 2026-12-10. It answers one question: “When do I leave for my next event?”

## Try the main flow

1. Open the demo and try the fictional scenario without an account. For real cross-tab sync, sign in with a separately provisioned demo account.
2. Select **안내 화면 열기** to open a second tab in the same browser profile.
3. On the control tab, select **교통 지연 +13분**. PostgreSQL recalculates the departure time. The second tab receives the saved update through Supabase Realtime.
4. Try three motion alerts with **준비 / 지연 / 지금 출발**. From the delayed alert, switch to the alternate route. From the urgent alert, start the journey. Then mark **도착 확인 → 참석 기록**. The saved status is reflected on both tabs. The freeze starts in one corner, then successive cracks give way to falling shards. The delay alert splits two red panels diagonally. Sound accompanies only a deliberately opened preview and can be disabled. Motion is reduced when the operating system requests it.

## What Supabase does

Postgres holds each journey and calculates departure as event start minus transit time and check-in buffer. Supabase Auth signs in the demo account with email and password; RLS limits each journey to the authenticated owner. Anonymous sign-ins are disabled. Realtime syncs status and revised departure between tabs of that session.

## Scope

All venues, routes and schedules shown here are fictional demo presets. No actual Luma feed, calendar writes, GPS, traffic API, native push or background navigation is enabled. The alert is a web preview, not a scheduled iOS notification. No personal records, credentials or existing company code were used.

## Setup

Create a dedicated Supabase project. Apply the SQL in `supabase/migrations/` and leave anonymous sign-ins disabled. For live testing, provision your own confirmed QA user in the dashboard; no account is created by the public preview. Copy `.env.example` to `.env.local` and use the project's HTTPS URL and **publishable** key, never a secret or service-role key.

```sh
npm ci
npm test
npm run dev
npm run build
```

The full-screen alert contains no action card: large title text sits directly over the animated scene. The headline glyphs are a self-hosted [Black Han Sans](https://github.com/google/fonts/tree/main/ofl/blackhansans) web subset. The authors' license is included in `public/fonts/black-han-sans-OFL.txt`.
