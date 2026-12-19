"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { control, typography } from "@/lib/design-system";
import {
  summarizeSelection,
  toggleSelection,
  type FilterOption,
} from "@/lib/filter-selection";
import { cn } from "@/lib/utils";

export function MultiSelectFilter({
  label,
  options,
  selected,
  onChange,
  emptyLabel,
  className,
}: {
  label: string;
  options: readonly FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  emptyLabel: string;
  className?: string;
}) {
  const summary = summarizeSelection(selected, options, emptyLabel);

  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${summary}`}
          className={cn(
            "flex w-full items-center justify-between gap-1.5 border border-input bg-transparent pr-2 pl-2.5 text-left outline-none transition-[border-color,box-shadow] hover:border-muted-foreground/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/20 dark:bg-input/30",
            control.selectSm,
            selected.length === 0 && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{summary}</span>
          <span className="flex shrink-0 items-center gap-1">
            {selected.length > 0 && (
              <span
                className={`rounded bg-primary px-1.5 py-px text-primary-foreground ${typography.bodyMuted}`}
              >
                {selected.length}
              </span>
            )}
            <ChevronDown className="size-4 text-muted-foreground" />
          </span>
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          className="z-50 w-(--radix-popover-trigger-width) min-w-52 rounded-xl bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
          <div role="group" aria-label={label} className="max-h-72 overflow-y-auto">
            {options.map((option) => {
              const checked = selected.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={checked}
                  onClick={() => onChange(toggleSelection(selected, option.value))}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none ${typography.sectionDescription}`}
                >
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded border",
                      checked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input",
                    )}
                  >
                    {checked && <Check className="size-3" />}
                  </span>
                  <span className="truncate">{option.label}</span>
                </button>
              );
            })}
          </div>
          {selected.length > 0 && (
            <div className="mt-1 border-t border-border pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-full justify-start"
                onClick={() => onChange([])}
              >
                <X className="size-3.5" />
                Limpar {label.toLowerCase()}
              </Button>
            </div>
          )}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export type ActiveFilterChip = {
  key: string;
  label: string;
  onRemove: () => void;
};

export function ActiveFilterChips({
  chips,
  onClearAll,
}: {
  chips: ActiveFilterChip[];
  onClearAll: () => void;
}) {
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Filtros ativos">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className={`inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 py-0.5 pr-1 pl-2.5 text-foreground ${typography.bodyMuted}`}
        >
          {chip.label}
          <button
            type="button"
            onClick={chip.onRemove}
            aria-label={`Remover filtro ${chip.label}`}
            className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className={`ml-1 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline ${typography.bodyMuted}`}
      >
        Limpar tudo
      </button>
    </div>
  );
}
