import type { UserDto } from '@leaves/shared/dto';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { sessionStore } from '../auth/session';
import { errorMessage } from '../i18n/format';
import { Spinner } from '../ui/Spinner';
import { showSuccessToast } from '../ui/toast-store';
import {
  inputClass,
  type NameField,
  readOnlyClass,
  useNameMessage,
} from './user-form';
import { ME_KEY, USERS_KEY } from './users';

function ProfileForm({ user }: { user: UserDto }) {
  const { t } = useTranslation();
  const id = useId();
  const queryClient = useQueryClient();
  const nameMessage = useNameMessage();
  const [values, setValues] = useState<Record<NameField, string>>({
    firstName: user.firstName,
    surname: user.surname,
  });

  const save = useMutation({
    mutationFn: (changes: Partial<Record<NameField, string>>) =>
      api<UserDto>('/users/me', { method: 'PATCH', body: changes }),
    // The form shows the error itself (red alert), no extra toast.
    meta: { inlineError: true },
    onSuccess: (updated) => {
      queryClient.setQueryData(ME_KEY, updated);
      void queryClient.invalidateQueries({ queryKey: USERS_KEY });
      sessionStore.setUser(updated);
      setValues({ firstName: updated.firstName, surname: updated.surname });
      showSuccessToast(() => t('profile.saved'));
    },
  });

  // Only edited fields are validated and sent: an account may have an
  // empty stored name (DATA-01: Google gave none), which must not block
  // saving the other one. Clearing a non-empty name is still an error.
  const messages: Record<NameField, string | null> = {
    firstName: null,
    surname: null,
  };
  const changes: Partial<Record<NameField, string>> = {};
  for (const field of ['firstName', 'surname'] as const) {
    const value = values[field].trim();
    if (value === user[field]) continue;
    changes[field] = value;
    messages[field] = nameMessage(field, values[field]);
  }
  const invalid = messages.firstName !== null || messages.surname !== null;
  const unchanged = Object.keys(changes).length === 0;

  function nameInput(field: NameField) {
    const inputId = `${id}-${field}`;
    const message = messages[field];
    return (
      <div className="field">
        <label htmlFor={inputId} className="field-label">
          {t(`profile.${field}`)}
        </label>
        <input
          id={inputId}
          className={inputClass}
          value={values[field]}
          aria-invalid={message !== null}
          aria-describedby={message ? `${inputId}-error` : undefined}
          onChange={(e) => setValues({ ...values, [field]: e.target.value })}
        />
        {message && (
          <span id={`${inputId}-error`} className="field-error">
            {message}
          </span>
        )}
      </div>
    );
  }

  return (
    <form
      className="form-panel"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (invalid || unchanged || save.isPending) return;
        save.mutate(changes);
      }}
    >
      <div className="field">
        <label htmlFor={`${id}-email`} className="field-label">
          {t('profile.email')}
        </label>
        <input
          id={`${id}-email`}
          className={readOnlyClass}
          value={user.email}
          readOnly
        />
      </div>
      {nameInput('firstName')}
      {nameInput('surname')}
      <div className="field">
        <label htmlFor={`${id}-admin`} className="field-label">
          {t('profile.isAdmin')}
        </label>
        <input
          id={`${id}-admin`}
          className={readOnlyClass}
          value={user.isAdmin ? t('common.yes') : t('common.no')}
          readOnly
        />
      </div>
      {save.isError && (
        <p role="alert" className="alert-error">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={invalid || unchanged || save.isPending}
        >
          {t('common.save')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={save.isPending}
          onClick={() => {
            setValues({ firstName: user.firstName, surname: user.surname });
            save.reset();
          }}
        >
          {t('common.cancel')}
        </button>
      </div>
    </form>
  );
}

/** USR-03 `/profile`: any signed-in user edits their own names. */
export function ProfilePage() {
  const { t } = useTranslation();
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: () => api<UserDto>('/auth/me'),
  });

  return (
    <div className="page">
      <h1 className="page-title">{t('profile.title')}</h1>
      {me.isPending && <Spinner />}
      {me.isError && (
        <div
          role="alert"
          className="alert-error flex flex-wrap items-center gap-3"
        >
          <span>{errorMessage(me.error)}</span>
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            disabled={me.isFetching}
            onClick={() => void me.refetch()}
          >
            {t('app.retry')}
          </button>
        </div>
      )}
      {me.data && <ProfileForm user={me.data} />}
    </div>
  );
}
