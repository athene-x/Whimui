export type ValueOption = { value: string; label: string };

export function resolveSelectedOption<TOption extends ValueOption>(
  value: string | null | undefined,
  sources: {
    options: readonly TOption[];
    selectedOption?: TOption | null;
    lastSelection?: ValueOption | null;
  },
): TOption | ValueOption | null {
  if (!value) return null;
  return (
    sources.options.find((option) => option.value === value) ??
    (sources.selectedOption?.value === value ? sources.selectedOption : undefined) ??
    (sources.lastSelection?.value === value ? sources.lastSelection : undefined) ?? {
      value,
      label: value,
    }
  );
}

export type OptionGroup<TOption> = {
  name: string | undefined;
  options: TOption[];
};

export function groupOptions<TOption extends { group?: string }>(
  options: readonly TOption[],
): OptionGroup<TOption>[] {
  const groups = new Map<string | undefined, TOption[]>();
  for (const option of options) {
    const group = groups.get(option.group);
    if (group) group.push(option);
    else groups.set(option.group, [option]);
  }
  return Array.from(groups, ([name, grouped]) => ({ name, options: grouped }));
}
