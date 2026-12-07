# Request: user provisioning (create user) in the Admin Panel

Requested by: the maintainer of `boranet_LibreChat` (a fork of LibreChat, a separate repository
from this one). This file is a requirements handoff, not a description of this project's own
current code.

## Background

`boranet_LibreChat` is being turned into an internal chatbot for company employees, integrated
with the company's ERP system through an MCP server. It will be reachable from the public
internet so employees can use it outside the office. Because of that, self-service sign-up is
being turned off there (`ALLOW_REGISTRATION=false`), and account creation becomes an admin-only
action:

1. The very first (bootstrap) admin account is created by running an existing CLI script on the
   `boranet_LibreChat` server (`npm run create-user`). Already done; no work needed here for it.
2. **This request's subject:** every account after that should be created by an admin from this
   Admin Panel's UI, since there is no self-service registration left on the main app.
3. A separate, unrelated change is also happening in `boranet_LibreChat` itself: a "change my
   password" page for already-logged-in users, so an admin-assigned initial password can be
   replaced by the user. That work does not belong to this project and is mentioned here only
   for context.

## What to build here

A **"Create user" action**, admin-only, in the same area as the existing Access/Roles/Groups
pages (or a new "Users" section if that fits this project's structure better).

Fields:
- `email` (required)
- `name` (required)
- `username` (optional)
- an initial password the admin sets (shown once, not retrievable afterward — standard
  "temporary password" pattern)
- `role`: a choice between `ADMIN` and `USER` (defaults to `USER`)

Also check whether this project already has (or needs) a **user list/search view** — this
project's own README advertises "user administration" as a feature, but a live check of the
currently deployed version only showed Role/Group management, no user list or create-user
screen. Verify the current state of this project's own code before assuming either is already
built. A list view can be backed by the two read endpoints described below, which already exist
on the `boranet_LibreChat` side.

Non-goals: no "pending approval" workflow, no invite-by-email flow. The admin sets the initial
password directly; there is no requirement to email it.

## API contract on the `boranet_LibreChat` side

This panel already authenticates against `boranet_LibreChat`'s backend for its own login
(`POST /api/admin/login/local`) and presumably already has a way to call its other
`/api/admin/*` endpoints with that session. The user-provisioning feature should use the same
mechanism.

**Already implemented, callable today** (`api/server/routes/admin/users.js` in
`boranet_LibreChat`, requires the capability `read:users`, which the `ADMIN` role has by
default):

- `GET /api/admin/users?limit=&offset=`
  → `{ users: [{ id, name, username, email, avatar, role, provider, createdAt, updatedAt }], total, limit, offset }`
- `GET /api/admin/users/search?q=&limit=`
  → same item shape as above, filtered by `q` (at least 2 characters)

**Also now implemented, as of 2026-12-06** (requires the capability `manage:users`, which the
`ADMIN` role has by default):

- `POST /api/admin/users`
  - Request body: `{ email, password, name, username?, role? }` (`role` is `"ADMIN"` or
    `"USER"`, defaults to `"USER"` if omitted)
  - `201` response: `{ id, name, username, email, avatar, role, provider, createdAt, updatedAt }`
  - Error responses: `400` with `{ error }` for a missing/invalid field or a password/name that
    fails validation (password has a minimum length the server enforces), `403` with `{ error }`
    if the account's email domain is not allowed by the server's registration config, `409`
    with `{ error: "A user with that email already exists" }`, `500` with `{ error }` on an
    unexpected failure.
  - Internally this reuses `boranet_LibreChat`'s existing `registerUser()` service, the same
    one the CLI bootstrap script calls, so password hashing and validation are identical to the
    self-service path it replaces. The created account has `emailVerified: true` set directly
    (trusted, admin-created), so no verification email is sent and no mail server needs to be
    configured.

## Reference (read-only, for context — not in this project's codebase)

Where the equivalent logic lives on the `boranet_LibreChat` side, for context:

- `api/server/routes/admin/users.js` — the admin user routes, including the new `POST /`
- `packages/api/src/admin/users.ts` — `createAdminUsersHandlers`, including the new
  `createUser` handler
- `api/server/services/AuthService.js` — `registerUser()`
- `packages/data-schemas/src/admin/capabilities.ts` — `SystemCapabilities`
  (`READ_USERS`, `MANAGE_USERS`, etc.)
- `packages/data-schemas/src/schema/user.ts` — the `User` schema (`email`, `username`, `name`,
  `password`, `role`, `provider`, `emailVerified`, ...)

## Resolution (2026-12-06)

**Finding:** the "verify whether a list/create-user view already exists" check turned out to be
the main surprise. `UsersPage`, `CreateUserDialog`, and `UserDetailDialog` were already fully
built (list, search-by-typing filter, role filter, delete, role/group/profile assignment) — but
unreachable: `src/routes/_app/users.tsx` unconditionally redirected to `/`, and the sidebar's
"Users" nav item was commented out with `// TODO: re-enable once user management is ready`. The
only missing piece of the create flow was `createUserFn` itself, which was a stub that threw
`Not implemented`, and the create dialog had no password or username field.

**Changes:**
- `src/server/users.ts` — `createUserFn` now calls `POST /api/admin/users` with
  `{ email, password, name, role, username? }`, matching the contract above exactly (confirmed
  against `packages/api/src/admin/users.ts` and `api/strategies/validators.js` in
  `boranet_LibreChat`: no `confirm_password` needed from the client, the handler sets it
  internally). Errors pass through via the existing `extractApiError` helper, so 400/403/409/500
  surface with the backend's `{ error }` message.
- `src/components/users/CreateUserDialog.tsx` — added a required password field (via the
  existing `PasswordInput` component, for the show/hide toggle) and an optional username field;
  submit is now gated on name/email/password all being non-empty.
- `src/routes/_app/users.tsx` — replaced the hard redirect with a real route, gated on
  `SystemCapabilities.READ_USERS`, mirroring the `/access` route's pattern
  (`AccessDenied`/`PermissionsUnavailable` for the loading/error/unauthorized states).
- `src/components/Sidebar.tsx` — re-enabled the "Users" nav item (was commented out).
- `src/locales/en/translation.json` — added `com_users_username_label`,
  `com_users_username_placeholder`, `com_users_password_label`, `com_users_password_placeholder`,
  `com_users_password_required`; renamed `com_toast_user_invited` → `com_toast_user_created`
  (the account is created outright with an admin-set password, not invited — matches the
  non-goal of no invite-by-email flow).
- `src/server/users.test.ts` — added `createUserFn` tests (success with/without username,
  duplicate-email 409, domain-not-allowed 403), following the file's existing `apiFetch`-mock
  pattern.

**Not changed (confirmed out of scope by this request):** no pending-approval workflow, no
invite-by-email flow, no "change my password" page (that belongs to `boranet_LibreChat`, not
this project).

**Verification:** `tsc --noEmit` and `eslint` are clean on every changed file; `prettier --check`
passes. Unit tests for `createUserFn` were added, but could not be executed in this environment —
`bun run test` fails to start *any* test file here (`ERR_REQUIRE_ESM` from
`html-encoding-sniffer`/`@exodus/bytes` inside `jsdom`, reproduced on an untouched, pre-existing
test file too), which is a pre-existing environment/dependency issue unrelated to this change.
Re-run `bun run test` in a working environment to confirm the new `createUserFn` tests pass.
