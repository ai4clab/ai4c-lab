# AI4C Lab Website

AI for Construction Laboratory 홈페이지 — Next.js 16 + Notion API

## 🚀 빠른 시작

### 1. 패키지 설치
```bash
npm install
```

### 2. 환경 변수 설정
`.env.local.example`을 복사해서 `.env.local` 파일 생성:
```bash
cp .env.local.example .env.local
```
그 다음 `.env.local`에 실제 값 입력:
```env
NOTION_TOKEN=secret_xxx...
NOTION_MEMBERS_DB_ID=32자리ID
NOTION_PUBLICATIONS_DB_ID=32자리ID
NOTION_NEWS_DB_ID=32자리ID
NOTION_PROJECTS_DB_ID=32자리ID
```

### 3. 개발 서버 실행
```bash
npm run dev
```
→ http://localhost:3000

---

## 📁 Notion DB 구조

| DB 이름 | 필드 |
|---------|------|
| ai4c-members | name, image, course(Select), period, email, order(Number), active(Checkbox) |
| ai4c-publications | title, authors, journal(Select), date, url, citations(Number) |
| ai4c-projects | title, description, period, status(Select), thumbnail, tags(Multi-select) |
| ai4c-news | title, date, category(Select), content, link |

---

## ☁️ Vercel 배포

