import type { LanguageProfile } from '../../types.ts'
import { commonRules } from '../common.ts'
import { jaYoutubeRules } from '../local/ja-youtube.ts'

export const jaProfile: LanguageProfile = {
  language: 'ja',
  minChars: 16,
  softMaxChars: 50,
  hardMaxChars: 120,
  rules: [...commonRules, ...jaYoutubeRules],
}
