import type { LanguageProfile } from '../../types.ts'
import { commonRules } from '../common.ts'
import { zhYoutubeRules } from '../local/zh-youtube.ts'

export const zhProfile: LanguageProfile = {
  language: 'zh',
  minChars: 24,
  softMaxChars: 90,
  hardMaxChars: 140,
  rules: [...commonRules, ...zhYoutubeRules],
}
