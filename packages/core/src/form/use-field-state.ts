'use client';

import { fieldRootState } from './field-state';
import { useFieldContext } from './form-context';

export function useFieldState() {
  const field = useFieldContext<unknown>();
  const { errors, ...state } = fieldRootState(field.state.meta);
  return { rootProps: { name: field.name, ...state }, errors };
}
