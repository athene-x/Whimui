export type FieldErrorMessage = { message: string };

export function isFieldInvalid(meta: { isTouched: boolean; isValid: boolean }) {
  return meta.isTouched && !meta.isValid;
}

export function toFieldErrors(errors: readonly unknown[]): FieldErrorMessage[] {
  return errors.flatMap((error) => {
    if (typeof error === 'string') return [{ message: error }];
    if (
      error &&
      typeof error === 'object' &&
      'message' in error &&
      typeof error.message === 'string'
    ) {
      return [{ message: error.message }];
    }
    return [];
  });
}

export function describedBy(id: string, state: { hasDescription: boolean; invalid: boolean }) {
  const ids = [
    state.hasDescription ? `${id}-description` : undefined,
    state.invalid ? `${id}-error` : undefined,
  ].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

export type FieldMetaState = {
  isTouched: boolean;
  isValid: boolean;
  isDirty: boolean;
  errors: readonly unknown[];
};

export type FieldRootState = {
  invalid: boolean;
  touched: boolean;
  dirty: boolean;
};

export function fieldRootState(meta: FieldMetaState): FieldRootState & {
  errors: FieldErrorMessage[];
} {
  const invalid = isFieldInvalid(meta);
  return {
    invalid,
    touched: meta.isTouched,
    dirty: meta.isDirty,
    errors: invalid ? toFieldErrors(meta.errors) : [],
  };
}

export function combinedFieldRootState(
  metas: readonly (FieldMetaState | undefined)[],
): FieldRootState & { errors: FieldErrorMessage[] } {
  const present = metas.filter((meta): meta is FieldMetaState => meta != null);
  const invalidMetas = present.filter(isFieldInvalid);
  return {
    invalid: invalidMetas.length > 0,
    touched: present.some((meta) => meta.isTouched),
    dirty: present.some((meta) => meta.isDirty),
    errors: toFieldErrors(invalidMetas.flatMap((meta) => meta.errors)),
  };
}
