<!-- 이 파일은 ../../README.md의 한글 번역본입니다. 원본이 바뀌면 이 파일도 함께 갱신하세요. -->

# LibreChat Admin Panel

[LibreChat](https://github.com/danny-avila/LibreChat)을 위한 브라우저 기반 관리 인터페이스. 메인 애플리케이션과 같은 데이터베이스에 연결되며, `librechat.yaml`을 직접 편집하지 않고도 처리할 수 있는 작업들을 위한 GUI를 제공한다.

## 기능

- **설정 관리** — 동적인 스키마 기반 폼을 통해 모든 LibreChat 설정을 보고 편집한다. 스키마에 추가된 새 필드는 자동으로 나타난다.
- **역할 및 그룹 오버라이드** — 특정 역할이나 그룹에 범위가 지정된 설정 오버라이드를 적용하며, 우선순위 기반 캐스케이드로 각 사용자의 최종 해석 값을 결정한다.
- **사용자 및 그룹 관리** — 그룹을 생성·관리하고, 역할을 할당하고, 접근을 제어한다.
- **인증** — LibreChat 인스턴스에서 활성화된 설정에 따라 아이디/비밀번호 로그인과 OpenID Connect, Google, SAML을 통한 SSO를 지원한다. SSO는 로그인했던 페이지로 관리자를 돌려보낸다.
- **다국어 지원** — 모든 UI 문자열에 대한 완전한 다국어 지원.
- **접근성** — ARIA 영역, 포커스 관리, 스크린 리더 지원과 함께 키보드로 탐색 가능.

## 시작하기

### 로컬 개발

```bash
cp .env.example .env   # 이후 .env 편집
bun install
bun dev                 # http://localhost:3000
```

### Docker

```bash
cp .env.example .env
# SESSION_SECRET 설정 (최소 32자)
# VITE_API_BASE_URL=http://host.docker.internal:3080 설정

docker compose up -d    # 빌드 후 http://localhost:3000에서 시작
docker compose down     # 중지
```

> **참고:** Docker 내부에서 `localhost`는 컨테이너 자신을 가리키며, 당신의 머신이
> 아니다. 호스트에서 실행 중인 LibreChat에 접근하려면 `VITE_API_BASE_URL`에
> `http://host.docker.internal:3080`을 사용하라.

#### 환경 변수

| 변수                             | 필수 여부                          | 기본값                                                                            | 설명                                                                                              |
| -------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `PORT`                           | 아니오                               | `3000`                                                                             | 어드민 패널이 리스닝하는 포트                                                                        |
| `SESSION_SECRET`                 | **예** (Docker에서는 항상 필수)      | 로컬에서 `bun dev` 실행 시에만 개발용 폴백 존재; Docker 이미지에는 기본값 없음        | 세션 암호화 키 (최소 32자)                                                                           |
| `VITE_API_BASE_URL`              | **예** (Docker)                      | `http://localhost:3080` (로컬 개발 전용)                                           | LibreChat API 서버 URL; Docker에서는 `http://host.docker.internal:<port>` 사용                      |
| `VITE_BASE_PATH`                 | 아니오                               | `/`                                                                                | 패널을 서빙할 URL 서브패스(예: `/adminpanel`). 빌드 시점과 런타임에 동일해야 함                       |
| `API_SERVER_URL`                 | 아니오                               | `VITE_API_BASE_URL`로 폴백                                                         | 컨테이너가 브라우저와 다른 경로로 LibreChat에 접근할 때의 서버 측 LibreChat API URL                   |
| `ADMIN_SSO_ONLY`                 | 아니오                               | `false`                                                                            | 아이디/비밀번호 폼을 숨김; SSO 제공자가 정확히 하나면 곧바로 그곳으로 이동                             |
| `ADMIN_SSO_ENABLED`               | 아니오                               | `true`                                                                             | 아이디/비밀번호 로그인은 유지하면서 SSO 버튼(및 자동 리다이렉트)을 숨기려면 `false`로 설정             |
| `ADMIN_SESSION_IDLE_TIMEOUT_MS`  | 아니오                               | `1800000` (30분)                                                                   | 세션 유휴 타임아웃(ms)                                                                               |
| `SESSION_COOKIE_SECURE`          | 아니오                               | 프로덕션에서는 `true`, 그 외에는 `false`                                            | 브라우저가 어드민 세션 쿠키를 유지하도록, 순수 HTTP 배포에서만 `false`로 설정                         |
| `ADMIN_PANEL_TRUSTED_ORIGINS`    | 아니오                               | 없음 (패널 자신의 origin만 허용)                                                    | 서버 함수를 호출할 수 있도록 허용되는, 쉼표로 구분된 퍼블릭 origin 목록; 아래 노트 참고                |

어드민 SSO는 LibreChat의 어드민 콜백 라우트를 통해 복귀하는데, 이는 LibreChat 자체의
일반 사용자 로그인 콜백과 별개로 아이덴티티 프로바이더가 추가로 허용해야 한다:
Google의 경우 `${DOMAIN_SERVER}/api/admin/oauth/google/callback`을 OAuth 클라이언트의
승인된 리다이렉트 URI에 추가한다; SAML의 경우 IdP가
`${DOMAIN_SERVER}/api/admin/oauth/saml/callback`을 ACS URL로 받아들이게 한다;
OpenID의 경우 `${DOMAIN_SERVER}/api/admin/oauth/openid/callback`을 등록한다. 등록하지
않으면 프로바이더가 자신의 에러 페이지를 보여준다(Google의 경우 `redirect_uri_mismatch`).

SSO를 위해 어드민 패널은 LibreChat으로 리다이렉트하기 전에 단기 PKCE verifier를
`admin-session` 쿠키에 저장한다. 어드민 패널이 프로덕션 모드로 순수 HTTP에서 서빙되고
있다면, 브라우저는 `Secure` 세션 쿠키를 거부하고 콜백은 PKCE 교환을 완료할 수 없다.
그런 배포 형태에서는 어드민 패널에 `SESSION_COOKIE_SECURE=false`를 설정하라. LibreChat
역시 순수 HTTP로 접근된다면 LibreChat 자체에도 같은 오버라이드를 설정해, 그쪽의
OAuth와 인증 쿠키도 버려지지 않게 하라.

서버 함수(로그인 포함)는 브라우저가 패널 자신의 origin에서 보내지 않은 요청에
`403 Forbidden`으로 응답한다. HTTPS에서나 `localhost`에서는 브라우저가
`Sec-Fetch-Site`로 이를 선언한다. 순수 HTTP에서는 그렇지 않으므로, 패널은 받은
`Host`와 `Origin`/`Referer` 헤더를 비교한다. 리버스 프록시 뒤에 있다면, 포트를 포함한
원래 `Host`를 그대로 전달하거나(nginx: `proxy_set_header Host $http_host;`)
`ADMIN_PANEL_TRUSTED_ORIGINS`에 퍼블릭 origin을 나열하라(예: `http://admin.example.com:8080`).

#### 단독 Docker 빌드

```bash
docker build -t librechat-admin-panel .
docker run -p 3000:3000 \
  --add-host=host.docker.internal:host-gateway \
  -e SESSION_SECRET=your-secret-here-at-least-32-characters \
  -e VITE_API_BASE_URL=http://host.docker.internal:3080 \
  -e SESSION_COOKIE_SECURE=false \
  librechat-admin-panel

# 서브패스(예: /adminpanel)로 서빙하려면:
docker build -t librechat-admin-panel --build-arg VITE_BASE_PATH=/adminpanel .
docker run -p 3000:3000 \
  --add-host=host.docker.internal:host-gateway \
  -e SESSION_SECRET=your-secret-here-at-least-32-characters \
  -e VITE_API_BASE_URL=http://host.docker.internal:3080 \
  -e VITE_BASE_PATH=/adminpanel \
  librechat-admin-panel
```
