import type { LanguageProfile, NormalizedSubtitleEvent, ReadabilityLanguage } from './types.ts'
import { getLanguageProfile } from './rules/profiles.ts'

export function normalizeReadabilityLanguage(language?: string): ReadabilityLanguage {
  const next = String(language || '').toLowerCase()
  if (next.startsWith('zh')) return 'zh'
  if (next.startsWith('en')) return 'en'
  if (next.startsWith('ja') || next === 'jp') return 'ja'
  if (next.startsWith('ko') || next === 'kr') return 'ko'
  return 'generic'
}

export function inferReadabilityLanguage(entries: NormalizedSubtitleEvent[]): ReadabilityLanguage {
  const text = entries.map((entry) => String(entry.text || '')).join(' ')
  if (/[\u3040-\u30ff]/.test(text)) return 'ja'
  if (/[\uac00-\ud7af]/.test(text)) return 'ko'
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh'
  if (/[a-z]/i.test(text)) return 'en'
  return 'generic'
}

export function resolveLanguageProfile(
  entries: NormalizedSubtitleEvent[],
  language?: string,
): LanguageProfile {
  const normalized = normalizeReadabilityLanguage(language)
  return getLanguageProfile(normalized === 'generic' ? inferReadabilityLanguage(entries) : normalized)
}
