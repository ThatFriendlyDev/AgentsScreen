import { useEffect, useReducer } from 'react'
import { useStore } from '../../state/store'
import { activity, deriveActivity } from '../../state/sessionActivity'
import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'

/**
 * Reactive activity for a session: re-renders on (throttled) output and on the
 * 1-second tick (so time-based idle/waiting transitions update).
 */
export function useSessionActivity(session: SessionMeta): {
  state: ActivityState
  unread: number
  lastOutputAt: number
} {
  // Subscribing to nowTick re-renders this component every second.
  const nowTick = useStore((s) => s.nowTick)
  const [, bump] = useReducer((c: number) => c + 1, 0)
  useEffect(() => activity.subscribe(session.id, bump), [session.id])
  void nowTick

  const lastOutputAt = activity.lastOutputAt(session.id)
  return {
    state: deriveActivity(session, lastOutputAt, Date.now()),
    unread: activity.unread(session.id),
    lastOutputAt
  }
}
