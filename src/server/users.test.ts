import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemRoles } from 'librechat-data-provider';
import { USER_DELETE_UNAVAILABLE } from '@/constants';

const apiFetchMock = vi.fn();

vi.mock('./utils/api', () => ({
  apiFetch: (path: string, init?: RequestInit) => apiFetchMock(path, init),
  extractApiError: async (response: Response, fallback: string) => {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `${fallback}: ${response.status}`);
  },
}));

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    handler: (fn: (...args: never[]) => unknown) => fn,
    validator: () => ({ handler: (fn: (...args: never[]) => unknown) => fn }),
  }),
}));

import { createUserFn, deleteUserFn } from './users';

function reply(status: number, body: object): Response {
  return new Response(JSON.stringify(body), { status });
}

const remove = () => deleteUserFn({ data: { id: 'u 1' } });

const create = (overrides: Partial<Parameters<typeof createUserFn>[0]['data']> = {}) =>
  createUserFn({
    data: {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct-horse-battery-staple',
      role: SystemRoles.USER,
      ...overrides,
    },
  });

beforeEach(() => {
  apiFetchMock.mockReset();
});

describe('createUserFn', () => {
  it('creates the user through the admin users API', async () => {
    const created = {
      id: 'u1',
      name: 'Ada Lovelace',
      username: '',
      email: 'ada@example.com',
      avatar: '',
      role: 'USER',
      provider: 'local',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    apiFetchMock.mockResolvedValue(reply(201, created));
    await expect(create()).resolves.toEqual({ user: created });
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email: 'ada@example.com',
        password: 'correct-horse-battery-staple',
        name: 'Ada Lovelace',
        role: 'USER',
      }),
    });
  });

  it('includes a non-empty username in the request body', async () => {
    apiFetchMock.mockResolvedValue(reply(201, {}));
    await create({ username: 'ada' });
    expect(apiFetchMock).toHaveBeenCalledWith(
      '/api/admin/users',
      expect.objectContaining({
        body: JSON.stringify({
          email: 'ada@example.com',
          password: 'correct-horse-battery-staple',
          name: 'Ada Lovelace',
          role: 'USER',
          username: 'ada',
        }),
      }),
    );
  });

  it('fails with the admin API message on a duplicate email', async () => {
    apiFetchMock.mockResolvedValue(reply(409, { error: 'A user with that email already exists' }));
    await expect(create()).rejects.toThrow('A user with that email already exists');
  });

  it('fails with the admin API message when the email domain is not allowed', async () => {
    apiFetchMock.mockResolvedValue(
      reply(403, { error: 'Registration from this domain is not allowed' }),
    );
    await expect(create()).rejects.toThrow('Registration from this domain is not allowed');
  });
});

describe('deleteUserFn', () => {
  it('deletes the user through the admin users API', async () => {
    apiFetchMock.mockResolvedValue(reply(200, { message: 'User deleted' }));
    await expect(remove()).resolves.toBeUndefined();
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/users/u%201', { method: 'DELETE' });
  });

  it("treats LibreChat's own user-not-found reply as already deleted", async () => {
    apiFetchMock.mockResolvedValue(reply(404, { error: 'User not found' }));
    await expect(remove()).resolves.toBeUndefined();
  });

  it('fails when the server has no delete route, instead of reporting a deletion', async () => {
    apiFetchMock.mockResolvedValue(reply(404, { message: 'Endpoint not found' }));
    await expect(remove()).rejects.toThrow(USER_DELETE_UNAVAILABLE);
  });

  it("fails with the admin API's message on any other refusal", async () => {
    apiFetchMock.mockResolvedValue(reply(403, { error: 'Forbidden' }));
    await expect(remove()).rejects.toThrow('Forbidden');
  });
});
