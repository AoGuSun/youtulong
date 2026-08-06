
import { FACTORY_CUSTOM1_PROFILE, FACTORY_CUSTOM2_PROFILE, FACTORY_PROMPT_ASK } from './factory-prompt-defaults.js'
console.log('c1 lines', FACTORY_CUSTOM1_PROFILE.prompt.split('\n')[0:8])
console.log('c1 has 无实质', FACTORY_CUSTOM1_PROFILE.prompt.includes('无实质内容'))
console.log('c1 sample', JSON.stringify(FACTORY_CUSTOM1_PROFILE.prompt.split('\n')[8]))
console.log('c2 title', FACTORY_CUSTOM2_PROFILE.title)
console.log('ask head', FACTORY_PROMPT_ASK.slice(0,40))
console.log('lens', FACTORY_CUSTOM1_PROFILE.prompt.length, FACTORY_CUSTOM2_PROFILE.prompt.length, FACTORY_PROMPT_ASK.length)
