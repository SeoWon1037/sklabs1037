// ✅ 가입 동의 값 도우미 (ConsentChecklist와 가입 화면들이 같이 씀)
import { CONSENT_ITEMS } from '../pages/legal/legalText'

export const emptyConsent = () => Object.fromEntries(CONSENT_ITEMS.map((i) => [i.code, false]))
export const allRequired = (v) => CONSENT_ITEMS.filter((i) => i.required).every((i) => v[i.code])
