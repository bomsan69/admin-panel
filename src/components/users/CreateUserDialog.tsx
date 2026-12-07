import { useState } from 'react';
import { SystemRoles } from 'librechat-data-provider';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type * as t from '@/types';
import { PasswordInput } from '@/components/PasswordInput';
import { notifySuccess, notifyError } from '@/utils';
import { FormDialog } from '@/components/shared';
import { createUserFn } from '@/server';
import { useLocalize } from '@/hooks';

export function CreateUserDialog({ open, onClose }: t.CreateUserDialogProps) {
  const localize = useLocalize();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<SystemRoles>(SystemRoles.USER);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: async ({ name: submittedName }: { name: string }) => {
      await createUserFn({
        data: {
          name: submittedName,
          email,
          password,
          role,
          ...(username.trim() && { username: username.trim() }),
        },
      });
      return { name: submittedName };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      notifySuccess(localize('com_toast_user_created', { name: data.name }));
      resetAndClose();
    },
    onError: (err: Error) => notifyError(err.message),
  });

  const resetAndClose = () => {
    setName('');
    setEmail('');
    setUsername('');
    setPassword('');
    setRole(SystemRoles.USER);
    setError('');
    onClose();
  };

  const doSubmit = () => {
    setError('');
    if (!name.trim()) {
      setError(localize('com_access_name_required'));
      return;
    }
    if (!email.trim()) {
      setError(localize('com_users_email_required'));
      return;
    }
    if (!password.trim()) {
      setError(localize('com_users_password_required'));
      return;
    }
    mutation.mutate({ name });
  };

  return (
    <FormDialog
      open={open}
      title={localize('com_users_add')}
      submitLabel={localize('com_users_add')}
      submitDisabled={!name.trim() || !email.trim() || !password.trim()}
      saving={mutation.isPending}
      error={error}
      onSubmit={doSubmit}
      onClose={resetAndClose}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="user-name" className="text-sm font-medium text-(--cui-color-text-default)">
          {localize('com_access_col_name')}
        </label>
        <input
          id="user-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={localize('com_users_name_placeholder')}
          autoFocus
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default) placeholder:text-(--cui-color-text-disabled)"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="user-email" className="text-sm font-medium text-(--cui-color-text-default)">
          {localize('com_auth_email_label')}
        </label>
        <input
          id="user-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={localize('com_users_email_placeholder')}
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default) placeholder:text-(--cui-color-text-disabled)"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="user-username"
          className="text-sm font-medium text-(--cui-color-text-default)"
        >
          {localize('com_users_username_label')}
        </label>
        <input
          id="user-username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={localize('com_users_username_placeholder')}
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default) placeholder:text-(--cui-color-text-disabled)"
        />
      </div>
      <PasswordInput
        label={localize('com_users_password_label')}
        autoComplete="new-password"
        placeholder={localize('com_users_password_placeholder')}
        value={password}
        onChange={(value) => setPassword(value)}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="user-role" className="text-sm font-medium text-(--cui-color-text-default)">
          {localize('com_users_role_label')}
        </label>
        <select
          id="user-role"
          value={role}
          onChange={(e) => setRole(e.target.value as SystemRoles)}
          className="rounded-lg border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm text-(--cui-color-text-default)"
        >
          <option value={SystemRoles.USER}>{SystemRoles.USER}</option>
          <option value={SystemRoles.ADMIN}>{SystemRoles.ADMIN}</option>
        </select>
      </div>
    </FormDialog>
  );
}
