# Job Logs

## 2026-12-07

### 문서 정책 및 ARCHITECTURE.md 추가
- `ARCHITECTURE.md` 신규 생성 — 프로젝트 개요, 기술 스택, 디렉토리 구조, 핵심 모듈, 데이터 흐름, 의존 관계, 개발 주의사항을 실제 코드 기반으로 작성 (영문)
- `CLAUDE.md` — "Before You Start"(ARCHITECTURE.md 필독), "Related Codebase"(boranet_LibreChat 프론트엔드 경로, 읽기 전용), "Frontend Change Requests"(docs/frontend_requests 처리 규칙), "Documentation Language Policy"(영문 기본 + README/ARCHITECTURE/CLAUDE 한글 번역) 섹션 추가
- `README.md` — 한글 번역본 위치를 알리는 주석 추가
- `docs/kr/KR_ARCHITECTURE.md`, `docs/kr/KR_CLAUDE.md`, `docs/kr/KR_README.md` 신규 생성 — 각 원본의 한글 번역본

### 사용자 생성(user provisioning) 기능 구현
- `src/server/users.ts` — `createUserFn`을 `POST /api/admin/users`에 연결 (email/password/name/role/username 지원, 에러는 `extractApiError`로 전달)
- `src/components/users/CreateUserDialog.tsx` — 비밀번호(필수, `PasswordInput`)·username(선택) 입력 필드 추가
- `src/routes/_app/users.tsx` — `/`로의 강제 리다이렉트를 제거하고 `READ_USERS` capability 기반 게이트로 교체 (`/access` 라우트와 동일 패턴)
- `src/components/Sidebar.tsx` — 주석 처리돼 있던 "Users" 내비게이션 항목 재활성화
- `src/locales/en/translation.json` — username/password 관련 키 추가, `com_toast_user_invited` → `com_toast_user_created`로 정정
- `src/server/users.test.ts` — `createUserFn` 테스트 추가 (성공/username 포함/중복 이메일 409/도메인 거부 403)
- `docs/frontend_requests/2026-12-06-user-provisioning.md` — 처리 결과를 "Resolution" 섹션으로 기록

### MCP Transport 파일 케이싱 충돌 수정
- `src/components/configuration/sections/mcp/Transport.tsx` → `TransportSelect.tsx`로 rename (대소문자만 다른 `transport.ts`와의 TypeScript 케이싱 충돌 해소)
- `src/components/configuration/sections/mcp/Editor.tsx` — import 경로를 `./Transport` → `./TransportSelect`로 수정
- `docs/frontend_requests/2026-12-06-transport-casing-bug-and-report-scope.md` — 처리 결과를 "Resolution" 섹션으로 기록
