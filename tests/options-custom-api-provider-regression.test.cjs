const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')

test('options.js exposes custom API provider radio and form fields', () => {
  const text = fs.readFileSync(path.join(root, 'options.js'), 'utf8')
  assert.match(text, /value:"custom"/)
  assert.match(text, /key:"custom"/)
  assert.match(text, /自定义 API/)
  assert.match(text, /providerType:"custom",key:"apiUrl"/)
  assert.match(text, /providerType:"custom",key:"model"/)
  assert.match(text, /providerType:"custom",key:"apiKey"/)
  assert.match(text, /请填写自定义 API 请求地址/)
  assert.match(text, /custom:\{model:"",apiKey:"",apiUrl:""\}/)
  assert.match(text, /\["glarity","deepseek","qwen","moonshot","minimax","openai","gemini","custom"\]/)
  assert.match(text, /apiUrl:ke\(\(\(C0=/)
})

test('background.js routes custom provider through compatible chat stream', () => {
  const text = fs.readFileSync(path.join(root, 'background.js'), 'utf8')
  assert.match(text, /n==="minimax"\|\|n==="custom"/)
  assert.match(text, /createCompatibleChatStreamProvider/)
})

test('content-script maps custom provider to User.png brand icon', () => {
  const text = fs.readFileSync(path.join(root, 'content-script.js'), 'utf8')
  assert.match(text, /custom:\s*"images\/models\/User\.png"/)
  assert.equal(fs.existsSync(path.join(root, 'images/models/User.png')), true)
})

test('provider-config defaults include custom OpenAI-compatible slot', () => {
  const text = fs.readFileSync(path.join(root, 'src/options/provider-config.js'), 'utf8')
  assert.match(text, /custom:\s*\{\s*model:\s*''/)
  assert.match(text, /apiUrl:\s*''/)
})

test('OpenAI and Gemini model dropdowns include custom model entry like other providers', () => {
  const text = fs.readFileSync(path.join(root, 'options.js'), 'utf8')
  assert.match(text, /customModelProviders=\["deepseek","qwen","moonshot","minimax","openai","google"\]/)
  assert.match(text, /youtulongOpenCustomProviderModelModal\("openai"/)
  assert.match(text, /youtulongOpenCustomProviderModelModal\("google"/)
  assert.match(text, /configs\.openai\.customModels/)
  assert.match(text, /configs\.google\.customModels/)
  assert.match(text, /providerLabels=\{[^}]*openai:"OpenAI"/)
  assert.match(text, /google:"Gemini"/)
})

test('provider-config CUSTOM_MODEL_PROVIDER_NAMES includes openai and google', () => {
  const text = fs.readFileSync(path.join(root, 'src/options/provider-config.js'), 'utf8')
  assert.match(text, /'openai'/)
  assert.match(text, /'google'/)
  assert.match(text, /CUSTOM_MODEL_PROVIDER_NAMES[\s\S]*openai[\s\S]*google/)
})
