'use client';

import type { ListQuery } from '@athene-x/whimui/list-query';

import { IconSearch } from '@tabler/icons-react';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/athene-x/input-group';

export type ListSearchInputProps = {
  list: Pick<ListQuery, 'searchInput' | 'setSearchInput'>;
  label: string;
  placeholder?: string;
  className?: string;
};

export function ListSearchInput({
  list,
  label,
  placeholder = label,
  className,
}: ListSearchInputProps) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <IconSearch aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={list.searchInput}
        onChange={(event) => list.setSearchInput(event.target.value)}
      />
    </InputGroup>
  );
}
