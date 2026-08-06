export function resolveSummaryCacheEligibility({ requestName = '' } = {}) {
  return !requestName
    || requestName === 'mainSummary'
    || requestName === 'qaSummary'
    || requestName === 'faqList'
    || String(requestName).indexOf('summary_') === 0
}

export function resolveSummaryCacheType({
  requestData = {},
  fallback = 'youtube_summary',
} = {}) {
  return requestData.summaryType || fallback
}

export function resolveFinalSummaryText(candidate) {
  if (typeof candidate === 'string') return candidate
  if ((candidate == null ? void 0 : candidate.result)) return candidate.result

  const data = candidate == null ? void 0 : candidate.data
  const choices = data == null ? void 0 : data.choices
  const first = choices && choices[0]
  return (first && first.message && first.message.content) || (first && first.text) || ''
}

export function createNamedSummaryPortBridge({ port, name = '' } = {}) {
  if (!port || typeof port.postMessage !== 'function') {
    throw new TypeError('port.postMessage must be a function')
  }

  return {
    postCacheHit(summary) {
      port.postMessage({
        text: summary,
        messageId: 'cache',
        conversationId: 'cache',
        name,
      })
    },

    postAnswer(data = {}) {
      port.postMessage({
        ...data,
        name,
      })
    },

    postError(error) {
      port.postMessage({
        error,
        name,
      })
    },

    postFinalText(text) {
      port.postMessage({
        text,
        messageId: 'final',
        conversationId: 'final',
        name,
      })
    },

    postDone() {
      port.postMessage({
        event: 'DONE',
        name,
      })
    },
  }
}

export default {
  createNamedSummaryPortBridge,
  resolveFinalSummaryText,
  resolveSummaryCacheEligibility,
  resolveSummaryCacheType,
}
