import { createPageRuntimeBridge } from './page-runtime.js'
import {
  buildSummaryCacheKey,
  resolveSummaryPromptContext,
  resolveSummaryPromptHash,
  resolveSummaryPromptSignature,
  resolveYouTubeSummaryCategory,
} from './request-assembly.js'
import {
  createQaSessionAdapter,
  createSummarySessionAdapter,
  resolveQaSessionState,
  resolveSummarySessionState,
} from './session-adapter.js'

const contentScriptRuntime = {
  createPageRuntimeBridge,
  createQaSessionAdapter,
  createSummarySessionAdapter,
  resolveQaSessionState,
  resolveSummaryPromptContext,
  resolveSummaryPromptSignature,
  resolveSummaryPromptHash,
  resolveSummarySessionState,
  resolveYouTubeSummaryCategory,
  buildSummaryCacheKey,
}

export {
  buildSummaryCacheKey,
  createQaSessionAdapter,
  createPageRuntimeBridge,
  createSummarySessionAdapter,
  resolveQaSessionState,
  resolveSummaryPromptContext,
  resolveSummaryPromptHash,
  resolveSummaryPromptSignature,
  resolveSummarySessionState,
  resolveYouTubeSummaryCategory,
}

if (typeof globalThis !== 'undefined') {
  globalThis.GlarityContentScriptRuntime = contentScriptRuntime
}

export default contentScriptRuntime
