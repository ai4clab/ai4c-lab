# AI4C Lab 웹사이트 PRD (Product Requirements Document)

| 항목 | 내용 |
|------|------|
| 제품명 | 한양대학교 건설인공지능연구실(AI4C Lab) 홈페이지 |
| 운영 도메인 | https://ai4c.hanyang.ac.kr |
| 문서 성격 | 현행 구현 기준 역정리(As-Is) PRD — 현재 코드에 구현된 페이지·기능을 빠짐없이 기술 |
| 기준 시점 | 2026-12-11, `main` 브랜치 (커밋 `720b08a`) |
| 기술 스택 | Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS 3 · Notion API · sharp |

---

## 1. 개요

### 1.1 목적
AI4C Lab(AI for Construction Laboratory, 한양대학교 건축공학부)의 연구 분야, 구성원, 지도교수, 논문, 연구 프로젝트, 소식을 외부(예비 대학원생, 공동연구자, 산업계)에 소개하는 공식 웹사이트.

### 1.2 핵심 원칙
- **비개발자 콘텐츠 운영**: 모든 동적 콘텐츠(멤버·논문·프로젝트·뉴스)는 Notion 데이터베이스에서 관리하며, 코드 배포 없이 최대 60초 내 반영(ISR).
- **논문 자동화**: Google Scholar의 논문/인용 수를 GitHub Actions로 Notion에 주기적으로 동기화.
- **장애 내성**: Notion 장애 시에도 홈페이지는 렌더링되며(장식 요소는 생략), 그 외 페이지는 공통 에러 화면으로 처리.
- **성능·접근성**: 이미지 프록시/리사이즈·캐시, 폰트 로컬 번들, 키보드 포커스·스크린리더 라벨, `prefers-reduced-motion` 존중.

### 1.3 대상 사용자
| 사용자 | 주요 니즈 |
|--------|-----------|
| 예비 대학원생/인턴 | 연구 분야, 교수 소개, 구성원, 연락처 확인 |
| 공동연구자·산업계 | 논문 실적(논문 수·인용·h-index), 진행 프로젝트 확인 |
| 연구실 구성원(운영자) | Notion에서 콘텐츠 추가·수정 |

---

## 2. 정보 구조 (사이트맵)

| 경로 | 페이지 | 데이터 소스 | 렌더링 |
|------|--------|-------------|--------|
| `/` | 홈 | Notion(News, Publications) + 정적 | ISR 60s, 섹션별 Suspense 스트리밍 |
| `/professor` | 지도교수 소개 | Notion(Members) + 정적 텍스트 | ISR 60s |
| `/members` | 연구실 구성원 | Notion(Members) | ISR 60s |
| `/publications` | 논문 목록 | Notion(Publications) | ISR 60s + 클라이언트 필터 |
| `/publications?q=&topic=&year=` | 논문 필터 상태(공유 가능 URL) | 〃 | 〃 |
| `/projects` | 연구 프로젝트 | Notion(Projects) | ISR 60s |
| `/news` | 뉴스 목록 | Notion(News) | ISR 60s + 클라이언트 페이지네이션 |
| `/news?page=N` | 뉴스 목록 N페이지 | 〃 | 〃 |
| `/news/[id]` | 뉴스 상세 | Notion(News) | ISR 60s |
| `/api/notion-image` | Notion 이미지 프록시(API) | Notion 파일 | Node 런타임 |
| (전역) 404 | Page Not Found | — | 정적 |
| (전역) Error | 오류 화면 | — | 클라이언트 |

---

## 3. 공통 레이아웃 및 컴포넌트

### 3.1 상단 내비게이션 (`components/Nav.tsx`)
- **고정 헤더**: 화면 상단에 sticky, 높이 56px(`--nav-height`), 하단 보더.
- **로고**: `logo3.svg`, 클릭 시 홈 이동.
- **메뉴 항목(순서)**: Home · Professor · Members · Publications · Projects · News.
- **활성 메뉴 표시**: 현재 경로(하위 경로 포함, 예: `/news/[id]` → News)에 굵은 글씨·강조색, `aria-current="page"`.
- **모바일(<768px) 햄버거 메뉴**:
  - 토글 버튼(3선 → X 애니메이션), `aria-expanded`/`aria-controls`.
  - 라우트 변경 시 자동 닫힘(브라우저 앞/뒤 이동 포함).
  - `Esc` 키로 닫고 토글 버튼으로 포커스 복귀.
  - 헤더 바깥 클릭 시 닫힘.

