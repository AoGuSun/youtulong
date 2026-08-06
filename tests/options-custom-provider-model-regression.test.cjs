const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '..', 'options.js'), 'utf8')
const customModelBlock = source.slice(
  source.indexOf(';(()=>{try{if(window.__youtulongCustomProviderModelOptionsBound'),
)

test('options provider model dropdown exposes custom option and modal copy', () => {
  assert.match(source, /自定义模型/)
  assert.match(source, /保存并使用/)
  assert.match(source, /模型名称/)
  assert.match(source, /请求地址/)
  assert.match(source, /customModels/)
  assert.match(source, /resolveProviderRequestUrl/)
  assert.match(source, /buildProviderRequestUrlPatch/)
  assert.match(source, /youtulong-custom-model-dropdown-option/)
  assert.match(source, /youtulong-custom-model-delete/)
  assert.match(source, /删除自定义模型/)
  assert.match(source, /自定义\.\.\./)
})

test('options provider custom model flow stays scoped to compatible providers', () => {
  assert.match(source, /deepseek/)
  assert.match(source, /qwen/)
  assert.match(source, /moonshot/)
  assert.match(source, /minimax/)
})

test('options custom model integration does not mount external custom buttons', () => {
  assert.doesNotMatch(source, /createActionArea/)
  assert.doesNotMatch(source, /mountCustomModelActions/)
  assert.doesNotMatch(source, /\.youtulong-custom-model-actions\{/)
  assert.doesNotMatch(source, /\+ 自定义模型/)
})

function createTestElement(tagName, className = '', textContent = '') {
  const element = {
    tagName: tagName.toUpperCase(),
    className,
    textContent,
    children: [],
    parentElement: null,
    parentNode: null,
    dataset: {},
    style: {},
    attributes: {},
    value: '',
    type: '',
    innerHTMLValue: '',
    appendChild(child) {
      this.children.push(child)
      child.parentElement = this
      child.parentNode = this
      return child
    },
    remove() {
      if (!this.parentElement) return
      this.parentElement.children = this.parentElement.children.filter((child) => child !== this)
      this.parentElement = null
      this.parentNode = null
    },
    addEventListener(type, handler) {
      this[`on${type}`] = handler
    },
    setAttribute(name, value) {
      this.attributes[name] = value
      if (name === 'class') this.className = value
      else this[name] = value
    },
    focus() {
      this.focused = true
    },
    closest(selector) {
      let node = this
      while (node) {
        if (matchesSelector(node, selector)) return node
        node = node.parentElement
      }
      return null
    },
    querySelector(selector) {
      return findAll(this, selector)[0] || null
    },
    querySelectorAll(selector) {
      return findAll(this, selector)
    },
    get innerHTML() {
      return this.innerHTMLValue
    },
    set innerHTML(markup) {
      this.innerHTMLValue = markup
      this.children = []
      buildModalChildrenFromMarkup(this, markup)
    },
  }

  return element
}

function buildModalChildrenFromMarkup(element, markup) {
  if (!/youtulong-custom-model-title/.test(markup)) return

  const title = createTestElement('h3', 'youtulong-custom-model-title', '自定义模型')
  element.appendChild(title)

  const providerReadonly = createTestElement('div', 'youtulong-custom-model-readonly')
  element.appendChild(providerReadonly)

  for (const role of ['apiKey', 'requestUrl', 'modelName', 'displayName']) {
    const input = createTestElement('input')
    input.dataset.role = role
    element.appendChild(input)
  }

  const error = createTestElement('div', 'youtulong-custom-model-error')
  error.dataset.role = 'error'
  element.appendChild(error)

  const cancel = createTestElement('button')
  cancel.dataset.role = 'cancel'
  element.appendChild(cancel)

  const save = createTestElement('button', 'primary')
  save.dataset.role = 'save'
  element.appendChild(save)
}

function matchesSelector(element, selector) {
  return selector.split(',').some((part) => matchesSimpleSelector(element, part.trim()))
}

function matchesSimpleSelector(element, selector) {
  if (!selector) return false
  if (selector === 'button') return element.tagName === 'BUTTON'
  if (selector === 'input') return element.tagName === 'INPUT'
  if (selector === 'select') return element.tagName === 'SELECT'
  if (selector === 'div') return element.tagName === 'DIV'
  if (selector === 'span') return element.tagName === 'SPAN'
  if (selector === 'label') return element.tagName === 'LABEL'
  if (/^h[1-5]$/.test(selector)) return element.tagName === selector.toUpperCase()
  if (selector.startsWith('.')) return String(element.className || '').split(/\s+/).includes(selector.slice(1))
  if (selector === '[data-role="apiKey"]') return element.dataset && element.dataset.role === 'apiKey'
  if (selector === '[data-role="requestUrl"]') return element.dataset && element.dataset.role === 'requestUrl'
  if (selector === '[data-role="modelName"]') return element.dataset && element.dataset.role === 'modelName'
  if (selector === '[data-role="displayName"]') return element.dataset && element.dataset.role === 'displayName'
  if (selector === '[data-role="error"]') return element.dataset && element.dataset.role === 'error'
  if (selector === '[data-role="cancel"]') return element.dataset && element.dataset.role === 'cancel'
  if (selector === '[data-role="save"]') return element.dataset && element.dataset.role === 'save'
  if (selector === '[data-youtulong-custom-model-provider]') {
    return element.dataset && Object.hasOwn(element.dataset, 'youtulongCustomModelProvider')
  }
  return false
}

function walk(element, visit) {
  for (const child of element.children || []) {
    visit(child)
    walk(child, visit)
  }
}

function findAll(root, selector) {
  const results = []
  walk(root, (node) => {
    if (matchesSelector(node, selector)) results.push(node)
  })
  return results
}

async function runCustomModelBlock({ storageState }) {
  const root = createTestElement('main')
  const createdStyles = []
  const storageWrites = []
  const context = {
    window: {},
    document: {
      documentElement: root,
      body: root,
      head: {
        appendChild(node) {
          createdStyles.push(node)
          return node
        },
      },
      readyState: 'complete',
      createElement(tagName) {
        return createTestElement(tagName)
      },
      getElementById() {
        return null
      },
      querySelectorAll(selector) {
        return root.querySelectorAll(selector)
      },
      querySelector(selector) {
        return root.querySelector(selector)
      },
      addEventListener() {},
    },
    chrome: {
      storage: {
        local: {
          get(_keys, callback) {
            callback(storageState)
          },
          set(patch, callback) {
            storageWrites.push(patch)
            if (callback) callback()
          },
        },
        onChanged: {
          addListener() {},
        },
      },
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    setTimeout(callback) {
      callback()
      return 0
    },
    URL,
    console,
  }

  vm.runInNewContext(customModelBlock, context, { filename: 'options-custom-model-block.js' })
  await Promise.resolve()
  await Promise.resolve()
  return { context, root, storageWrites }
}

test('selecting the custom model dropdown option opens the modal with saved provider defaults', async () => {
  const { context, root } = await runCustomModelBlock({
    storageState: {
      configs: {
        configs: {
          deepseek: {
            apiKey: 'existing-deepseek-key',
            apiUrl: 'https://api.deepseek.example/v1/chat/completions',
          },
        },
      },
    },
  })

  await context.window.youtulongOpenCustomProviderModelModal('deepseek')

  const modal = root.querySelector('.youtulong-custom-model-modal')
  assert.ok(modal)
  assert.equal(modal.querySelector('.youtulong-custom-model-readonly').textContent, 'DeepSeek')
  assert.equal(modal.querySelector('[data-role="apiKey"]').value, 'existing-deepseek-key')
  assert.equal(
    modal.querySelector('[data-role="requestUrl"]').value,
    'https://api.deepseek.example/v1/chat/completions',
  )
  assert.equal(modal.querySelector('[data-role="modelName"]').focused, true)
})

test('saving a custom model writes the real model name and never stores the dropdown sentinel', async () => {
  const { context, storageWrites } = await runCustomModelBlock({
    storageState: {
      configs: {
        configs: {
          deepseek: {
            apiKey: 'existing-deepseek-key',
            apiUrl: 'https://api.deepseek.com/chat/completions',
          },
        },
      },
    },
  })

  const ok = await context.window.youtulongSaveCustomProviderModel(
    'deepseek',
    {
      apiKey: 'new-key',
      requestUrl: 'https://api.deepseek.com/chat/completions',
      modelName: 'deepseek-v5-flash',
      displayName: '',
    },
    true,
    null,
  )

  assert.equal(ok.model, 'deepseek-v5-flash')
  const write = storageWrites.at(-1)
  assert.ok(write)
  assert.equal(write.configs.configs.deepseek.model, 'deepseek-v5-flash')
  assert.equal(write.configs.configs.deepseek.apiKey, 'new-key')
  assert.notEqual(write.configs.configs.deepseek.model, '__youtulong_custom_model__')
  assert.equal(write.configs.configs.deepseek.customModels.length, 1)
  assert.equal(write.configs.configs.deepseek.customModels[0].model, 'deepseek-v5-flash')
  assert.equal(write.configs.configs.deepseek.customModels[0].label, 'deepseek-v5-flash')
})

test('deleting a custom model removes only that model and falls back when it is selected', async () => {
  const { context, storageWrites } = await runCustomModelBlock({
    storageState: {
      configs: {
        configs: {
          deepseek: {
            apiKey: 'existing-deepseek-key',
            apiUrl: 'https://api.deepseek.com/chat/completions',
            model: 'deepseek-v5-flash',
            customModels: [
              { model: 'deepseek-v5-flash', label: 'deepseek-v5-flash' },
              { model: 'deepseek-v6-flash', label: 'deepseek-v6-flash' },
            ],
          },
        },
      },
    },
  })

  const savedConfig = await context.window.youtulongDeleteCustomProviderModel(
    'deepseek',
    'deepseek-v5-flash',
  )

  assert.equal(savedConfig.model, 'deepseek-v4-flash')
  assert.equal(savedConfig.apiKey, 'existing-deepseek-key')
  assert.equal(savedConfig.apiUrl, 'https://api.deepseek.com/chat/completions')
  assert.deepEqual(savedConfig.customModels, [
    { model: 'deepseek-v6-flash', label: 'deepseek-v6-flash' },
  ])

  const write = storageWrites.at(-1)
  assert.ok(write)
  assert.equal(write.configs.configs.deepseek.model, 'deepseek-v4-flash')
  assert.equal(write.configs.configs.deepseek.customModels.length, 1)
  assert.equal(write.configs.configs.deepseek.customModels[0].model, 'deepseek-v6-flash')
})

test('deleting a built-in model is ignored when it is not in customModels', async () => {
  const { context, storageWrites } = await runCustomModelBlock({
    storageState: {
      configs: {
        configs: {
          deepseek: {
            model: 'deepseek-v4-flash',
            customModels: [
              { model: 'deepseek-v5-flash', label: 'deepseek-v5-flash' },
            ],
          },
        },
      },
    },
  })

  const savedConfig = await context.window.youtulongDeleteCustomProviderModel(
    'deepseek',
    'deepseek-v4-flash',
  )

  assert.equal(savedConfig, false)
  assert.equal(storageWrites.length, 0)
})
