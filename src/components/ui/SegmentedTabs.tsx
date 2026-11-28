import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { focusRing } from './focus';

export interface SegmentedTabOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

export interface SegmentedTabsProps {
  options: SegmentedTabOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Nombre accesible del grupo de pestañas. */
  label: string;
  /** Paneles: `<SegmentedTabs.Panel value="...">`. */
  children?: ReactNode;
  className?: string;
}

/** Figma: `Overlay+Border` (8:3499) en Mis Citas: Próximas · Completadas · Canceladas. */
export function SegmentedTabs({
  options,
  label,
  children,
  className,
  defaultValue,
  ...props
}: SegmentedTabsProps) {
  return (
    <TabsPrimitive.Root
      defaultValue={defaultValue ?? options[0]?.value}
      className={className}
      {...props}
    >
      <TabsPrimitive.List
        aria-label={label}
        className="flex gap-1 rounded-xl border border-surface-high bg-black/60 p-1"
      >
        {options.map((option) => (
          <TabsPrimitive.Trigger
            key={option.value}
            value={option.value}
            className={cn(
              'flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg font-display text-xs font-bold text-outline transition-colors',
              'hover:text-on-surface data-[state=active]:bg-primary data-[state=active]:text-black',
              '[&>svg]:h-4 [&>svg]:w-4',
              focusRing,
            )}
          >
            {option.icon}
            {option.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {children}
    </TabsPrimitive.Root>
  );
}

SegmentedTabs.Panel = function SegmentedTabsPanel({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <TabsPrimitive.Content value={value} className={cn('mt-4', focusRing, className)}>
      {children}
    </TabsPrimitive.Content>
  );
};
