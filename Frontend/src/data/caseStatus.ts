export type CaseStatus = 'Waiting' | 'Accepted' | 'Completed' | 'Cancelled'

export type CaseFilterGroup = 'active' | 'completed' | 'cancelled'

const STATUS_LABELS: Record<CaseStatus, string> = {
  Waiting: 'Waiting for a specialist',
  Accepted: 'Specialist is reviewing',
  Completed: 'Advice received',
  Cancelled: 'Cancelled',
}

const STATUS_GROUPS: Record<CaseStatus, CaseFilterGroup> = {
  Waiting: 'active',
  Accepted: 'active',
  Completed: 'completed',
  Cancelled: 'cancelled',
}

export function getCaseStatusLabel(status: CaseStatus): string {
  return STATUS_LABELS[status] ?? status
}

export function getCaseFilterGroup(status: CaseStatus): CaseFilterGroup {
  return STATUS_GROUPS[status] ?? 'active'
}
