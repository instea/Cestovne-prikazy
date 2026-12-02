import { USER_NAME_MAX_LENGTH, userNameError } from '@leaves/shared/users';
import { useTranslation } from 'react-i18next';

/** Shared by the USR-02 edit form and the USR-03 profile form. */
export type NameField = 'firstName' | 'surname';

/** Component classes from `index.css` (design manual §5.1, §9). */
export const inputClass = 'input';
export const readOnlyClass = 'input input-readonly';

/** Translated USR-02 / USR-03 message for an invalid name, or null. */
export function useNameMessage() {
  const { t } = useTranslation();
  return (field: NameField, value: string): string | null => {
    const error = userNameError(value);
    if (error === 'maxLength') {
      return t('validation.maxLength', { max: USER_NAME_MAX_LENGTH });
    }
    if (error === 'required') {
      return field === 'firstName'
        ? t('validation.firstNameRequired')
        : t('validation.surnameRequired');
    }
    return null;
  };
}
