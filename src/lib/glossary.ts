import { GLOSSARY, GLOSSARY_SECTIONS, type Term } from '../data/glossary'
import type { Question } from '../types'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 영문 표기는 단어 경계로, 대소문자 무시 (약어는 대문자 그대로만) */
const EN = GLOSSARY.map((t) =>
  t.en.map((a) => new RegExp(`(^|[^A-Za-z])${esc(a)}(s|es)?([^A-Za-z]|$)`, /^[A-Z0-9&/-]{2,6}$/.test(a) ? '' : 'i')),
)

/** 문항의 지문·보기에 나온 전문 용어를 처음 나온 순서대로 찾는다 */
export function termsIn(q: Question, max = 8): Term[] {
  const ko = `${q.stem}\n${q.options.join('\n')}`
  const en = q.stemEn ? `${q.stemEn}\n${(q.optionsEn ?? []).join('\n')}` : ''
  const hits: { t: Term; at: number }[] = []
  GLOSSARY.forEach((t, i) => {
    let at = -1
    for (const a of t.ko) {
      const p = ko.indexOf(a)
      if (p >= 0 && (at < 0 || p < at)) at = p
    }
    if (at < 0 && en) {
      for (const re of EN[i]) {
        const m = re.exec(en)
        if (m) {
          at = 100000 + m.index
          break
        }
      }
    }
    if (at >= 0) hits.push({ t, at })
  })
  return hits
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map((h) => h.t)
}

/** 용어마다 분야 이름을 붙인다 (GLOSSARY 와 같은 순서) */
export function termSections(): string[] {
  const starts = GLOSSARY_SECTIONS.map(([label, first]) => ({ label, at: GLOSSARY.findIndex((t) => t.name === first) }))
  return GLOSSARY.map((_, i) => {
    let label = starts[0].label
    for (const s of starts) if (s.at >= 0 && s.at <= i) label = s.label
    return label
  })
}