### 3.2 푸터 (`app/layout.tsx`)
- 푸터 로고 + "AI4C Lab" + "한양대학교 건축공학부 건설인공지능연구실".
- 주소: 서울특별시 성동구 왕십리로 222 한양대학교 과학기술관 608-2.
- **지도 보기** 링크: 네이버 지도("한양대학교 과학기술관" 검색), 새 창.
- **전화**: 02-2220-0327 (`tel:` 링크).
- 저작권 표기(현재 연도 자동) · "이메일 무단수집거부".

### 3.3 메타데이터 / SEO
- 기본 제목 "한양대학교 AI4C Lab", 하위 페이지 제목 템플릿 `%s | AI4C Lab`.
- 설명 "AI for Construction Laboratory", `lang="ko"`.
- 파비콘/애플 아이콘: `logo4.png`.
- Open Graph(사이트명 "한양대학교 건설인공지능연구실", 1200×630 `og-image.png`), Twitter `summary_large_image`.
- 뉴스 상세는 글별 제목·요약(120자) OG/Twitter 메타 자동 생성.

### 3.4 공용 컴포넌트
| 컴포넌트 | 기능 |
|----------|------|
| `MailButton` | 긴 이메일 주소 대신 "메일" 버튼 표시, `mailto:` 링크, 툴팁에 주소, 접근성 라벨 "OOO에게 메일 보내기" |
| `StaticImage` | `/public`의 WebP를 사전 생성된 2종 크기(`name.webp` / `name-sm.webp`, 800px)로 선택 제공 — Next 이미지 최적화 서버를 거치지 않음 |
| `HeroSlideshow` | 홈 히어로 이미지 슬라이드쇼(§4.1) |

