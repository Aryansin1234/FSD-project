'use client'
import { useEffect, useRef } from 'react'

/**
 * Register a callback that fires whenever a simulation event completes.
 * Uses a ref so the listener never needs to be re-registered even when
 * the callback changes (e.g. after fetchData is re-created by useCallback).
 */
export function useSimRefresh(callback: () => void) {
  const ref = useRef(callback)
  ref.current = callback

  useEffect(() => {
    const handler = () => ref.current()
    window.addEventListener('skillforge:sim', handler)
    return () => window.removeEventListener('skillforge:sim', handler)
  }, [])
}
