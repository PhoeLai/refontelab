import { create } from 'zustand'
import type { AuditResult, AuditProgress, AuditMode } from '@refontelab/types'

interface AuditStore {
  audit: AuditResult | null
  progress: AuditProgress | null
  mode: AuditMode

  setAudit: (audit: AuditResult) => void
  setProgress: (progress: AuditProgress) => void
  setMode: (mode: AuditMode) => void
  reset: () => void
}

export const useAuditStore = create<AuditStore>((set) => ({
  audit: null,
  progress: null,
  mode: 'commercial',

  setAudit: (audit) => set({ audit }),
  setProgress: (progress) => set({ progress }),
  setMode: (mode) => set({ mode }),
  reset: () => set({ audit: null, progress: null }),
}))
