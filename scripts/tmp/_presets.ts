import { RELEASE2_PRESETS } from '../../src/game/release2'
const f = RELEASE2_PRESETS.full as any, s = RELEASE2_PRESETS.step3 as any
console.log(Object.keys(f).filter(k => f[k] !== s[k]).map(k => `${k}: full ${f[k]} step3 ${s[k]}`))