1. GitHub에 프로젝트 push
2. [vercel.com](https://vercel.com) → "Add New Project" → GitHub 레포 선택
3. Environment Variables에 `.env.local` 값들 모두 입력
4. Deploy 클릭

→ 자동으로 `your-project.vercel.app` 도메인 생성됨

---

## ✏️ 콘텐츠 수정 방법

| 항목 | 방법 |
|------|------|
| 멤버 추가 | Notion `ai4c-members` DB에 행 추가 |
| 논문 추가 | Notion `ai4c-publications` DB에 행 추가 |
| 프로젝트 추가 | Notion `ai4c-projects` DB에 행 추가 |
| 뉴스 게시 | Notion `ai4c-news` DB에 행 추가 |

수정 후 최대 60초 내에 웹사이트에 자동 반영됩니다 (ISR).

---

## 🔄 Google Scholar 자동 동기화 (GitHub Actions)

Google Scholar 변동사항을 Notion `ai4c-publications` DB로 자동 반영하도록 설정할 수 있습니다.

### 포함된 파일
- `.github/workflows/sync-scholar-publications.yml`
- `scripts/sync-scholar-publications.js`

### 동작 방식
1. 스케줄(12시간마다) 또는 수동 실행으로 GitHub Actions 실행
2. Scholar 프로필에서 논문 목록 파싱
3. Notion Publications DB에 신규 논문 생성 + 기존 논문(citations/date/url 등) 갱신

### GitHub Secrets 설정
레포지토리 `Settings > Secrets and variables > Actions`에 아래 시크릿 추가:

- `NOTION_TOKEN`
- `NOTION_PUBLICATIONS_DB_ID`
- `SCHOLAR_USER_ID` (예: `egT87vMAAAAJ`)
- `SERPAPI_API_KEY` (권장, GitHub Actions에서 Scholar 403 차단 회피용)

실패 시 메일 알림까지 받으려면 아래 시크릿도 추가:

- `SMTP_SERVER` (예: `smtp.gmail.com`)
- `SMTP_PORT` (예: `465`)
- `SMTP_USERNAME` (발송 계정)
- `SMTP_PASSWORD` (앱 비밀번호 또는 SMTP 비밀번호)
- `ALERT_EMAIL_FROM` (예: `ai4c-bot@yourdomain.com`)
- `ALERT_EMAIL_TO` (알림 수신 메일)

> 참고: `SERPAPI_API_KEY` 없이 GitHub Actions에서 직접 Scholar 스크래핑을 시도하면 403이 발생할 수 있습니다.

### 수동 로컬 실행
```bash
npm run sync:scholar
```

---

## 📊 Google Analytics 4 (방문 통계)

모든 페이지 조회, 페이지별 체류 시간, 스크롤 깊이, 모든 링크·버튼 클릭, 논문 검색 등을 GA4에 기록합니다.
측정 ID가 없으면 아무것도 수집하지 않습니다.

### 설정
1. [analytics.google.com](https://analytics.google.com)에서 GA4 속성 생성 → **관리 > 데이터 스트림 > 웹** 추가 → 측정 ID(`G-XXXXXXXXXX`) 복사
2. Vercel 환경 변수(및 로컬 `.env.local`)에 `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX` 추가 후 재배포
3. **중요 — 중복 집계 방지**: 데이터 스트림 > 향상된 측정 > 톱니바퀴 > 페이지 조회 > 고급 설정에서
   **"브라우저 기록 이벤트 기반 페이지 변경" 체크 해제** (페이지 조회는 사이트 코드가 직접 보냅니다)
4. 아래 이벤트 매개변수를 보고서에서 쓰려면 **관리 > 맞춤 정의 > 맞춤 측정기준 만들기**(범위: 이벤트)로 등록:
   `element_label`, `element_type`, `link_type`, `link_url`, `page_section`, `selected_value`, `percent_scrolled`, `method`, `reason`
   그리고 맞춤 측정항목(단위: 초)으로 `engagement_seconds` 등록
5. (선택) `contact_click`, `search`를 **관리 > 주요 이벤트**로 표시하면 문의·검색 전환을 따로 볼 수 있습니다

테스트할 때는 `NEXT_PUBLIC_GA_DEBUG=true`로 두고 GA4 **관리 > DebugView**에서 실시간 확인하세요.

### 수집 이벤트
| 이벤트 | 시점 | 주요 매개변수 |
|--------|------|---------------|
| `page_view` | 모든 페이지 진입(클라이언트 이동 포함, 뉴스 `?page=` 포함) | `page_path`, `page_location`, `page_title` |
| `page_time` | 페이지를 떠나거나 탭을 숨길 때, 그동안 **화면에 보인 시간** | `page_path`, `engagement_seconds`, `reason`(navigate/hidden/leave) |
| `scroll_depth` | 페이지별 25·50·75·100% 도달 시 1회씩 | `page_path`, `percent_scrolled` |
| `ui_click` | 모든 링크·버튼·탭 클릭(메뉴, CTA, 카드, 페이지 번호, 필터 해제, 언어 탭 등) | `element_label`, `element_type`, `link_type`(internal/outbound/email/phone), `link_url`, `page_section` |
| `contact_click` | 메일·전화 링크 클릭 | `method`, `element_label`, `page_section` |
| `ui_change` | 선택 상자 변경(논문 연도) | `element_label`, `selected_value` |
| `search` | 논문 검색(입력이 1.2초 멈췄을 때) | `search_term`, `results_count` |
| `page_not_found` | 404 페이지 노출 | `page_path`, `page_referrer` |
| `exception` | 페이지 렌더 오류 | `description` |

- 페이지별 총 체류 시간 = `page_time`의 `engagement_seconds` 합계. GA4 기본 보고서의 "평균 참여 시간"도 함께 사용할 수 있습니다.
- 개인정보 보호: 이메일 주소는 전송하지 않으며(`[email]`로 가림), 메일 링크는 `link_type=email`로만 기록합니다.
- 새 버튼·링크를 추가하면 코드 수정 없이 자동으로 수집됩니다. 이름을 직접 지정하려면 `data-analytics-label="..."`,
  영역 이름은 `data-analytics-section="..."`, 수집 제외는 `data-analytics-ignore` 속성을 쓰세요. (구현: `components/Analytics.tsx`, `lib/analytics.ts`)

---

## 🕵️ 히든 워드 게임

주소는 `app/edg33m5bmpd2/_lib/rules.ts`의 `BASE_PATH`입니다 (메뉴·검색에 나오지 않음, 2~6명). 방은 하나뿐이고, 첫 화면에서 참가자(이름만 입력)와 중계 스크린(`/screen`, 비밀번호 없음)을 고릅니다. 중계 스크린은 공개 정보(`PublicState`)만 받습니다. 워크숍 투자 게임과 별개이며 같은 Redis(`KV_REST_API_URL`, `KV_REST_API_TOKEN`)만 함께 씁니다.

- 숨길 단어: `app/edg33m5bmpd2/_lib/words.ts` (한 줄이 한 분야). 단어를 추가하면 `scripts/hidden-word-data.py`로 유사도 사전을 다시 만드세요.
- 시간·횟수·점수: `app/edg33m5bmpd2/_lib/rules.ts`
- 유사도 데이터: ConceptNet Numberbatch 19.08 (CC BY-SA 4.0)

---

## 🎨 디자인 커스터마이징

- 색상: `app/globals.css`의 CSS 변수 수정
- 연구실 정보: `app/page.tsx`의 `researchAreas` 배열 수정
- 연락처: `app/page.tsx` 하단 이메일 주소 수정
