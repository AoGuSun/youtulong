import type { BoundaryInfo, ReadabilityLanguage } from './types.ts'

export function createBoundaryInfo(
  language: ReadabilityLanguage,
  score: number,
  reasons: string[],
): BoundaryInfo {
  return {
    language,
    score,
    reasons: reasons.length ? reasons : ['readability.end'],
  }
}

export function hasStrongTerminalBoundary(text: string): boolean {
  const next = String(text || '').trim()
  if (!next) return false
  const terminalSource = next.replace(/["'”’)\]]+$/g, '')
  if (isProtectedTrailingPeriod(terminalSource)) return false
  return /[。！？!?؟.]$/.test(terminalSource)
}

export function isProtectedTrailingPeriod(text: string): boolean {
  const token = String(text || '').trim().split(/\s+/).pop() || ''
  if (/^(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc)\.$/i.test(token)) return true
  if (/^\d+(?:\.\d+)+\.?$/.test(token)) return true
  if (/(?:\b[A-Z]\.){2,}$/i.test(token)) return true
  return false
}
