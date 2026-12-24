export type FollowUpResult = 'Better' | 'Same' | 'Worse' | 'NeedsReferral'

export type FollowUpOption = {
  id: FollowUpResult
  label: string
}

// PLACEHOLDER wording pending clinical review before real-world use
export const FOLLOW_UP_OPTIONS: FollowUpOption[] = [
  { id: 'Better', label: 'Better' },
  { id: 'Same', label: 'About the same' },
  { id: 'Worse', label: 'Worse' },
  { id: 'NeedsReferral', label: 'Needs another referral' },
]

export function getFollowUpOutcomeLabel(result?: string | null): string {
  if (!result) return 'Recorded'
  const matched = FOLLOW_UP_OPTIONS.find((option) => option.id === result)
  return matched ? matched.label : result
}
