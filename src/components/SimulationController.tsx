'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Zap, ChevronDown, ChevronUp, RotateCcw, SkipForward } from 'lucide-react'
import { cn } from '@/lib/utils'

type Speed = 'paused' | 'slow' | 'normal' | 'fast' | 'turbo'

interface SimEvent {
  label: string
  type:  string
  emoji: string
  time:  string
}

const SPEED_MS: Record<Speed, number> = {
  paused: 0, slow: 8000, normal: 3000, fast: 1000, turbo: 350,
}

const SPEED_OPTS: { key: Speed; label: string; title: string }[] = [
  { key: 'paused', label: '⏸',  title: 'Pause'          },
  { key: 'slow',   label: '🐢', title: 'Slow  (8 s)'    },
  { key: 'normal', label: '▶',  title: 'Normal (3 s)'   },
  { key: 'fast',   label: '⚡', title: 'Fast  (1 s)'    },
  { key: 'turbo',  label: '🚀', title: 'Turbo (0.35 s)' },
]

// Badge classes with Tailwind dark: variant so they work in both themes
const TYPE_BADGE: Record<string, string> = {
  user_register:  'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  user_approve:   'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  task_assign:    'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  task_status:    'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  effort_log:     'bg-purple-500/15 text-purple-600 dark:text-purple-300',
  effort_submit:  'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  effort_approve: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  burnout_update: 'bg-red-500/15 text-red-600 dark:text-red-300',
}

export function SimulationController() {
  const [minimized, setMinimized] = useState(true)
  const [speed,     setSpeed]     = useState<Speed>('paused')
  const [events,    setEvents]    = useState<SimEvent[]>([])
  const [eventIdx,  setEventIdx]  = useState(0)
  const [total,     setTotal]     = useState(25)
  const [busy,      setBusy]      = useState(false)

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    fetch('/api/simulate')
      .then(r => r.json())
      .then(d => { setEventIdx(d.nextIdx ?? 0); setTotal(d.total ?? 25); setEvents(d.log ?? []) })
      .catch(() => {})
  }, [])

  const fireEvent = useCallback(async () => {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/simulate', { method: 'POST' })
      if (!res.ok) return
      const data = await res.json()
      if (data.label) setEvents(prev => [data, ...prev].slice(0, 12))
      setEventIdx(data.nextIdx ?? 0)
      window.dispatchEvent(new CustomEvent('skillforge:sim', { detail: data }))
    } catch {}
    finally { setBusy(false) }
  }, [busy])

  useEffect(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
    if (speed !== 'paused') intervalRef.current = setInterval(fireEvent, SPEED_MS[speed])
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [speed, fireEvent])

  const handleReset = async () => {
    setSpeed('paused')
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
    setBusy(true)
    try {
      await fetch('/api/simulate', { method: 'DELETE' })
      setEventIdx(0); setEvents([])
      window.dispatchEvent(new CustomEvent('skillforge:sim'))
    } finally { setBusy(false) }
  }

  const isRunning = speed !== 'paused'
  const progress  = total > 0 ? Math.round((eventIdx / total) * 100) : 0

  /* ── Minimized pill ──────────────────────────────────────────────────────── */
  if (minimized) {
    return (
      <button
        onClick={() => setMinimized(false)}
        className={cn(
          'fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold shadow-lg transition-all hover:scale-105',
          isRunning
            ? 'bg-indigo-600 text-white shadow-indigo-500/30'
            : 'bg-card text-muted-foreground border border-border shadow-sm',
        )}
      >
        <Zap className={cn('w-3.5 h-3.5', isRunning && 'animate-pulse')} />
        Demo Sim
        {isRunning && <span className="opacity-70 font-mono">{eventIdx}/{total}</span>}
        <ChevronUp className="w-3 h-3 opacity-50" />
      </button>
    )
  }

  /* ── Expanded panel ──────────────────────────────────────────────────────── */
  return (
    <div className="fixed bottom-6 right-6 z-50 w-[280px] rounded-2xl shadow-xl border border-border overflow-hidden select-none bg-card/95 backdrop-blur-md">

      {/* Header — always indigo gradient (brand accent) */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b border-white/10"
        style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' }}
      >
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-indigo-300" />
          <span className="text-sm font-bold text-white">Demo Simulation</span>
          {isRunning && (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE
            </span>
          )}
        </div>
        <button
          onClick={() => setMinimized(true)}
          className="p-1 rounded-lg hover:bg-white/10 transition-colors"
        >
          <ChevronDown className="w-4 h-4 text-white/50" />
        </button>
      </div>

      {/* Progress */}
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-muted-foreground/70">Sequence</span>
          <span className="text-foreground font-mono tabular-nums">{eventIdx} / {total}</span>
        </div>
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${progress}%`, background: 'linear-gradient(90deg, #6366f1, #a78bfa)' }}
          />
        </div>
      </div>

      {/* Speed controls */}
      <div className="px-4 py-3 border-b border-border">
        <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-2">Speed</div>
        <div className="grid grid-cols-5 gap-1">
          {SPEED_OPTS.map(opt => (
            <button
              key={opt.key}
              title={opt.title}
              onClick={() => setSpeed(opt.key)}
              className={cn(
                'py-1.5 rounded-lg text-sm transition-all font-medium',
                speed === opt.key
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recent events */}
      <div className="px-4 py-3 border-b border-border">
        <div className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-2">Recent</div>
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {events.length === 0 ? (
            <p className="text-xs text-muted-foreground/50 italic">Press ▶ or choose a speed to start…</p>
          ) : (
            events.slice(0, 6).map((e, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-sm leading-tight flex-shrink-0 mt-0.5">{e.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground/80 leading-snug line-clamp-2">{e.label}</p>
                  <span className={cn(
                    'inline-block text-[9px] font-medium px-1.5 py-0.5 rounded-full mt-0.5',
                    TYPE_BADGE[e.type] ?? 'bg-muted text-muted-foreground',
                  )}>
                    {e.type.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 py-3 flex items-center gap-2">
        <button
          onClick={fireEvent}
          disabled={busy}
          title="Fire next event immediately"
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-muted hover:bg-muted/80 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
        >
          <SkipForward className="w-3.5 h-3.5" />
          {busy ? 'Running…' : 'Step'}
        </button>
        <button
          onClick={handleReset}
          disabled={busy}
          title="Reset simulation and clean up all demo data"
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-muted hover:bg-red-500/10 text-xs font-medium text-muted-foreground hover:text-red-500 transition-colors disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>
    </div>
  )
}
