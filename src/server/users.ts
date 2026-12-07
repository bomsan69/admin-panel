/**
 * Server functions for user management.
 *
 * Calls the LibreChat Admin API (/api/admin/users) for list, search, create, and delete.
 */

import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';
import { SystemRoles } from 'librechat-data-provider';
import { createServerFn } from '@tanstack/react-start';
import type { AdminUserSearchResult } from '@librechat/data-schemas';
import type { TUser } from 'librechat-data-provider';
import { apiFetch, extractApiError } from './utils/api';
import { USER_DELETE_UNAVAILABLE } from '@/constants';

// ── Server functions ─────────────────────────────────────────────────

export const getUsersFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ users: TUser[] }> => {
    const response = await apiFetch('/api/admin/users');
    if (!response.ok) {
      throw new Error(`Failed to fetch users: ${response.status}`);
    }
    const json = (await response.json()) as { users: TUser[] };
    return { users: json.users ?? [] };
  },
);

export const usersQueryOptions = queryOptions({
  queryKey: ['users'],
  queryFn: () => getUsersFn().then((r) => r.users),
  staleTime: 30_000,
});

/**
 * Creates a user directly (no invite email, no pending-approval step): the
 * admin sets the initial password, and the account is marked verified
 * server-side. Reuses the same registration path as the CLI bootstrap script,
 * so password hashing/validation stays identical to the self-service flow it
 * replaces.
 */
export const createUserFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name: z.string().min(1),
      email: z.string().email(),
      password: z.string().min(1),
      username: z.string().optional(),
      role: z.nativeEnum(SystemRoles),
    }),
  )
  .handler(async ({ data }): Promise<{ user: TUser }> => {
    const response = await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email: data.email,
        password: data.password,
        name: data.name,
        role: data.role,
        ...(data.username && { username: data.username }),
      }),
    });
    if (!response.ok) {
      await extractApiError(response, 'Failed to create user');
    }
    const user = (await response.json()) as TUser;
    return { user };
  });

/** The admin users API's reply when the user to delete no longer exists. */
const USER_NOT_FOUND_ERROR = 'User not found';

/**
 * Deletes a user. LibreChat's own "user not found" 404 means the user is
 * already gone, which is success; any other 404 is a server without the
 * delete route (LibreChat ships it disabled), reported as
 * `USER_DELETE_UNAVAILABLE` so the page explains it instead of claiming the
 * user was deleted.
 */
export const deleteUserFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }): Promise<void> => {
    const response = await apiFetch(`/api/admin/users/${encodeURIComponent(data.id)}`, {
      method: 'DELETE',
    });
    if (response.ok) return;
    if (response.status === 404) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === USER_NOT_FOUND_ERROR) return;
      throw new Error(USER_DELETE_UNAVAILABLE);
    }
    await extractApiError(response, 'Failed to delete user');
  });

export const searchUsersFn = createServerFn({ method: 'GET' })
  .validator(z.object({ query: z.string() }))
  .handler(async ({ data }): Promise<{ users: AdminUserSearchResult[] }> => {
    const response = await apiFetch(`/api/admin/users/search?q=${encodeURIComponent(data.query)}`);
    if (!response.ok) {
      await extractApiError(response, 'Failed to search users');
    }
    const json = (await response.json()) as { users: AdminUserSearchResult[] };
    return { users: json.users ?? [] };
  });
