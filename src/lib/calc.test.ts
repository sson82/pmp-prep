import { describe, expect, it } from 'vitest'
import { GLOSSARY, GLOSSARY_SECTIONS } from '../data/glossary'
import { CONFUSABLES, PRINCIPLES } from '../data/studyNotes'
import { checkAnswer, GENERATORS } from './calc'

/** 재현 가능한 난수 */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}

describe('계산 연습', () => {
  it('모든 생성기가 유한한 답과 풀이를 내고, 자기 답을 정답으로 채점한다', () => {
    for (const g of GENERATORS) {
      const r = seeded(g.kind.length * 7919)
      for (let i = 0; i < 300; i++) {
        const p = g.make(r)
        expect(Number.isFinite(p.answer), g.kind).toBe(true)
        expect(p.steps.length).toBeGreaterThan(0)
        expect(p.text).not.toMatch(/NaN|undefined|Infinity/)
        expect(p.steps.join(' ')).not.toMatch(/NaN|undefined|Infinity/)
        expect(checkAnswer(p, String(p.answer)), `${g.kind}: ${p.text}`).toBe(true)
        expect(checkAnswer(p, String(p.answer + Math.max(1, p.tol * 3)))).toBe(false)
        expect(p.tol, g.kind).toBeLessThan(Math.max(1, Math.abs(p.answer) * 0.02))
      }
    }
  })
  it('입력 형식: 쉼표·단위·유니코드 빼기 기호 허용, 빈 값은 채점하지 않음', () => {
    const p = { kind: 'x', text: '', answer: -1250, tol: 0.5, unit: '만원', steps: ['a'] }
    expect(checkAnswer(p, '−1,250만원')).toBe(true)
    expect(checkAnswer(p, '1250')).toBe(false)
    expect(checkAnswer(p, '')).toBe(null)
    expect(checkAnswer(p, '-')).toBe(null)
  })
})

describe('학습노트 데이터', () => {
  it('분야의 첫 용어가 용어집에 있고 순서대로다', () => {
    const at = GLOSSARY_SECTIONS.map(([, first]) => GLOSSARY.findIndex((t) => t.name === first))
    expect(at[0]).toBe(0)
    at.forEach((v, i) => expect(v, GLOSSARY_SECTIONS[i][0]).toBeGreaterThan(i ? at[i - 1] : -1))
  })
  it('비교·원칙 항목에 빈 칸과 중복이 없다', () => {
    for (const c of CONFUSABLES) for (const v of Object.values(c)) expect(v.trim().length).toBeGreaterThan(1)
    expect(new Set(CONFUSABLES.map((c) => `${c.a}|${c.b}`)).size).toBe(CONFUSABLES.length)
    expect(new Set(PRINCIPLES.map((p) => p.title)).size).toBe(PRINCIPLES.length)
  })
})
