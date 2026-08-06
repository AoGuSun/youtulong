function buildDefaultBootstrapState() {
  return {
    isLogged: false,
    isChat: false,
    isFreePlan: false,
    chatgptToken: '',
  }
}

function buildResult(providerInstance, bootstrapState = {}) {
  return {
    providerInstance,
    bootstrapState: {
      ...buildDefaultBootstrapState(),
      ...bootstrapState,
    },
  }
}

function isQaSummary(summaryContentName = '') {
  return summaryContentName === 'qaSummary' || summaryContentName === 'aiAsk'
}

export async function createLegacyProviderBootstrapAdapter({
  providerName = '',
  storageResult = {},
  fpId = '',
  summaryContentName = '',
  getLocalState,
  getChatGptToken,
  normalizeOpenAiKeys,
  createGlarityProvider,
  createChatGptProvider,
  createOpenAiProvider,
  createAzureProvider,
  createGoogleProvider,
  createClaudeWebProvider,
} = {}) {
  const configs = (storageResult && storageResult.configs) || {}

  if (providerName === 'glarity') {
    if (typeof getLocalState !== 'function' || typeof createGlarityProvider !== 'function') {
      return null
    }

    const localState = (await getLocalState()) || {}
    const token = localState.token || fpId || ''

    return buildResult(createGlarityProvider(token), {
      isLogged: !!localState.token,
      isChat: isQaSummary(summaryContentName),
    })
  }

  if (providerName === 'chatgpt') {
    if (typeof getChatGptToken !== 'function' || typeof createChatGptProvider !== 'function') {
      return null
    }

    const chatgptToken = (await getChatGptToken()) || ''

    return buildResult(createChatGptProvider(chatgptToken), {
      chatgptToken,
    })
  }

  if (providerName === 'openai') {
    if (typeof createOpenAiProvider !== 'function') return null
    const openAiConfig = configs.openai || {}
    const model = openAiConfig.model || ''
    const apiKey =
      typeof normalizeOpenAiKeys === 'function'
        ? normalizeOpenAiKeys({ keys: openAiConfig.apiKey })
        : openAiConfig.apiKey

    if (!apiKey) {
      throw new Error('apiKey is required')
    }
    if (!model) {
      throw new Error('model is required')
    }

    return buildResult(createOpenAiProvider(apiKey, model))
  }

  if (providerName === 'azure') {
    if (typeof createAzureProvider !== 'function') return null
    const azureConfig = configs.azure || {}
    const { apiKey = '', apiHost = '', apiDeploymentName = '', apiVersion = '' } = azureConfig

    if (!apiKey) {
      throw new Error('Azure API Key is required')
    }
    if (!apiHost) {
      throw new Error('Azure Endpoint is required')
    }
    if (!apiDeploymentName) {
      throw new Error('Azure Deployment Name is required')
    }

    return buildResult(createAzureProvider(apiKey, apiHost, apiDeploymentName, apiVersion))
  }

  if (providerName === 'google') {
    if (typeof createGoogleProvider !== 'function') return null
    const googleConfig = configs.google || {}

    if (!googleConfig.apiKey) {
      throw new Error('Google API Key is required')
    }

    return buildResult(createGoogleProvider(googleConfig.apiKey))
  }

  if (providerName === 'claudeWeb') {
    if (typeof createClaudeWebProvider !== 'function') return null
    return buildResult(createClaudeWebProvider())
  }

  return null
}

export default {
  createLegacyProviderBootstrapAdapter,
}
