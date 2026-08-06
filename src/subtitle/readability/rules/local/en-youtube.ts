import type { ReadabilityRule } from '../../types.ts'

export const enYoutubeRules: ReadabilityRule[] = [
  {
    id: 'en.boundary.long-cue-sentence',
    type: 'boundaryBoost',
    origin: 'local',
    source: 'glarity-local',
    languages: ['en'],
    reason: 'Long English YouTube cues can contain multiple complete sentences and should be split conservatively.',
    weight: 60,
    pattern: /[.!?]\s+[A-Z]/,
  },
]
