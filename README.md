# 가는 길 · On My Way

가는 길은 일정을 위한 출발, 이동, 도착을 함께하는 컴패니언 앱입니다.

읽을 건 넘치는데 집중은 자꾸 끊깁니다. 주차 위치를 잊지 않으려고 기둥을 찍고, 사진첩에서 찾아보고, 다 쓰면 지웁니다. 약속 장소에 가는 동안에도 지도, 캘린더, 메시지를 오가며 어느 건물인지, 몇 층 몇 호인지 다시 확인합니다.

가는 길은 나가야 할 때 확실하게 알려주고, 이동 중에는 목적지와 다음에 할 일을 한 화면에 남겨둡니다. AI 글래스가 없어도 휴대폰으로 어디에 가야 하는지 바로 볼 수 있습니다. [별도 공개 미리보기](https://parking-ocr-departure-desk-builderday.nirvana-sangsara.workers.dev/)에서는 주차 표지에 카메라를 비추면 촬영 버튼 없이 글자만 읽어 기기에 저장하고, 목적지 티켓에서 동·층·호수를 계속 보여줍니다. 아이폰 실기기에서의 검증은 아직 진행하지 않았습니다.

On My Way is a companion for getting out the door, finding your way, and arriving at your next event. It reads parking signs as text and keeps the right exit, building, and floor in view so you don't have to jump between maps and messages. No AI glasses required. The Seoul Builder Day prototype was built during the 2026-12-10 event.

## Try the main flow

1. Open the demo and try the fictional scenario without an account. For real cross-tab sync, sign in with a separately provisioned demo account.
2. Select **안내 화면 열기** to open a second tab in the same browser profile.
3. On the control tab, select **교통 지연 +13분**. PostgreSQL recalculates the departure time. The second tab receives the saved update through Supabase Realtime.
4. Try three motion alerts with **준비 / 지연 / 지금 출발**. From the delayed alert, switch to the alternate route. From the urgent alert, start the journey. Then mark **도착 확인 → 참석 기록**. The saved status is reflected on both tabs. The freeze starts in one corner, then successive cracks give way to falling shards. The delay alert splits two red panels diagonally. Sound accompanies only a deliberately opened preview and can be disabled. Motion is reduced when the operating system requests it.

## 서울 행사 이동 시연

[서울 Builder Day 이동 시연](https://parking-ocr-departure-desk-builderday.nirvana-sangsara.workers.dev/?demo=seoul)은 [Luma 행사 공지](https://luma.com/supabase-builder-day-seoul)의 공개 행사와 AB180 주소를 사용합니다. 선릉역 10번 출구부터 테헤란로 419, 20층 AB180까지 단계별로 확인할 수 있습니다. 위치 조회·교통 시간·공식 체크인은 연결하지 않았습니다. 도보 방향과 건물 안에서는 실제 표지와 안내를 우선하세요.

## What Supabase does
The public combined preview calls a read-only Postgres function for each sample departure time. It neither creates an anonymous account nor reads or writes any trip records. Private sample journey storage and cross-tab updates still require sign-in.

Postgres holds each journey and calculates departure as event start minus transit time and check-in buffer. Supabase Auth signs in the demo account with email and password; RLS limits each journey to the authenticated owner. Anonymous sign-ins are disabled. Realtime syncs status and revised departure between tabs of that session.

## Scope

The three personal example events are fictional. The combined preview also has a replay of the publicly announced Seoul event destination; its travel times are examples. No actual Luma feed, calendar writes, GPS, traffic API, native push or background navigation is enabled. The alert is a web preview, not a scheduled iOS notification. No personal records, credentials or existing company code were used.

## Setup

Create a dedicated Supabase project. Apply the SQL in `supabase/migrations/` and leave anonymous sign-ins disabled. For live testing, provision your own confirmed QA user in the dashboard; no account is created by the public preview. Copy `.env.example` to `.env.local` and use the project's HTTPS URL and **publishable** key, never a secret or service-role key.

```sh
npm ci
npm test
npm run dev
npm run build
```

The full-screen alert contains no action card: large title text sits directly over the animated scene. The headline glyphs are a self-hosted [Black Han Sans](https://github.com/google/fonts/tree/main/ofl/blackhansans) web subset. The authors' license is included in `public/fonts/black-han-sans-OFL.txt`.

## Alert themes

Pick Cinema, Horror, Thriller, Comic, or Romance and open the “곧 출발 알림” preview. The selection stays in this browser. The Romance animation scatters petals on a horizontal swipe or deliberate mouse gesture. In a mobile browser that supports permissioned DeviceMotion, enable the device gesture explicitly; it is only handled while an alert is visible. The Close button and reduced-motion setting still work. A Mac desktop browser is not assumed to expose built-in hardware motion.

### 다음 버전 구상

맥북이나 휴대폰을 살짝 움직이면 화면 위 벚꽃이 바람에 쓸려가거나 얼음이 깨지면서 알림이 닫히게 하고 싶습니다. 출발하라는 작은 팝업을 더하는 대신, 지금 떠나야 한다는 걸 한 장면으로 기억하게 하는 게 목표입니다. 맥북 기기 동작 연동은 아직 구현하지 않았고, 휴대폰 센서 입력은 브라우저 지원과 권한이 필요하며 아이폰 실기기 검증을 남겨두었습니다.
