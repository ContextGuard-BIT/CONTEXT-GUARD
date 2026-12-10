import { Check, CircleHelp, GitMerge, Minus, X } from 'lucide-react'
import { evidenceStances, sourceRoleLabels } from '../../../constants/evidence.js'

const stanceIcons = { supports: Check, opposes: X, mixed: GitMerge, inconclusive: CircleHelp }

export function EvidenceStance({ stance }) {
  const Icon = stanceIcons[stance] ?? Minus
  const entry = evidenceStances.find(({ id }) => id === stance)
  return <span className={`evidence-badge evidence-badge--${stance ?? 'unknown'}`}><Icon size={14} aria-hidden="true" />{entry?.label ?? 'Stance unavailable'}</span>
}

export function SourceRoleLabel({ role }) {
  return role ? <span className="evidence-provenance">{sourceRoleLabels[role]}</span> : null
}
