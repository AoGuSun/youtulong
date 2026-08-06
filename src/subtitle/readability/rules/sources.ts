import type { RuleSource } from '../types.ts'

export const RULE_SOURCES: Record<RuleSource, string> = {
  'pySBD-inspired': 'Borrowed idea from pySBD abbreviation and sentence-boundary protection, rewritten as lightweight local rules.',
  'pragmatic-inspired': 'Borrowed idea from Pragmatic Segmenter golden-rule categories, rewritten as local fixtures and protections.',
  'glarity-local': 'Glarity YouTube subtitle readability rule verified by project golden samples.',
}
