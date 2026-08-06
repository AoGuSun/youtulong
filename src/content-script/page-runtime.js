export function createPageRuntimeBridge(options = {}) {
  const getPromptHash = (options == null ? void 0 : options.getPromptHash) || (() => '')
  const getSummaryType = (options == null ? void 0 : options.getSummaryType) || (() => '')
  const getVideoId = (options == null ? void 0 : options.getVideoId) || (() => '')
  const getUrl = (options == null ? void 0 : options.getUrl) || (() => window.location.href)

  const buildSummaryRuntime = () => {
    const url = getUrl()
    return {
      url,
      videoId: getVideoId(url) || '',
      promptHash: getPromptHash(),
      summaryType: getSummaryType() || 'youtube_summary',
    }
  }

  return {
    buildSummaryRuntime,
    mergeRuntime(payload) {
      return Object.assign({}, payload || {}, buildSummaryRuntime())
    },
  }
}

export default {
  createPageRuntimeBridge,
}
