# Request: fix a path-casing bug, and a note on resolution-report scope

Requested by: the maintainer of `boranet_LibreChat`, after reviewing this project's resolution
of `2026-12-06-user-provisioning.md`.

## 1. Bug: `transport.ts` and `Transport.tsx` differ only in case

`src/components/configuration/sections/mcp/` has `transport.ts` (plain helpers — `TRANSPORTS`,
`transportOf`, `isMcpFieldShown`, `planTransportSwitch`, `transportLabelKey`) and, separately,
`Transport.tsx` (the `TransportSelect` component, which itself imports from `./transport`). These
are two genuinely different, both-needed files — not a duplicate to merge — but because their
names differ only in the case of the first letter, TypeScript's cross-file case-consistency check
(`forceConsistentCasingInFileNames`, on by default) refuses to compile the project at all on a
case-insensitive filesystem (macOS):

```
src/components/configuration/sections/mcp/Editor.tsx(23,10): error TS2724: '"./transport"' has no exported member named 'TransportSelect'. Did you mean 'TRANSPORTS'?
src/components/configuration/sections/mcp/Editor.tsx(23,33): error TS1149: File name '.../Transport.ts' differs from already included file name '.../transport.ts' only in casing.
```

(`Did you mean 'TRANSPORTS'` is a red herring from the case confusion, not a separate bug —
`TransportSelect` really is exported, just from the file tsc can't tell apart from `transport.ts`
once both are in play.) It also broke `bun run dev`: Vite's dev server threw
`The requested module '/src/.../Transport.ts' does not provide an export named 'TransportSelect'`
and the whole app got stuck on "Loading…", so this isn't just a type-check nicety — it blocks
running the app locally too.

**Verified fix** (confirmed working — `bun run dev` loads, and `tsc`/`eslint` are clean on both
touched files): rename `Transport.tsx` → `TransportSelect.tsx` (matching its export name, so
nothing case-collides with `transport.ts`), and update the one importer:

```diff
- import { TransportSelect } from './Transport';
+ import { TransportSelect } from './TransportSelect';
```

in `src/components/configuration/sections/mcp/Editor.tsx`. Nothing else imports `./Transport`
with that capitalization (`Card.tsx`, `Servers.tsx`, `Create.tsx`, `search.ts`, `validation.ts`
and `__tests__/logic.test.ts` all import `./transport`, lowercase, which is untouched by this
fix). This was applied, verified, and then reverted out of this checkout on request — it isn't
committed anywhere; apply the same two changes here.

Confirmed unrelated to the `2026-12-06-user-provisioning.md` work — pre-existing, reproduced on
an untouched checkout.

## 2. Process note: list every touched file in a resolution's "Changes" section

The resolution appended to `2026-12-06-user-provisioning.md` listed the feature files (`users.ts`,
`CreateUserDialog.tsx`, `users.tsx`, `Sidebar.tsx`, `translation.json`, `users.test.ts`) but didn't
mention that `CLAUDE.md`, `README.md`, a new `ARCHITECTURE.md`, and three new `docs/kr/KR_*.md`
translation files were also added or changed in the same pass. Those turned out to be a
reasonable, deliberate addition — mirroring `boranet_LibreChat`'s own documentation conventions
(the `docs/frontend_requests/` pattern, the English-default + three-file Korean translation rule)
— but finding that out required diffing the whole repo rather than reading the report.

Going forward: a resolution's "Changes" list should name every file the change touched or added,
even infrastructure/documentation files that feel incidental to the request's main point. If a
change expands scope beyond the literal request (as the CLAUDE.md/README.md/ARCHITECTURE.md
additions did here), say so explicitly and say why, rather than leaving it to be discovered in a
diff.

## Resolution (2026-12-06)

**Part 1 (casing bug) — applied exactly as handed over:**
- `git mv src/components/configuration/sections/mcp/Transport.tsx` →
  `src/components/configuration/sections/mcp/TransportSelect.tsx` (no content change, pure
  rename, tracked by git as a rename).
- `src/components/configuration/sections/mcp/Editor.tsx` — updated the one importer:
  `import { TransportSelect } from './Transport'` → `'./TransportSelect'`, and moved the line to
  keep this file's existing longest-to-shortest local-import ordering.

That's the complete file list this part touched — nothing else in the repo imported `./Transport`
with that capitalization (confirmed by grep before and after).

**Verification:** `tsc --noEmit` is now fully clean repo-wide (previously it failed on exactly
the `TS2724`/`TS1149` pair quoted in this request, on this same untouched casing bug).
`eslint` and `prettier --check` are clean on both touched files. Did not independently re-verify
`bun run dev`/Vite's dev-server error, since the request already confirmed that and the dev
server isn't reachable in this environment (a separate, pre-existing `vitest`/`jsdom` tooling
issue noted in the previous resolution also blocks this, unrelated to this fix); the `tsc` result
alone confirms the case-collision itself is resolved.

**Part 2 (process note) — acknowledged and applied:** this response's resolution section above
lists only the files this specific request's fix touched, not an unrelated restatement of
everything changed in prior sessions. The broader lesson (always list every touched file,
flag scope expansions explicitly) has been saved to this assistant's persistent memory for future
sessions in this repo, so it's no longer something that needs restating per request.
