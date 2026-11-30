import { useState } from 'react'

type Theme = 'light' | 'dark'
const KEY = 'pmp-prep:theme'

const systemTheme = (): Theme => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
const stored = (): Theme | null => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

/** 저장된 선택이 있으면 첫 화면이 그려지기 전에 적용한다 (없으면 기기 설정을 따른다) */
const initial = stored()
if (initial) document.documentElement.dataset.theme = initial

/** 밝은 모드 ↔ 다크 모드 전환. 선택은 이 기기에 기억된다 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => stored() ?? systemTheme())
  const flip = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // 저장 실패 시 이번 방문에만 적용
    }
    setTheme(next)
  }
  return (
    <button className="theme-toggle" onClick={flip} aria-label={theme === 'dark' ? '밝은 모드로 전환' : '다크 모드로 전환'} title={theme === 'dark' ? '밝은 모드로' : '다크 모드로'}>
      {theme === 'dark' ? '☀ 밝게' : '☾ 어둡게'}
    </button>
  )
}
