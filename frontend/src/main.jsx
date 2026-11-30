import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.css'   // 글 글꼴 Wanted Sans (화면에 나온 글자 조각만 받아옴, 우리 서버에서)
import '@fontsource-variable/archivo/wdth.css'                               // 숫자 글꼴 Archivo (굵기 · 너비 조절)
import './theme/theme.css'                          // 공통 색 · 글꼴 이름 (먼저)
import './index.css'                                // 기본 스타일
import { ThemeProvider } from './theme/ThemeProvider'
import App from './App.jsx'
import { registerPwa } from './pwa'
import { IS_TOSS } from './toss/env'
import { applyTextSize, getTextSize } from './textSize'
import { installErrorReport } from './errorReport'

// 🔠 저장된 글자 크기 먼저 적용 (화면 그리기 전, 깜빡임 방지)
applyTextSize(getTextSize())

installErrorReport()   // 🐞 어디서도 잡지 못한 화면 오류를 서버로 보고

if (!IS_TOSS) registerPwa()   // 📲 서비스 워커(푸시) + 앱 설치 버튼 (앱인토스 안에서는 쓰지 않음)

async function start() {

  // 앱인토스 빌드: 화면을 그리기 전에 서버 주소 · 확대 막기 · 바깥 링크 처리를 먼저 켬
  // (IS_TOSS 대신 값을 직접 비교 → 지금 사이트 빌드에서는 이 import가 통째로 빠짐)
  if (import.meta.env.VITE_TOSS === '1') {
    const { installTossRuntime } = await import('./toss/runtime')
    installTossRuntime()
    // 📲 토스 사용자 식별키로 내 계정 자동 연결 (144) — 화면은 기다리지 않고 바로 그림
    import('./toss/anon').then(({ connectTossUser }) => connectTossUser()).catch(() => {})
  }

  render()

}

function render() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      {/* BrowserRouter: 주소(/signup 등)에 따라 화면을 바꿔주는 기능을 앱 전체에 켜줌 */}
      <BrowserRouter>
        {/* 앱 전체를 감싸서 어디서든 테마를 쓸 수 있게 */}
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}

start()
