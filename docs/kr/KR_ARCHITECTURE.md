<!-- 이 파일은 ../../ARCHITECTURE.md의 한글 번역본입니다. 원본이 바뀌면 이 파일도 함께 갱신하세요. -->

# Architecture

## 1. 프로젝트 개요

LibreChat Admin Panel은 [LibreChat](https://github.com/danny-avila/LibreChat) 배포를 위한 별도의 웹 기반 관리자 콘솔이다. 자체 DB를 갖지 않고, TanStack Start 서버 함수가 LibreChat의 Admin API(`/api/admin/*`)를 HTTP로 호출하는 **BFF(Backend-for-Frontend)** 로 동작한다 (`src/server/scopes/index.ts:1-6`, `src/server/users.ts:1-6`, `src/server/roles.ts:1-6`에 각 모듈이 "Calls the LibreChat Admin API... No direct DB access"라고 명시). 관리자는 이메일/비밀번호 또는 SSO(OpenID/Google/SAML)로 로그인한 뒤, librechat.yaml 스키마 기반의 설정 에디터, 역할/그룹 관리, 사용자 목록, 시스템 권한(capability) 부여 및 감사 로그를 하나의 UI에서 다룬다.

## 2. 기술 스택

- **언어**: TypeScript (strict, `verbatimModuleSyntax`)
- **프레임워크**: TanStack Start (React 19 + TanStack Router + TanStack React Query)
- **UI**: `@clickhouse/click-ui` 컴포넌트 라이브러리 + Tailwind CSS 4
- **빌드**: Vite 8 (`rolldownOptions`로 청크 분리), `@tanstack/router-plugin`으로 `routeTree.gen.ts` 자동 생성
- **런타임 서버**: Bun (`server.ts`가 `Bun.serve`로 정적 자산 서빙 + TanStack Start SSR 핸들러 위임)
- **인증/세션**: `iron-webcrypto`(세션 쿠키 암호화), 자체 쿠키 기반 세션(`admin-session`), LibreChat이 발급한 JWT를 세션에 보관
- **검증**: Zod (모든 서버 함수 입력 검증, `createServerFn().validator(...)`)
- **메트릭**: `prom-client` (`/metrics` Prometheus 엔드포인트)
- **i18n**: i18next + react-i18next
- **테스트**: Vitest(단위) + Playwright(e2e, a11y 포함)
- **린트/포맷**: ESLint(커스텀 플러그인 `eslint-plugin-click-ui` 포함), Prettier
- **외부 패키지**: `librechat-data-provider`, `@librechat/data-schemas`(Node-only 번들이므로 클라이언트 코드에서는 `@librechat/data-schemas/capabilities` 서브패스만 사용)

## 3. 디렉토리 구조

```
server.ts                  # Bun 프로덕션 서버: 정적 파일 서빙, 보안 헤더(CSP 등), /metrics, /health, SSR 위임
src/start.ts                # TanStack Start 인스턴스: CSRF 미들웨어, 세션 인지 fetch 등록
src/router.tsx               # 클라이언트 라우터 생성 (QueryClient + routeTree 연결)
src/routeTree.gen.ts          # 라우터 플러그인이 src/routes/* 로부터 자동 생성
src/routes/                  # 파일 기반 라우트
  __root.tsx                  # HTML 셸, 테마 스크립트, 전역 에러/404 컴포넌트
  _app.tsx                     # 인증 게이트 레이아웃 (beforeLoad/loader에서 세션·capability 검증)
  _app/{index,configuration,users,access,grants,help}.tsx
  login.tsx, auth/$provider/callback.tsx
src/server/                  # 서버 함수(BFF) 계층 — LibreChat Admin API 호출
  auth.ts, session.ts, capabilities.ts, users.ts, roles.ts, groups.ts,
  catalog.ts, endpoints.ts, langfuse.ts, logging.ts, metrics.ts, constants.ts
  config/                      # 설정 스키마/읽기/저장/가져오기 로직
  scopes/                      # 역할·그룹·사용자별 설정 오버라이드(프로필) 읽기
  utils/                        # api.ts(인증 fetch), session.ts, cookies.ts, oauth.ts, refresh.ts, tenant.ts, url.ts, validation.ts
src/components/              # 기능별 UI
  access/                       # 역할/그룹/멤버 관리
  configuration/                # 스키마 기반 설정 에디터 (가장 큰 모듈, fields/renderer/sections/review/meta/preview/wizard 하위 포함)
  grants/                       # 권한 부여 및 감사 로그
  users/                        # 사용자 목록
  dashboard/, help/, shared/    # 대시보드, 도움말, 공용 UI 컴포넌트
src/contexts/                 # React Context (설정 편집 상태, 스코프, 테마 등 교차 관심사 공유)
src/hooks/                    # 커스텀 훅 (config/ 하위에 설정 에디터 전용 훅 다수)
src/constants/                # 도메인 상수 (capabilities, scope, config, audit 등)
src/types/                    # 로컬 타입 정의 (바렐 re-export)
src/utils/                    # 순수 유틸리티 함수
src/locales/                  # i18next 초기화 및 번역 리소스
src/test/                     # 테스트 픽스처/셋업 헬퍼
e2e/                          # Playwright e2e + a11y 스펙
scripts/                      # 의존성 검사, import 정렬 등 저장소 관리 스크립트
```

## 4. 핵심 모듈/컴포넌트

### 서버 진입점
- `server.ts` — Bun 프로덕션 서버. 정적 자산 캐시 헤더, CSP(현재 report-only, `ADMIN_PANEL_CSP_ENFORCE=true`로 강제 가능), `/metrics`·`/health` 라우트, 나머지 요청은 TanStack Start 빌드 산출물(`dist/server/server.js`)의 `fetch` 핸들러로 위임.
- `src/start.ts` — `createStart`로 전역 서버 함수 미들웨어(CSRF)와 `sessionFetch`를 등록.

### 인증/세션 (`src/server/auth.ts`, `src/server/session.ts`, `src/server/utils/*`)
- `useAppSession` (`session.ts`) — `admin-session` 쿠키를 `iron-webcrypto`로 seal/unseal. 요청당 1회만 읽도록 `WeakMap<Request, Promise<SessionRecord>>`로 캐시.
- `adminLoginFn`, `adminVerify2FAFn`, `verifyAdminTokenFn`, `adminLogoutFn`, `ssoStartFn`, `oauthExchangeFn` (`auth.ts`) — LibreChat의 `/api/admin/login/local`, `/api/auth/2fa/verify-temp`, `/api/admin/verify`, SSO `/check` 및 `/api/admin/oauth/exchange` 라우트를 호출해 세션을 발급/검증/갱신.
- `apiFetch` (`utils/api.ts`) — 세션의 bearer 토큰을 자동 첨부, 만료 임박 시 선제 갱신, 401 시 1회 재시도하는 공용 fetch 래퍼. 모든 `/api/admin/*` 호출이 이를 거친다.

### 설정(Configuration) 모듈 — 가장 큰 기능 영역
- `src/server/config/schema.ts` — librechat-data-provider의 Zod `configSchema`를 순회해 UI가 렌더링할 `SchemaField[]` 트리로 변환(`buildSchemaTree`류 로직). 타입/제약/기본값/변형(variant) 정보를 추출.
- `src/server/config/save.ts` — **설정 쓰기의 단일 경로** (`applyConfigChanges`). 대상(base 또는 scope)의 저장된 오버라이드와 하위 레이어를 읽고 → 변경을 계획(`planConfigChanges`)하고 → 서버 기능(`changesBatch` 지원 여부)에 따라 원자적 배치(`applyBatch`) 또는 개별 필드 PATCH(`applyFieldWrites`)로 전송 → 실패 시 롤백(`compensate`) → 반영 여부를 재조회로 검증(`verifyTarget`/`verifyBatch`).
- `src/server/config/meta.ts`, `normalize.ts`, `base.ts`, `preview.ts`, `import.ts` — 서버 기능 계약(contract) 조회, AppService 키 정규화, base config 조회, 프리뷰, YAML import 처리.
- `src/components/configuration/ConfigPage.tsx` — 설정 탭 UI의 오케스트레이터. `useConfigTabs`, `useScopeSelection`, `useConfigBaseline`, `useConfigLayers`, `useConfigEdits`, `useConfigSave`, `useChangeReview` 등 다수의 훅을 조합해 탭/스코프/편집/리뷰/저장 상태를 하나로 묶는다.
- `src/hooks/config/*` — 설정 에디터 전용 로직을 기능별로 분리한 훅 묶음(baseline 로딩, 레이어 병합, 편집 diff, 저장, 가져오기, 스코프 선택 등).
- `src/components/configuration/sections/*` — endpoints/features/mcp/providers/specs/system/files 등 섹션별 전용 렌더러(복잡한 하위 폼, 드로어, 검증 포함).
- `src/components/configuration/fields/*` — 스키마의 각 필드 타입(Text, Number, Select, List, KeyValue, Secret 등)에 대응하는 범용 입력 컴포넌트.

### 접근 관리 (`src/server/roles.ts`, `groups.ts`, `src/components/access/*`)
- 역할(Role)·그룹(Group)의 CRUD 및 멤버십을 LibreChat Admin API(`/api/admin/roles`, `/api/admin/groups`)에 위임.

### 권한 부여/감사 로그 (`src/server/capabilities.ts`, `src/components/grants/*`)
- `requireCapability`, `requireAnyCapability`, `requireAllSectionCapabilities` — 모든 민감한 서버 함수가 호출하는 방어적 가드. `/api/admin/grants/effective`로 현재 사용자의 유효 capability를 조회해 검사(백엔드가 최종 권위, 이 가드는 불필요한 왕복을 막는 심층 방어).
- `getAuditLogPageFn`, `exportAuditLogServerFn` 등 — `/api/admin/audit-log` 조회·CSV 내보내기(스트리밍 패스스루).

### 라우팅/레이아웃 (`src/routes/*`)
- `__root.tsx` — HTML 셸, `ClickUIProvider` 테마, 전역 에러/404.
- `_app.tsx` — 모든 `/_app/*` 하위 라우트의 공통 게이트. `beforeLoad`에서 `verifyAdminTokenFn` 호출 → 실패 시 `/login`으로 redirect; `loader`에서 capability 조회 → `ACCESS_ADMIN` 미보유 시 `AccessDenied`.

## 5. 데이터 흐름

### 5-1. 요청 처리 경로 (일반 페이지 로드)
```
브라우저 → Bun 서버 (server.ts)
  └─ 정적 자산(assets/*) → 캐시 헤더 적용 후 즉시 응답
  └─ 그 외 경로 → observeRequest(메트릭 계측) → TanStack Start SSR 핸들러(handler.fetch)
       └─ 라우터가 __root.tsx → _app.tsx(beforeLoad/loader) → 각 라우트 컴포넌트 순으로 매칭
            └─ _app.tsx beforeLoad: verifyAdminTokenFn() 서버 함수 호출
                 └─ useAppSession()으로 세션 쿠키 복호화 → 토큰 유효성/유휴 타임아웃 검사
                      └─ 필요 시 LibreChat `/api/admin/verify` 호출, 만료 시 refreshAdminTokenDeduped
            └─ 인증 실패 → redirect('/login'); 성공 → loader에서 capabilitiesQueryOptions로 권한 조회
       └─ 응답에 no-cache 헤더(HTML) 및 보안 헤더(CSP 등) 추가 후 브라우저에 반환
```

### 5-2. 설정 저장 흐름 (`ConfigPage` → `applyConfigChangesFn`)
```
사용자가 필드 편집 (useConfigEdits가 pending diff 축적)
  → "Review changes" → ChangeReview 모달에서 변경 목록 확인
  → 저장 클릭 → useConfigSave → applyConfigChangesFn(서버 함수, POST)
       → applyConfigChanges(target, ops, expectedRevision)
            1. readConfigContract()로 서버 기능/제약 조회
            2. requireAnyCapability/requireAllSectionCapabilities로 권한 검사
            3. readWriteSnapshot: 대상(base/scope)의 저장된 오버라이드 + 하위 레이어 조회
            4. planConfigChanges: 변경을 set/reset/tombstone/upsertEntry 등으로 계획, 검증
            5. (changesBatch 지원 시) applyBatch: POST .../changes 원자적 배치, revision 충돌 시 conflict
               (미지원 시) applyFieldWrites: PATCH .../fields 순차 실행, 실패 시 compensate()로 롤백
            6. verifyTarget/verifyBatch: 쓰기 후 재조회하여 반영 안 된 항목을 skipped/reported로 보고
       ← ApplyConfigChangesResult (applied/failed/skipped/conflict 등)
  → React Query 캐시 무효화 및 UI 갱신 (성공/부분 실패/충돌에 따라 다른 배너 표시)
```

### 5-3. 로그인 흐름
```
/login → ssoProvidersFn (서버 함수, LibreChat `/api/config` + 각 SSO `/check` 라우트 조회)
  ├─ 로컬 로그인: adminLoginFn → POST /api/admin/login/local → (2FA 필요 시 adminVerify2FAFn) → useAppSession.update(토큰 저장)
  └─ SSO 로그인: ssoStartFn(PKCE 코드 생성, 세션에 verifier 저장) → LibreChat SSO 라우트로 리다이렉트
       → 콜백(/auth/$provider/callback) → oauthExchangeFn → POST /api/admin/oauth/exchange → 세션에 토큰 저장 → 원래 경로로 복귀
```

## 6. 주요 의존 관계

- **`src/routes/*` → `src/server/*`**: 라우트 로더/컴포넌트가 서버 함수(`createServerFn`)를 직접 호출하거나 `queryOptions`를 통해 React Query로 호출한다 (예: `_app.tsx` → `verifyAdminTokenFn`, `_app/configuration/index.tsx` → `configSchemaTreeOptions`/`baseConfigOptions`).
- **`src/server/*` → `src/server/utils/api.ts` (`apiFetch`)**: 거의 모든 서버 함수(`users.ts`, `roles.ts`, `groups.ts`, `config/save.ts` 등)가 `apiFetch`를 거쳐 LibreChat Admin API를 호출한다. `apiFetch`는 다시 `session.ts`(`useAppSession`)와 `utils/refresh.ts`(토큰 갱신)에 의존한다.
- **`src/server/config/save.ts` → `src/server/capabilities.ts`**: 쓰기 전 `requireAnyCapability`/`requireAllSectionCapabilities`로 권한 검사.
- **`src/server/config/save.ts` → `src/utils/*`**: 변경 계획(`planConfigChanges`), 경로 파싱(`parseKeyedPath`, `getValueAtPath` 등), 비밀값 마스킹(`stripSecretPreviewValues`) 등 순수 로직을 `@/utils`에서 가져와 사용.
- **`src/components/configuration/*` → `src/hooks/config/*` → `src/server/*`**: UI 컴포넌트는 직접 서버 함수를 부르지 않고 훅을 거치며, 훅은 서버 함수와 `@/contexts`(편집 상태 공유)를 조합한다.
- **클라이언트 코드 → `@librechat/data-schemas`**: 런타임 값은 번들 경계 문제로 반드시 서브패스(`@librechat/data-schemas/capabilities`)를 거치며, 메인 바렐은 `import type`에서만 사용(Node 전용 의존성이 Vite 클라이언트 빌드를 깨기 때문).
- **`src/types`, `src/constants`, `src/hooks`, `src/utils`, `src/components/shared`**: 전부 바렐(`index.ts`)로 export되며, 다른 레이어는 서브패스가 아닌 바렐만 import한다(`@/server/session`, `@/server/utils/api` 예외).

## 7. 개발 시 주의사항

- **단일 쓰기 경로 유지**: 설정 변경은 반드시 `applyConfigChanges`(`src/server/config/save.ts`)를 통해야 한다. 이 함수가 권한 검사, 계획, 배치/개별 전송, 롤백, 검증을 모두 책임지므로 새 저장 로직을 다른 곳에 추가하지 않는다.
- **서버 전용 모듈은 `createServerOnlyFn`/`createServerFn`으로 격리**: `session.ts`, `utils/api.ts`는 클라이언트 번들에 섞여도 안전하도록 환경 의존 코드를 래핑된 클로저 안에 둔다. 모듈 스코프에 환경 변수 읽기/throw 코드를 두면 클라이언트 빌드에서도 실행되어 깨질 수 있다(`session.ts`의 주석 참고).
- **`@librechat/data-schemas` 메인 바렐을 클라이언트 런타임 값으로 import하지 말 것**: `async_hooks`, `winston` 등 Node 전용 모듈이 포함되어 Vite 클라이언트 빌드가 깨진다. 런타임 상수는 `@/constants`(서브패스 재export), 타입은 `import type`만 허용.
- **바렐 우선 import**: `@/types`, `@/constants`, `@/hooks`, `@/utils`, `@/components/shared`, `@/server`, `@/components`는 서브파일이 아닌 바렐에서 import (예외: `@/server/session`, `@/server/utils/api`).
- **`import type` 분리**: 타입 전용 import는 항상 별도 `import type` 문으로 분리하고, 로컬 타입은 `import type * as t from '@/types'` 네임스페이스 패턴을 사용.
- **`any` 금지, `unknown` 최소화**: 타입 안전성 규칙이 엄격하며, 새 타입은 `src/types/`에 정의하거나 `@librechat/data-schemas`/`librechat-data-provider`의 기존 타입을 재사용해야 한다(중복 정의 금지).
- **Never-nesting / 함수형 우선**: 조기 반환과 평평한 코드, `map`/`filter`/`reduce` 선호. 복잡한 로직은 잘 이름 붙인 헬퍼로 분리한다(`src/server/config/save.ts`가 이 스타일의 좋은 예).
- **낙관적 토큰 갱신과 401 재시도**: `apiFetch`는 만료 임박 시 선제 갱신하고 401에 1회만 재시도한다. 이 동작을 우회하는 별도의 LibreChat API 호출 경로를 만들지 말 것 — 세션 일관성이 깨진다.
- **CSP는 현재 report-only**: `server.ts`의 주석에 설명된 대로, TanStack Start의 인라인 부트스트랩 스크립트에 nonce를 꽂는 작업이 끝나기 전까지 `ADMIN_PANEL_CSP_ENFORCE=true`로 전환하면 하이드레이션이 깨질 수 있다.
- **테스트는 실제 로직 우선, 모킹은 최소화**: 프로젝트 CLAUDE.md 규칙에 따라 통합 테스트는 실제 의존성(mongodb-memory-server, 실제 MCP SDK 등)을 사용하고, 외부 HTTP API처럼 통제 불가능한 것만 모킹한다.
