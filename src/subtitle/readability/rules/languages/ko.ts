import type { LanguageProfile } from '../../types.ts'
import { commonRules } from '../common.ts'
import { koYoutubeRules } from '../local/ko-youtube.ts'

export const koProfile: LanguageProfile = {
  language: 'ko',
  minChars: 45,
  softMaxChars: 55,
  hardMaxChars: 120,
  rules: [...commonRules, ...koYoutubeRules],
}
