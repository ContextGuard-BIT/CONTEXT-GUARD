export const evidenceStances = [
  { id: 'supports', label: 'Supports claim', filter: 'Supporting', count: 'Supporting passages' },
  { id: 'opposes', label: 'Opposes claim', filter: 'Opposing', count: 'Opposing passages' },
  { id: 'mixed', label: 'Mixed evidence', filter: 'Mixed', count: 'Mixed passages' },
  { id: 'inconclusive', label: 'Inconclusive evidence', filter: 'Inconclusive', count: 'Inconclusive passages' },
]

export const sourceRoleLabels = {
  confirmed_original: 'Confirmed original source',
  user_provided_original: 'User-provided source',
  related_retrieved: 'Related retrieved source',
}

export const evidenceSorts = [
  { id: 'backend', label: 'Backend order' },
  { id: 'relevance', label: 'Highest relevance', field: 'relevance', direction: -1 },
  { id: 'credibility', label: 'Highest credibility', field: 'credibility', direction: -1 },
  { id: 'newest', label: 'Newest publication date', field: 'publicationDate', direction: -1 },
  { id: 'oldest', label: 'Oldest publication date', field: 'publicationDate', direction: 1 },
]
