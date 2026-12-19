"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { control } from "@/lib/design-system";
import {
  isSortOrder,
  SORT_ORDER_OPTIONS,
  type SortOrder,
} from "@/lib/list-order";

export function SortOrderSelect({
  value,
  onChange,
  className = "",
}: {
  value: SortOrder;
  onChange: (value: SortOrder) => void;
  className?: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (isSortOrder(next)) onChange(next);
      }}
    >
      <SelectTrigger
        className={`w-full ${control.selectSm} ${className}`}
        aria-label="Ordem de exibição"
      >
        <SelectValue placeholder="Ordem" />
      </SelectTrigger>
      <SelectContent>
        {SORT_ORDER_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
