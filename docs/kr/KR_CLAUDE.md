<!-- 이 파일은 ../../CLAUDE.md의 한글 번역본입니다. 원본이 바뀌면 이 파일도 함께 갱신하세요. -->

# LibreChat Admin Panel

## 개요

[LibreChat](https://github.com/danny-avila/LibreChat)을 위한 브라우저 기반 관리 인터페이스.
메인 애플리케이션과 같은 데이터베이스에 연결되며, 설정/사용자·그룹·역할 관리/권한 부여를
위한 GUI를 제공한다.

---

## 작업 시작 전에

작업을 시작하기 전에 항상 `ARCHITECTURE.md`를 먼저 읽어라 — 전체 프로젝트 구조, 모듈
역할, 데이터 흐름이 문서화되어 있다. 코드를 수정할 때는 그 문서가 설명하는 구조와
컨벤션을 따르고, 새로운 모듈이나 디렉토리가 추가되면 `ARCHITECTURE.md`도 함께 업데이트하라.

## 관련 코드베이스

이 어드민 패널과 연동되는 프론트엔드 코드는
`/Users/jeahyungchung/Project/claude_code/boranet_LibreChat`에 있다. 이 코드베이스를
유지보수하는 데 프론트엔드가 이 패널을 어떻게 사용하는지 이해할 필요가 있을 때,
**읽기 전용**으로 접근할 수 있다.

## 프론트엔드 변경 요청

프론트엔드 기능에 이 저장소의 변경이 필요한 경우, 요청 사항은
`docs/frontend_requests/`에 마크다운 파일로 작성된다. 프론트엔드 요청사항 처리를
요청받으면, 해당 폴더에서 처리되지 않은 파일을 찾아 필요한 변경을 구현하고, 처리한
각 파일의 맨 아래에 새 섹션을 만들어 결과를 기록하라.

## 문서 작성 언어 정책

- 모든 마크다운 문서는 기본적으로 영어로 작성한다.
- 예외: `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`는 `docs/kr/`에 `KR_` 접두사를
  붙인 한글 번역본도 함께 둔다(예: `docs/kr/KR_ARCHITECTURE.md`).
- 이 세 파일 중 하나가 바뀌면, 같은 작업에서 한글 번역본도 함께 업데이트한다.

## 기술 스택

- **프레임워크:** TanStack Start (React 19 + TanStack Router + React Query)
- **UI:** ClickHouse click-ui 컴포넌트 라이브러리 + Tailwind CSS 4
- **언어:** TypeScript (strict mode, `verbatimModuleSyntax`)
- **빌드:** Vite 8
- **테스트:** Vitest(단위), Playwright(e2e)
- **린팅:** ESLint
- **패키지 매니저:** Bun(권장), pnpm, npm 모두 가능

## 프로젝트 구조

```
src/
├── components/
│   ├── access/            # 역할, 그룹, 멤버 관리
│   ├── configuration/     # 설정 에디터 (스키마 기반 폼)
│   │   └── fields/        # 개별 필드 타입 렌더러
│   ├── grants/            # 권한 부여 및 감사 로그
│   ├── shared/            # 재사용 가능한 UI 컴포넌트
│   └── users/             # 사용자 관리
├── contexts/              # React 컨텍스트 (테마)
├── hooks/                 # 커스텀 훅
├── locales/               # i18n 번역 파일
├── routes/                # TanStack Router 파일 기반 라우트
├── server/                # 서버 함수 (TanStack Start createServerFn)
├── test/                  # 테스트 픽스처 및 셋업
├── types/                 # TypeScript 타입 정의
└── utils/                 # 순수 유틸리티 함수
```

---

## 코드 스타일

### 네이밍 및 파일 구성

- 가능하면 **단어 하나로 된 파일명**을 쓴다(예: `permissions.ts`, `capabilities.ts`, `service.ts`).
- 여러 단어가 필요할 때는 멀티워드 파일명 대신, 관련 모듈을 **단어 하나짜리 디렉토리** 아래로 묶는 쪽을 선호한다(예: `admin/capabilities.ts`, `adminCapabilities.ts` 아님).
- 디렉토리 자체가 이미 컨텍스트를 제공한다 — `app/service.ts`, `app/appConfigService.ts` 아님.

### 구조와 명확성

- **Never-nesting**: 조기 반환, 평평한 코드, 최소한의 들여쓰기. 복잡한 연산은 이름이 잘 붙은 헬퍼로 분리한다.
- **함수형 우선**: 순수 함수, 불변 데이터, 명령형 루프보다 `map`/`filter`/`reduce`. 도메인 모델링이나 상태 캡슐화가 명확히 좋아질 때만 OOP를 쓴다.
- 꼭 필요한 경우가 아니면 **동적 import 금지**.

### DRY

- 반복되는 로직은 유틸리티 함수로 추출한다.
- UI 패턴에는 재사용 가능한 훅/고차 컴포넌트를 쓴다.
- 비슷한 함수를 중복하는 대신 파라미터화된 헬퍼를 쓴다.
- 반복되는 값은 상수로, 중복된 초기화 코드는 설정 객체로 대체한다.
- 공유 validator, 중앙화된 에러 처리, 비즈니스 규칙의 단일 소스.
- 공통 베이스 정의를 확장하는 인터페이스/타입으로 된 공유 타입 시스템.
- 외부 API 연동을 위한 추상화 레이어.

### 반복과 성능

- **루핑을 최소화한다** — 추가되는 pass 하나하나가 규모가 커지면 누적된다.
- 가능하면 순차적인 O(n) 연산들을 한 번의 패스로 합친다; 합칠 수 있는 작업을 같은 컬렉션에서 두 번 순회하지 않는다.
- 순회를 줄여주는 자료구조를 선택한다(예: `Array.find`/`Array.includes` 대신 조회에는 `Map`/`Set`).
- 불필요한 객체 생성을 피한다; 공간-시간 트레이드오프를 고려한다.
- 메모리 누수를 방지한다: 클로저에 주의하고, 리소스/이벤트 리스너를 정리하며, 순환 참조를 만들지 않는다.

### 타입 안전성

- **`any`를 절대 쓰지 않는다**. 모든 매개변수, 반환값, 변수에 명시적 타입을 쓴다.
- **`unknown` 사용을 제한한다** — `unknown`, `Record<string, unknown>`, `as unknown as T` 단언을 피한다. `Record<string, unknown>`은 거의 항상 명시적 타입 정의가 빠졌다는 신호다.
- **타입을 중복 정의하지 않는다** — 새 타입을 만들기 전에 프로젝트에 이미 있는지 확인한다. 중복 정의 대신 기존 타입을 재사용·확장한다.
- union 타입, 제네릭, 인터페이스를 적절히 사용한다.
- 모든 TypeScript/ESLint 경고·에러는 해결해야 한다 — 해결되지 않은 진단을 남기지 않는다.

### 주석과 문서화

- 코드가 스스로 설명하도록 작성한다; 코드가 하는 일을 설명하는 인라인 주석은 쓰지 않는다.
- JSDoc은 복잡하거나 비자명한 로직, 또는 공개 API의 인텔리센스를 위해서만 쓴다.
- 짧은 설명은 한 줄 JSDoc, 복잡한 경우는 여러 줄.
- 반드시 필요한 경우가 아니면 단독 `//` 주석을 피한다.

### JS/TS 루프 선호

- **루핑을 최대한 줄인다.** 같은 데이터를 다시 순회하지 말고 단일 패스 변환을 선호한다.
- 성능이 중요하거나 인덱스에 의존하는 연산에는 `for (let i = 0; ...)`.
- 단순 배열 순회에는 `for...of`.
- 객체 속성 열거에만 `for...in`.

---

## Import 컨벤션

### 순서

Import는 빈 줄 없이 하나의 블록을 이루며, 네 그룹으로 정렬된다:

1. **외부 패키지** — 짧은 줄부터 긴 줄 순
2. **패키지의 `import type`** — 긴 줄부터 짧은 줄 순
3. **로컬 모듈의 `import type`** — 긴 줄부터 짧은 줄 순
4. **로컬 모듈** — 긴 줄부터 짧은 줄 순

```typescript
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Icon } from '@clickhouse/click-ui';
import type { DynamicSettingProps } from 'librechat-data-provider';
import type { AdminGroup } from '@librechat/data-schemas';
import type * as t from '@/types';
import { SystemCapabilities, getScopeTypeConfig } from '@/constants';
import { baseConfigOptions, saveBaseConfigFn } from '@/server';
import { useLocalize, useCapabilities } from '@/hooks';
import { ScopeSelector } from './ScopeSelector';
import { cn, formatJson } from '@/utils';
```

### 규칙

- **`@tanstack/start-server-core`는 금지.** `getRequestHeader` 같은 서버 유틸리티는 `@tanstack/react-start/server`를 쓴다. ESLint `no-restricted-imports`로 강제된다.
- **`import type`은 항상 별도 문으로:** 타입 전용 import는 항상 별도의 `import type` 문을 쓰며, 인라인 `type` 수식어를 쓰지 않는다. 모듈이 값과 타입을 함께 export할 때는 두 개의 import 문을 쓴다:

```typescript
import { PrincipalType } from 'librechat-data-provider';
import type { TCustomConfig } from 'librechat-data-provider';
```

- **로컬 타입에는 네임스페이스 import:** 로컬 타입 import에는 `import type * as t from '@/types'`를 쓰고 `t.ConfigValue`, `t.SchemaField` 등으로 참조한다. 이렇게 하면 타입 사용이 값 사용과 시각적으로 구분되고, 긴 named import 목록을 피할 수 있다:

```typescript
// 권장
import type * as t from '@/types';
const x: t.ConfigValue = ...;

// 비권장 — 타입을 위한 장황한 named import
import type { ConfigValue, SchemaField, FlatConfigMap, ConfigScope } from '@/types';
```

- **바렐 import:** 로컬 모듈은 바렐을 쓴다 — 서브패스에서 import하지 않는다:
  - 모든 로컬 TypeScript 인터페이스/타입 별칭은 `@/types`
  - 도메인 상수, 패키지에서 재export된 enum, 파생 유틸리티(`getScopeTypeConfig`, `defaultPermissions` 등)는 `@/constants`
  - 모든 커스텀 훅은 `@/hooks`
  - `cn`, `formatJson`, `getInitials` 등은 `@/utils`
  - 공용 UI 컴포넌트는 `@/components/shared`
- **`@/server`, `@/components`의 바렐 import:** 서브파일이 아닌 바렐 경로에서 import한다(예외: `@/server/session`, `@/server/utils/api`는 서버 전용이라 바렐에서 제외됨):

```typescript
// 올바른 예
import { saveConfigFn } from '@/server';
import { ConfigSection } from '@/components/configuration';

// 잘못된 예 — 바렐이 있는데도 서브파일에서 import
import { saveConfigFn } from '@/server/config';
import { ConfigSection } from '@/components/configuration/ConfigSection';
```

- **타입은 `src/types/`에 둔다:** 로컬에서 정의된 모든 인터페이스/타입 별칭은 `src/types/`에 두고 `@/types`로 import한다. `src/constants/`, `src/hooks/`, 컴포넌트 파일 안에 타입을 흩어놓지 않는다 — 공유되거나 재사용 가능한 타입이라면 `src/types/`로 간다.
- **로컬 중복보다 패키지 타입을 우선한다:** 로컬에 새 타입을 정의하기 전에 먼저 `@librechat/data-schemas`와 `librechat-data-provider`를 확인한다. 이 패키지들에 이미 있는 타입을 로컬에서 중복 정의하는 일을 최소화하는 것이 목표다. `src/types/`의 로컬 타입은 이 어드민 패널에만 특화된 도메인 개념만 다뤄야 한다.
- **패키지 타입은 직접 사용한다:** `@librechat/data-schemas`와 `librechat-data-provider`의 타입은 그 패키지에서 직접 import하며, 로컬 바렐을 통해 재export하지 않는다. 패키지가 이미 export하는 것을 로컬에서 다시 만들지 않는다.
- **경로 별칭:** `@/`는 `./src/*`에 매핑된다 — 상대 경로가 아닌 모든 import에 사용.
- **상대 경로 import:** 같은 기능 디렉토리 안의 형제/자식 파일에만 사용.
- **named export만 사용:** default export는 쓰지 않는다.

### `@librechat/data-schemas` 번들 경계

메인 바렐(`@librechat/data-schemas`)은 Node.js 전용 모듈(`async_hooks`, `winston` 등)을 포함하므로 **클라이언트 코드에서 런타임 값으로 절대 import하면 안 된다** — Vite 클라이언트 빌드가 깨진다.

| 무엇                                                                      | 어디서 import할지                                                                                                                                                                              |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Capability 상수 (`SystemCapabilities`, `CapabilityImplications` 등)       | `@/constants` (`@librechat/data-schemas/capabilities`에서 재export)                                                                                                                              |
| 모든 `import type`                                                        | `@librechat/data-schemas`에서 직접 — TypeScript가 빌드 시점에 제거하므로 안전                                                                                                                      |
| 서버 전용 유틸리티(`AppService` 등)                                       | 그것을 사용하는 `src/server/` 파일에서 직접 import — `src/server/constants.ts`를 통하지 **않음**, TanStack Start의 `tss-serverfn-split` 플러그인이 클라이언트 번들에서 트리셰이킹할 수 있도록 |

`@librechat/data-schemas/capabilities`는 Node.js 의존성이 없는 깨끗한 서브패스 export다. `src/server/constants.ts`가 여기서 재export해 여러 서버 함수에서 쓴다.

---

## 앱 컨벤션

- 조건부 클래스 병합에는 **`cn()` 유틸리티** (`clsx`를 감싼 것)
- 사용자에게 보이는 모든 문자열에는 **`useLocalize()` 훅** (i18n)
- **서버 함수**는 Zod 검증과 함께 TanStack Start `createServerFn` 사용
- **포매팅은 신경 쓰지 않는다:** Prettier/ESLint 포매팅은 별도로 처리됨
- 가능하면 raw HTML 엘리먼트 대신 **`@clickhouse/click-ui` 컴포넌트**(`Button`, `Icon`, `Dialog`, `TextField` 등)를 쓴다. 일관된 스타일과 테마를 보장한다.

---

## 개발

```bash
bun install
bun run dev          # 3000번 포트에서 개발 서버 실행
bun run build        # 프로덕션 빌드
bun run start        # 3000번 포트에서 프로덕션 빌드 서빙 (SESSION_SECRET 필요)
bun run test         # vitest 단위 테스트
bun run test:e2e     # playwright e2e 테스트
```

### 환경 변수

`.env.example`을 `.env`로 복사하고 필요한 값을 채운다. 사용 가능한 모든 옵션은 그
파일을 참고한다. 개발 환경(`bun run dev`)에서는 `SESSION_SECRET`이 선택사항이다 —
하드코딩된 개발용 secret이 자동으로 쓰인다.

---

## 테스트

- 프레임워크: **Jest**, 워크스페이스별로 실행.
- 각 워크스페이스 디렉토리에서 테스트를 실행한다: `cd api && npx jest <pattern>`, `cd packages/api && npx jest <pattern>` 등.
- 프론트엔드 테스트: 컴포넌트 옆의 `__tests__` 디렉토리; 렌더링에는 `test/layout-test-utils` 사용.
- UI/데이터 흐름의 로딩, 성공, 에러 상태를 모두 커버한다.

### 철학

- **모킹보다 실제 로직.** 실제 의존성으로 실제 코드 경로를 실행한다. 모킹은 최후의 수단이다.
- **모킹보다 스파이.** 내부 로직을 대체하지 않고, 실제 함수가 기대한 인자와 빈도로 호출되었는지 검증한다.
- **MongoDB**: 실제 인메모리 MongoDB 인스턴스로 `mongodb-memory-server`를 쓴다. 모킹된 DB 호출이 아니라 실제 쿼리와 스키마 검증을 테스트한다.
- **MCP**: 서버, 트랜스포트, 툴 정의에 실제 `@modelcontextprotocol/sdk` export를 쓴다. 실제 시나리오를 반영하고, SDK 내부를 스텁하지 않는다.
- 통제할 수 없는 것만 모킹한다: 외부 HTTP API, 레이트리밋이 있는 서비스, 비결정적 시스템 호출.
- 과도한 모킹은 테스트 전략이 아니라 코드 스멜이다.

---

## 포매팅

가능하면 auto-fix를 사용해 모든 포매팅 린트 에러(트레일링 스페이스, 탭, 개행, 들여쓰기)를 고친다. 모든 TypeScript/ESLint 경고와 에러는 **반드시** 해결해야 한다.

---

## 주요 패턴

- **스키마 기반 설정 에디터:** 설정 UI는 Zod 스키마 트리로부터 생성된다. 스키마에
  새 필드가 추가되면 UI 변경 없이 자동으로 나타난다.
- **스코프 기반 오버라이드:** 설정 값은 역할이나 그룹별로 "프로필"을 통해
  오버라이드할 수 있으며, 우선순위 기반으로 캐스케이딩된다.
- **서버 함수 스텁:** `users.ts`, `roles.ts`, `groups.ts`, `capabilities.ts`는
  `// TODO: apiFetch(...)` 주석이 달린 no-op 스텁을 포함한다. 엔드포인트가 준비되면
  LibreChat Admin API에 연결될 예정이다.
- Capability 상수에는 로컬 enum이 아니라 (`@librechat/data-schemas`의)
  **`SystemCapabilities`**를 쓴다.
