const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const apiTestSource = fs.readFileSync(path.join(__dirname, '..', 'api-test.js'), 'utf8')

function createElementFactory(ids) {
  return function createElement(tagName) {
    const element = {
      tagName,
      style: {},
      children: [],
      parentNode: null,
      className: '',
      textContent: '',
      _innerHTML: '',
      appendChild(child) {
        this.children.push(child)
        child.parentNode = this
        if (child.id) ids.set(child.id, child)
        return child
      },
      addEventListener() {},
      querySelector() {
        return null
      },
      set innerHTML(value) {
        this._innerHTML = value
      },
      get innerHTML() {
        return this._innerHTML
      },
      get firstElementChild() {
        return this.children[0] || null
      },
    }

    Object.defineProperty(element, 'id', {
      get() {
        return this._id || ''
      },
      set(value) {
        this._id = value
        if (value) ids.set(value, this)
      },
    })

    return element
  }
}

async function runApiStatusPanelWithConfigs(configs) {
  const ids = new Map()
  const createElement = createElementFactory(ids)
  const pane = createElement('div')
  pane.appendChild(createElement('section'))
  const fetchCalls = []

  const context = {
    console,
    document: {
      readyState: 'complete',
      body: createElement('body'),
      head: createElement('head'),
      createElement,
      getElementById(id) {
        return ids.get(id) || null
      },
      querySelector(selector) {
        return selector === '[id$="-panel-provider"]' ? pane : null
      },
      addEventListener() {},
    },
    chrome: {
      storage: {
        local: {
          get(_key, callback) {
            callback({ configs })
          },
        },
      },
    },
    fetch(url, options) {
      fetchCalls.push({ url, options })
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    },
    MutationObserver: class {
      observe() {}
    },
    requestAnimationFrame(callback) {
      callback()
      return 0
    },
    setTimeout(callback) {
      callback()
      return 0
    },
  }

  vm.runInNewContext(apiTestSource, context, { filename: 'api-test.js' })
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()

  return fetchCalls
}

test('API Status panel uses explicit provider apiUrl when testing compatible providers', async () => {
  const fetchCalls = await runApiStatusPanelWithConfigs({
    configs: {
      qwen: {
        apiKey: 'test-key',
        model: 'qwen-next',
        apiUrl: 'https://api.example.com/qwen/chat/completions',
      },
    },
  })

  assert.equal(fetchCalls.length, 1)
  assert.equal(fetchCalls[0].url, 'https://api.example.com/qwen/chat/completions')
  assert.equal(JSON.parse(fetchCalls[0].options.body).model, 'qwen-next')
})

test('API Status panel sends custom DeepSeek model names literally without thinking payload', async () => {
  const fetchCalls = await runApiStatusPanelWithConfigs({
    configs: {
      deepseek: {
        apiKey: 'test-key',
        model: 'deepseek-v5-flash',
        apiUrl: 'https://api.example.com/deepseek/chat/completions',
      },
    },
  })

  assert.equal(fetchCalls.length, 1)
  assert.equal(fetchCalls[0].url, 'https://api.example.com/deepseek/chat/completions')

  const body = JSON.parse(fetchCalls[0].options.body)
  assert.equal(body.model, 'deepseek-v5-flash')
  assert.equal(Object.prototype.hasOwnProperty.call(body, 'thinking'), false)
})
