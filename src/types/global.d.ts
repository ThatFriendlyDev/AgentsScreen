import type { AgentAPI } from './ipc'

declare global {
  interface Window {
    /** Typed bridge to the main process, injected by the preload script. */
    agentAPI: AgentAPI
  }
}

export {}
