import type { LanguageProfile } from '../../types.ts'
import { commonRules } from '../common.ts'
import { enPysbdSeedRules } from '../mature/en-pysbd-seed.ts'
import { enPragmaticSeedRules } from '../mature/en-pragmatic-seed.ts'
import { enYoutubeRules } from '../local/en-youtube.ts'

export const enProfile: LanguageProfile = {
  language: 'en',
  minChars: 30,
  softMaxChars: 300,
  hardMaxChars: 600,
  rules: [...commonRules, ...enPysbdSeedRules, ...enPragmaticSeedRules, ...enYoutubeRules],
}
