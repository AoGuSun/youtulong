function readString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

export function buildSubtitleLlmPrompt({
  segments = [],
  sourceLang = 'auto',
  targetLang = 'zh-CN',
} = {}) {
  const lines = (Array.isArray(segments) ? segments : [])
    .map((segment, index) => `${index + 1}. ${readString(segment && segment.text)}`)
    .filter(line => !/^\d+\.\s*$/.test(line))

  return [
    '你是字幕翻译器。',
    `源语言：${readString(sourceLang, 'auto') || 'auto'}`,
    `目标语言：${readString(targetLang, 'zh-CN') || 'zh-CN'}`,
    '要求：只返回编号翻译；不要解释；不要合并、拆分、改序或遗漏编号；每一行格式为“1. 译文”。',
    '',
    '待翻译字幕：',
    ...lines,
  ].join('\n')
}

export function parseNumberedTranslationOutput(output = '', expectedCount = 0) {
  const text = readString(output)
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const byIndex = new Map()

  for (const line of lines) {
    const match = line.match(/^(\d+)[\.)、\]]?\s*(.*)$/)
    if (!match) continue
    const index = Number(match[1]) - 1
    if (index < 0 || index >= expectedCount) continue
    byIndex.set(index, match[2].trim())
  }

  if (byIndex.size !== expectedCount) {
    throw new Error('existing_llm_translation_count_mismatch')
  }

  return Array.from({ length: expectedCount }, (_, index) => byIndex.get(index) || '')
}