### 3.5 디자인 시스템
- **색상 토큰**(`app/globals.css` CSS 변수 단일 소스 → Tailwind 연동): ink, paper, accent(#111), highlight(#1573c0), muted, border, surface, chip(네이비 #0b2f55) 등.
- **폰트**(npm 로컬 번들, 외부 요청 없음): Barlow Condensed(디스플레이), Noto Sans KR(본문), Pretendard(이름·제목).
- **칩(.chip)**: 각진 네이비 박스+흰 글씨 — 히어로 키워드, 연구 관심사, 토픽 필터, Under Review 배지에 공통 사용.
- 한국어 단어 단위 줄바꿈(`word-break: keep-all`), 커스텀 스크롤바/선택색, `:focus-visible` 포커스 링.
- 페이지 진입 `fade-up` 애니메이션.

---

## 4. 페이지별 요구사항

### 4.1 홈 (`/`)

#### 4.1.1 히어로 섹션
- 상단 문구: "Hanyang University · Architectural Engineering" (모바일에서 한 줄 유지되도록 폰트 크기 자동 축소).
- 타이틀: "AI for **Construction** Laboratory".
- 소개 문구(국문) + 키워드 칩 4종: Deep Learning, Sensing Technology, Robotics, Generative AI.
- CTA 버튼: **Our Research →** (`/publications`), **Meet the Team** (`/members`).
- 배경: 60px 그리드 패턴(우측으로 페이드).
- **이미지 슬라이드쇼**:
  - 이미지 12장(`/src/landing-img/1~12.webp`), 10초 간격, 1.8초 크로스페이드.
  - 시작 이미지는 서버에서 무작위 선택(ISR 재생성마다 변경) → 첫 이미지 preload.
  - 현재 이미지와 다음 이미지만 마운트(12장 일괄 다운로드 방지).
  - `prefers-reduced-motion` 사용자는 첫 이미지 고정.
  - 데스크톱: 우측 영역에 그라디언트 마스크로 배치. 모바일: 타이틀 뒤 배경(50% 어둡게) 으로 표시.

#### 4.1.2 News 섹션
- 최신 뉴스 2건 카드(썸네일 38% + 제목 2줄·요약 4줄 말줄임), 클릭 시 상세로 이동.
- "더보기 +" → `/news`.
- 로딩 중 동일 크기 스켈레톤 표시(레이아웃 점프 방지).
- Notion 오류 또는 뉴스 0건이면 섹션 자체 숨김.

#### 4.1.3 Research Domains 섹션
- 연구 분야 카드 4종(이미지·아이콘·제목·설명):
  | ID | 제목 | 설명 요지 |
  |----|------|-----------|
  | sensing | Sensing Technologies | 컴퓨터비전·웨어러블 센서 기반 작업자 모니터링/안전/생산성/건강 |
  | arvr | AR/VR Technologies | 몰입형 VR 교육, AR 보조 작업, 설계 협업·안전 인식 |
  | exoskeleton | Exoskeleton Systems | 근골격계 질환 저감용 능동/수동 웨어러블 로봇 |
  | bim | Generative AI with BIM | AI 기반 개념설계 생성, BIM 데이터 토큰화 |
- **분야별 통계**: 논문 제목을 분야별 정규식(`lib/researchTopics.ts`)으로 매칭하여 **Papers 수 / Citations 합계** 표시. 매칭 0건 또는 Notion 오류 시 통계만 생략.
- 카드 클릭 → `/publications?topic=<id>` (해당 분야 논문 필터 적용 상태).

#### 4.1.4 Get in Touch 섹션
- 공동 연구·연구실 합류 안내 문구 + **메일 보내기** 버튼(`mailto:junoseo@hanyang.ac.kr`).

### 4.2 지도교수 (`/professor`)
- **프로필 카드**: 사진(Notion Members의 Professor 행, 4:5 비율; 없으면 이니셜), Affiliation, Mail(`mailto`), Tel, Google Scholar 프로필 링크(새 창).
- **교수 데이터 결정 로직**: Members DB에서 `course = Professor` → 없으면 이름에 "seo" 포함 → 없으면 기본값(이름 "JoonOh Seo", 이메일 junoseo@hanyang.ac.kr, 직위 "Associate Professor").
- **이름 표시**: "한글 / English" 형식을 분리해 한글 이름(크게) + 영문 이름(작게).
- **직위/기간**: Notion `period` 값.
- **Biography 탭**: 한국어 / English 탭 전환(ARIA tablist/tab/tabpanel, 기본 한국어). 3개 문단 정적 텍스트.
- **Research Interests**: 칩 8개(Computer Vision & Sensing, AR/VR for Construction Training, Wearable Robotics & Exoskeletons, Generative AI with BIM, Construction Worker Safety, Deep Learning for Activity Recognition, Situation Awareness & Hazard Recognition, Digital Twin Technologies).
- **Education**: 학력 4건(U. Michigan Ph.D./M.S., 서울대 M.S./B.S.) 정적 표시.

### 4.3 구성원 (`/members`)
- **현재 구성원**(`active = true`)을 과정별 그룹으로 표시, 그룹 순서: Faculty → Ph.D. Course → M.Sc. Course → Undergraduate Internship → 기타.
- 과정 값 정규화: `professor/faculty`, `phd/ph.d./ph.d. course`, `master/m.sc./msc…`, `undergraduate…` 등 다양한 표기를 표준 그룹으로 매핑.
- 그룹 헤더에 인원 수 배지.
- 그룹 내 정렬: Notion `order` 오름차순.
- **멤버 카드**: 원형 사진(없으면 이니셜), 한글/영문 이름 분리, 과정 라벨, 기간, 이메일 있으면 `MailButton`. 반응형 2/3/4열.
- **교수 카드만** 호버 효과 및 카드 전체 클릭 시 `/professor` 이동(메일 버튼은 독립 클릭 가능).
- **Alumni**(`active = false`): 하단 별도 섹션, 이름(한/영)·기간만 간략 카드(2/4/6열).

### 4.4 논문 (`/publications`)

#### 4.4.1 헤더 KPI
- **Papers**(총 논문 수), **Citations**(인용 합계), **H-Index**(전체 인용 수로 계산).
- 카운트업 애니메이션(1.2초, 앞 1/3 구간에 90% 도달 후 천천히 수렴), reduced-motion 시 즉시 표시.

#### 4.4.2 검색·필터
- **텍스트 검색**: 제목·저자·저널 대상, 공백 구분 다중 단어 AND 매칭, 대소문자 무시.
- **연도 선택**: "전체 연도" + 존재하는 모든 연도(및 Under Review) 옵션, 옵션마다 건수 표기.
- **토픽 필터**: 홈 Research Domains 카드에서 `?topic=` 으로만 진입, 칩으로 표시되며 X 버튼으로 해제.
- **결과 카운트**: "N papers" 또는 필터 시 "M / N papers" (`aria-live`).
- **필터 초기화** 버튼(필터 적용 시에만 노출).
- **URL 동기화**: `q`, `topic`, `year`를 250ms 디바운스로 URL에 반영(`router.replace`, 스크롤 유지) → 새로고침/공유 시 복원.
- 결과 없음: "조건에 맞는 논문이 없습니다."

#### 4.4.3 목록
- 연도별 그룹(최신순), 날짜 없는 논문은 **Under Review** 그룹으로 최상단.
- 그룹 헤더는 스크롤 시 내비 아래 sticky, 그룹별 건수 표시.
- 그룹 내 정렬: 날짜 내림차순 → 제목 오름차순.
- **논문 행**: 제목(URL 있으면 새 창 링크 ↗), Under Review 칩, 저자, 저널명, 연도, 인용 수(>0일 때 우측 "N cited"). 호버 배경 하이라이트.
- 논문 0건: "등록된 논문이 없습니다."

### 4.5 프로젝트 (`/projects`)
- 헤더에 "N ongoing · M completed" 카운트.
- **Ongoing Research**(상태가 "ongoing"인 항목, 표기 변형 허용) / **Completed Projects**(그 외) 2개 섹션. Ongoing 헤더에 깜빡이는 점 표시.
- 정렬: `period` 시작 연월(예: "2024.03 – 2026.02" → 202403) 내림차순, 파싱 불가 항목은 뒤로·제목순.
- **프로젝트 카드**: 16:9 썸네일(비율 유지 contain; 없으면 ◈ 플레이스홀더), 상태 배지("진행 중"/"완료"), 제목, 기간, 설명(줄바꿈 유지), 태그 목록. 반응형 1/2/3열.
- 0건: "등록된 프로젝트가 없습니다."

### 4.6 뉴스 목록 (`/news`)
- 헤더에 총 건수("N items").
- 목록: 번호(가장 오래된 글 기준 번호 → 새 글 추가에도 번호 불변), 카테고리 배지, 제목, 날짜(YYYY.MM.DD). 모바일은 번호 숨김·제목 2줄.
- **페이지네이션**: 페이지당 20건, `?page=N`, 이전/다음 및 번호 버튼, 범위 밖 페이지 값은 보정. 1페이지는 `/news`.
- 클라이언트에는 목록용 필드(id, 제목, 날짜, 카테고리)만 전달(본문 제외).
- 0건: "등록된 소식이 없습니다."

### 4.7 뉴스 상세 (`/news/[id]`)
- "← Back to News" 링크.
- 카테고리(없으면 "Updates"), 제목, 날짜, 본문(줄바꿈 기준 문단 분리; 비어 있으면 "내용이 없습니다.").
- 외부 링크 있으면 **원문 보기 ↗** 버튼(새 창).
- **이미지 다수 지원**: 이미지가 있으면 2단 레이아웃(좌: 이미지 세로 나열, 원본 비율·최대 1600px / 우: 본문, 데스크톱에서 sticky). 모바일은 본문 먼저. 첫 이미지 eager, 나머지 lazy 로딩.
- **이전 글 / 다음 글** 내비게이션(날짜순 기준).
- 존재하지 않는 id → 404.
- 글별 SEO 메타(§3.3).

### 4.8 오류 / 404
- **404**: "Page Not Found" + 안내 문구, [홈으로], [뉴스 보기] 버튼.
- **Error**(렌더 실패, 예: Notion API 불가): "Something went wrong" + [다시 시도](reset), [홈으로] 버튼, 콘솔 에러 로깅.

---

## 5. 백엔드 / 데이터

### 5.1 Notion 데이터베이스 스키마
| DB (환경변수) | 필드 | 사용처 |
|---------------|------|--------|
| Members (`NOTION_MEMBERS_DB_ID`) | name(Title, "한글 / English"), image(Files), course(Select), period(Text), email(Email), order(Number), active(Checkbox) | 구성원, 교수 |
| Publications (`NOTION_PUBLICATIONS_DB_ID`) | title(Title), authors(Text), journal(Select 또는 Text), date(Date), url(URL), citations(Number) | 논문, 홈 통계 |
| Projects (`NOTION_PROJECTS_DB_ID`) | title(Title), description(Text), period(Text), status(Select), thumbnail(Files), tags(Multi-select) | 프로젝트 |
| News (`NOTION_NEWS_DB_ID`) | title(Title), date(Date), category(Select), content(Text), link(URL), image(Files, 다중) | 홈, 뉴스 |

### 5.2 데이터 조회 (`lib/notion.ts`)
- 100건 제한을 넘기도록 커서 기반 **전체 페이지 조회**.
- 서식 변경으로 분할된 Rich Text 세그먼트를 모두 이어 붙여 전체 텍스트 확보.
- React `cache`로 한 렌더 내 중복 호출 제거(예: `generateMetadata` + 페이지).
- 기본 정렬: Members `order`↑, Publications `date`↓, Projects `title`↑(페이지에서 재정렬), News `date`↓.

### 5.3 Notion 이미지 프록시 (`GET /api/notion-image`)
- **문제**: Notion 업로드 파일은 약 1시간 만료되는 서명 URL이며 매 조회마다 변경 → 캐시 불가.
- **해결**: 페이지에는 고정 경로 `/api/notion-image?db=&page=&prop=&i=&v=&w=&h=&fit=` 를 출력.
  - `v` = 행의 `last_edited_time`(36진수) → 이미지 교체 시 URL 변경.
- **파라미터 검증**: `db/prop` 화이트리스트(members.image, projects.thumbnail, news.image), page ID 형식, v 형식 → 위반 시 400.
- 범위 제한: i 0–49, w 64–2000, h 0(비율 유지) 또는 64–2000, fit = cover | contain | inside.
- **처리**: 서명 URL 조회(DB 단위 목록 메모리 캐시 30분, 동시 요청 공유) → 다운로드 실패 시 해당 페이지 직접 재조회(DB 소속 검증 포함) → sharp로 EXIF 회전·리사이즈 → WebP(q80).
- **캐시**: 결과를 서버 캐시 7일, 응답 헤더 `v` 있으면 1년 immutable.
- 오류 응답: 이미지 없음 404, 업스트림 실패 502. HTTPS URL만 허용.
- 사용 크기: 멤버 480×480 cover, 교수 800×1000 cover, 홈 뉴스 480×400 cover, 프로젝트 1200 inside, 뉴스 상세 1600 inside.

### 5.4 정적 자산 캐시 (`next.config.js`)
- `/src/*` 정적 파일: `max-age=86400, stale-while-revalidate=604800`.
- `next/image` 원격 허용 호스트: Notion S3, `*.notion.so`.

---

## 6. 자동화: Google Scholar → Notion 동기화

| 항목 | 내용 |
|------|------|
| 실행 | GitHub Actions `Sync Scholar Publications` — 매주 일요일 00:00 UTC(`cron: 0 0 * * 0`) + 수동 실행(`workflow_dispatch`); 로컬 `npm run sync:scholar` |
| 수집 경로 | `SERPAPI_API_KEY` 있으면 SerpAPI(google_scholar_author), 없으면 Scholar 프로필 HTML 직접 파싱(Actions에서는 403 가능성 안내) |
| 수집 항목 | 제목, 저자, 저널, 연도, 인용 수, URL(Scholar 검색 링크) |
| 페이징 | 20건 단위, 최대 25페이지(`SCHOLAR_MAX_PAGES`), 정규화된 제목으로 중복 제거 |
| 반영 규칙 | 제목(소문자·공백 정규화) 매칭 → 없으면 **생성**, 값이 다르면 **갱신**(저자·저널·날짜(연도-01-01)·URL·인용), 같으면 **건너뜀** |
| 스키마 적응 | journal 필드가 Select/Text 중 무엇인지 DB 스키마 조회 후 맞춰 기록 |
| 안전장치 | 수집 0건이면 중단(오류), 결과 요약(JSON: scholarCount/created/updated/skipped) 출력 |
| 실패 알림 | 실패 시 SMTP 메일 발송(저장소·브랜치·실행 URL 포함) |
| 시크릿 | NOTION_TOKEN, NOTION_PUBLICATIONS_DB_ID, SCHOLAR_USER_ID, SERPAPI_API_KEY, SMTP_SERVER/PORT/USERNAME/PASSWORD, ALERT_EMAIL_FROM/TO |

---

## 6A. 방문 통계: Google Analytics 4

| 항목 | 내용 |
|------|------|
| 활성화 | 환경변수 `NEXT_PUBLIC_GA_MEASUREMENT_ID` 설정 시에만 gtag.js 로드·수집 |
| 페이지 조회 | 라우트 변경마다 `page_view` 직접 전송(논문 필터 쿼리 `q/topic/year` 변경은 제외) |
| 체류 시간 | `page_time` — 탭이 보이는 시간만 누적, 이동/숨김/종료 시 전송 |
| 스크롤 | `scroll_depth` — 25/50/75/100% |
| 상호작용 | 문서 단위 위임으로 모든 링크·버튼·탭 클릭(`ui_click`), 선택 상자 변경(`ui_change`), 메일·전화(`contact_click`) |
| 검색 | 논문 검색어 `search` (결과 수 포함) |
| 오류 | 404(`page_not_found`), 렌더 오류(`exception`) |
| 개인정보 | 이메일 주소 마스킹, mailto 주소 미전송 |
| 홈 영역 구분 | `data-analytics-section`: home-hero, home-news, home-research, home-contact |

설정·이벤트 상세는 README의 "Google Analytics 4" 절 참조.

---

## 7. 비기능 요구사항

| 구분 | 요구사항(현행) |
|------|----------------|
| 콘텐츠 반영 | 모든 페이지 ISR `revalidate = 60` → Notion 수정 후 최대 60초 내 반영 |
| 성능 | 히어로 첫 이미지 preload, 슬라이드 지연 마운트, 사전 생성 2종 WebP, 이미지 프록시 리사이즈·장기 캐시, 폰트 unicode-range 분할 로컬 번들, 뉴스 목록 페이로드 최소화 |
| 가용성 | 홈 News/통계는 Notion 실패 시 생략, 타 페이지는 Error 바운더리 |
| 접근성 | 시맨틱 랜드마크(`nav aria-label="주 메뉴"`, `address`), `aria-current`, 탭 ARIA, `sr-only` 보조 텍스트("(새 창)" 등), 장식 이미지 `aria-hidden`, `:focus-visible`, reduced-motion 대응 |
| 반응형 | 768px(md) 기준 모바일/데스크톱 분기, 카드 그리드 단계별 열 수 |
| 보안 | Notion 토큰은 서버 환경변수로만 사용, 이미지 프록시 입력 화이트리스트·DB 소속 검증, HTTPS 다운로드만 허용, 외부 링크 `noopener noreferrer` |
| 배포 | Vercel, 환경변수 5종(NOTION_TOKEN + DB ID 4개) + 선택: GA 측정 ID |

---

## 8. 정적(하드코딩) 콘텐츠 목록 — 수정 시 코드 변경 필요

| 콘텐츠 | 위치 |
|--------|------|
| 히어로 문구·키워드 칩, Research Domains 설명/이미지, Get in Touch 이메일 | `app/page.tsx` |
| 연구 분야 제목 및 논문 매칭 정규식 | `lib/researchTopics.ts` |
| 교수 Biography(국/영), Research Interests, Education, 전화, Scholar 링크 | `app/professor/page.tsx` |
| 과정 그룹 순서·라벨 | `app/members/page.tsx` |
| 메뉴 구성 | `components/Nav.tsx` |
| 주소·전화·지도·SEO 메타 | `app/layout.tsx` |
| 히어로 이미지 수(12) | `lib/heroImages.ts` |
| 뉴스 페이지 크기(20) | `app/news/_components/NewsList.tsx` |

---

## 9. 확인된 불일치 및 개선 후보

1. **README 동기화 주기 불일치**: README는 "12시간마다"라고 안내하나 실제 워크플로는 **주 1회(일요일 00:00 UTC)**.
2. **README Notion 스키마 누락**: README의 `ai4c-news`에 `image` 필드가 빠져 있음(코드는 다중 이미지 사용). Members `email`은 Email 타입, journal은 Select/Text 모두 지원.
3. **연구 분야 분류의 한계**: 제목 정규식 매칭이라 한 논문이 여러 분야에 중복 집계되거나 누락될 수 있음.
4. **Scholar 동기화의 날짜 정밀도**: 연도만 수집되어 날짜가 `YYYY-01-01`로 저장 → 같은 연도 내 정렬은 제목순.
5. **다국어**: 콘텐츠가 국/영 혼용이며 언어 전환은 교수 Biography 탭에만 존재.
6. **사이트맵/robots 미구현**: `sitemap.xml`, `robots.txt` 생성 라우트 없음.
