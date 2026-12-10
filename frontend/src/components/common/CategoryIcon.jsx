import { Equal, Maximize2, Minus, ShieldCheck, X } from 'lucide-react'

const icons = {
  preserved: ShieldCheck, omitted: Minus, exaggerated: Maximize2, contradicted: X, numerical_distortion: Equal,
}

export function CategoryIcon({ category, size = 22 }) {
  const Icon = icons[category]
  return Icon ? <Icon size={size} aria-hidden="true" /> : null
}
