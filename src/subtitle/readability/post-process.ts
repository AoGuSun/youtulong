import type { ReadableTranscriptEntry } from './types.ts'

export function removeEmptyReadableEntries(entries: ReadableTranscriptEntry[]): ReadableTranscriptEntry[] {
  return entries.filter((entry) => String(entry.text || '').trim())
}
