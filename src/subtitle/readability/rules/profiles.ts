import type { LanguageProfile, ReadabilityLanguage } from '../types.ts'
import { enProfile } from './languages/en.ts'
import { jaProfile } from './languages/ja.ts'
import { koProfile } from './languages/ko.ts'
import { zhProfile } from './languages/zh.ts'

export const genericProfile: LanguageProfile = {
  language: 'generic',
  minChars: 40,
  softMaxChars: 300,
  hardMaxChars: 600,
  rules: [],
}

const profiles: Record<ReadabilityLanguage, LanguageProfile> = {
  zh: zhProfile,
  en: enProfile,
  ja: jaProfile,
  ko: koProfile,
  generic: genericProfile,
}

export function getLanguageProfile(language: ReadabilityLanguage): LanguageProfile {
  return profiles[language] || genericProfile
}
