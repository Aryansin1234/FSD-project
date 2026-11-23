'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface AppSelectOption {
  value: string
  label: string
  disabled?: boolean
}

interface AppSelectProps {
  value: string
  onChange: (value: string) => void
  options: AppSelectOption[]
  placeholder?: string
  /** Label for the first "none selected" option (renders as an item with value '') */
  emptyLabel?: string
  required?: boolean
  disabled?: boolean
  className?: string
  size?: 'sm' | 'default'
}

export function AppSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  emptyLabel,
  required,
  disabled,
  className,
  size = 'default',
}: AppSelectProps) {
  const [open,        setOpen]        = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedOpt   = options.find(o => o.value === value)
  const isPlaceholder = !selectedOpt && !emptyLabel
  const displayLabel  = selectedOpt?.label ?? (value === '' && emptyLabel ? emptyLabel : placeholder)

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Keyboard navigation
  useEffect(() => {
    if (!open) return
    const allOpts = emptyLabel
      ? [{ value: '', label: emptyLabel }, ...options]
      : options

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); return }
      if (e.key === 'ArrowDown') { e.preventDefault(); setHighlighted(h => Math.min(h + 1, allOpts.length - 1)) }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)) }
      if (e.key === 'Enter' && highlighted >= 0) { onChange(allOpts[highlighted].value); setOpen(false) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, highlighted, options, emptyLabel, onChange])

  useEffect(() => { if (!open) setHighlighted(-1) }, [open])

  const triggerClass = size === 'sm'
    ? 'h-8 px-2.5 text-xs'
    : 'h-10 px-3.5 text-sm'

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {/* Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(o => !o)}
        className={cn(
          'w-full flex items-center justify-between gap-2 rounded-xl border border-border bg-background',
          'focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/50 transition-all',
          triggerClass,
          isPlaceholder ? 'text-muted-foreground' : 'text-foreground',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        )}
      >
        <span className="flex-1 text-left truncate">{displayLabel}</span>
        <ChevronDown className={cn(
          'w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-150',
          open && 'rotate-180',
        )} />
      </button>

      {/* Dropdown list */}
      {open && (
        <div
          className="absolute z-[200] mt-1.5 w-full rounded-xl border border-border bg-popover shadow-xl overflow-hidden"
          style={{ maxHeight: 240, overflowY: 'auto' }}
        >
          {/* Empty / none option */}
          {emptyLabel && (
            <Opt
              label={emptyLabel}
              selected={value === ''}
              active={highlighted === 0}
              muted
              onHover={() => setHighlighted(0)}
              onSelect={() => { onChange(''); setOpen(false) }}
            />
          )}

          {options.length === 0 && (
            <div className="px-3 py-2.5 text-sm text-muted-foreground italic">No options</div>
          )}

          {options.map((opt, i) => {
            const idx = emptyLabel ? i + 1 : i
            return (
              <Opt
                key={opt.value}
                label={opt.label}
                selected={value === opt.value}
                active={highlighted === idx}
                disabled={opt.disabled}
                onHover={() => setHighlighted(idx)}
                onSelect={() => { onChange(opt.value); setOpen(false) }}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

function Opt({ label, selected, active, disabled, muted, onSelect, onHover }: {
  label: string; selected: boolean; active: boolean;
  disabled?: boolean; muted?: boolean;
  onSelect: () => void; onHover: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseEnter={onHover}
      onClick={onSelect}
      className={cn(
        'w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors',
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer',
        active && !disabled ? 'bg-muted' : 'hover:bg-muted/60',
        selected ? 'font-medium text-foreground' : muted ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      <span className="flex-1 truncate">{label}</span>
      {selected && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
    </button>
  )
}
