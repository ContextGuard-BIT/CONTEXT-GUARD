export const analyzerLimits = {
  text: 5000,
  headline: 300,
  imageBytes: 10 * 1024 * 1024,
}

export function resolveAnalyzerLimits(overrides) {
  return Object.fromEntries(Object.entries(analyzerLimits).map(([key, fallback]) => {
    const value = overrides?.[key]
    return [key, Number.isSafeInteger(value) && value > 0 ? value : fallback]
  }))
}

export const imageTypes = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
}

export const imageAccept = Object.entries(imageTypes).flatMap(([type, extensions]) => [type, ...extensions]).join(',')

export const educationalClaims = {
  text: 'The city’s weekend bus pilot made every route faster.',
  headline: 'Campus garden doubles this year’s harvest',
}

export const emptyAnalyzerDraft = {
  text: '',
  headline: '',
  url: '',
  file: null,
  fileReady: false,
  sourceMode: 'automatic',
  sourceUrl: '',
  sourcePassage: '',
}
