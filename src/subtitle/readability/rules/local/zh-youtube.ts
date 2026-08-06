import type { ReadabilityRule } from '../../types.ts'

export const zhYoutubeRules: ReadabilityRule[] = [
  {
    id: 'zh.boundary.enumeration',
    type: 'boundaryBoost',
    origin: 'local',
    source: 'glarity-local',
    languages: ['zh'],
    reason: 'Chinese enumeration markers often begin a new readable segment in YouTube explainers.',
    weight: 80,
    pattern: /^(?:第[一二三四五六七八九十百千万0-9]+[单弹类项]|首先|其次|最后)/,
  },
  {
    id: 'zh.boundary.topic-shift',
    type: 'boundaryBoost',
    origin: 'local',
    source: 'glarity-local',
    languages: ['zh'],
    reason: 'Topic-shift phrases are good conservative breakpoints for long unpunctuated Chinese cues.',
    weight: 60,
    pattern: /^(?:自从|为什么|更讽刺的是|那么|但是|而且)/,
  },
]
