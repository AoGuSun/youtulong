const EDGE_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'

const SAMPLE_TEXTS = [
  'Hello world',
  'This channel is where I share what I see from the inside.',
]

function withTimeout(ms) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error(`timeout_${ms}ms`)), ms)
  return {
    signal: controller.signal,
    done() {
      clearTimeout(timer)
    },
  }
}

function preview(text, maxLength = 280) {
  return String(text || '').replace(/\s+/g, ' ').slice(0, maxLength)
}

async function readText(response) {
  try {
    return await response.text()
  } catch (error) {
    return `read_text_failed:${error && error.message ? error.message : error}`
  }
}

async function smokeGoogleFree() {
  const timeout = withTimeout(10000)
  const startedAt = Date.now()

  try {
    const url = new URL('https://translate.googleapis.com/translate_a/single')
    url.searchParams.set('client', 'gtx')
    url.searchParams.set('sl', 'en')
    url.searchParams.set('tl', 'zh-CN')
    url.searchParams.set('dt', 't')
    for (const text of SAMPLE_TEXTS) {
      url.searchParams.append('q', text)
    }

    const response = await fetch(url, {
      signal: timeout.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
    })
    const body = await readText(response)

    return {
      provider: 'google-free',
      ok: response.ok,
      status: response.status,
      elapsedMs: Date.now() - startedAt,
      contentType: response.headers.get('content-type') || '',
      preview: preview(body),
    }
  } catch (error) {
    return {
      provider: 'google-free',
      ok: false,
      elapsedMs: Date.now() - startedAt,
      error: error && error.message ? error.message : String(error),
    }
  } finally {
    timeout.done()
  }
}

async function smokeMicrosoftFree() {
  const authTimeout = withTimeout(10000)
  const authStartedAt = Date.now()

  try {
    const authResponse = await fetch('https://edge.microsoft.com/translate/auth', {
      signal: authTimeout.signal,
      headers: {
        'User-Agent': EDGE_UA,
      },
    })
    const token = (await readText(authResponse)).trim()
    const authResult = {
      provider: 'microsoft-auth',
      ok: authResponse.ok,
      status: authResponse.status,
      elapsedMs: Date.now() - authStartedAt,
      contentType: authResponse.headers.get('content-type') || '',
      tokenLength: token.length,
      tokenPreview: token.slice(0, 24),
    }

    if (!authResponse.ok || !token) {
      return {
        auth: authResult,
        translate: {
          provider: 'microsoft-free',
          ok: false,
          error: 'missing_auth_token',
        },
      }
    }

    const translateTimeout = withTimeout(10000)
    const translateStartedAt = Date.now()
    try {
      const url = new URL('https://api-edge.cognitive.microsofttranslator.com/translate')
      url.searchParams.set('api-version', '3.0')
      url.searchParams.set('from', 'en')
      url.searchParams.set('to', 'zh-Hans')

      const translateResponse = await fetch(url, {
        method: 'POST',
        signal: translateTimeout.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': EDGE_UA,
        },
        body: JSON.stringify(SAMPLE_TEXTS.map((Text) => ({ Text }))),
      })
      const body = await readText(translateResponse)

      return {
        auth: authResult,
        translate: {
          provider: 'microsoft-free',
          ok: translateResponse.ok,
          status: translateResponse.status,
          elapsedMs: Date.now() - translateStartedAt,
          contentType: translateResponse.headers.get('content-type') || '',
          preview: preview(body, 360),
        },
      }
    } finally {
      translateTimeout.done()
    }
  } catch (error) {
    return {
      auth: {
        provider: 'microsoft-auth',
        ok: false,
        elapsedMs: Date.now() - authStartedAt,
        error: error && error.message ? error.message : String(error),
      },
      translate: {
        provider: 'microsoft-free',
        ok: false,
        error: 'auth_failed',
      },
    }
  } finally {
    authTimeout.done()
  }
}

const results = {
  purpose: 'R2-P3 subtitle translation free provider smoke test',
  sampleCount: SAMPLE_TEXTS.length,
  google: await smokeGoogleFree(),
  microsoft: await smokeMicrosoftFree(),
}

console.log(JSON.stringify(results, null, 2))
