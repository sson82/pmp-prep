import { describe, expect, it } from 'vitest'
import { mergeStores, resetQuestions } from './cloud'
import { newCard } from './srs'
import { emptyStore } from './storage'
import type { Attempt, StoreData } from '../types'

const att = (qid: string, at: number, correct = false): Attempt => ({ qid, at, correct, ms: 1000, selected: [0], confidence: 'mid', mode: 'practice' })
const store = (ids: string[], at: number): StoreData => ({
  ...emptyStore(),
  cards: Object.fromEntries(ids.map((id) => [id, { ...newCard(id, at), lastAt: at, wrongCount: 1 }])),
  attempts: ids.map((id) => att(id, at)),
})

describe('문항 기록 지우기', () => {
  it('고른 문항의 카드·풀이만 지운다', () => {
    const d = resetQuestions(store(['a', 'b', 'c'], 100), ['a', 'b'], 200)
    expect(Object.keys(d.cards)).toEqual(['c'])
    expect(d.attempts.map((a) => a.qid)).toEqual(['c'])
    expect(d.resets).toEqual({ a: 200, b: 200 })
  })
  it('서버·다른 기기의 옛 기록과 병합해도 되살아나지 않는다', () => {
    const old = store(['a', 'b', 'c'], 100)
    const merged = mergeStores(resetQuestions(old, ['a'], 200), old, 0)
    expect(Object.keys(merged.cards).sort()).toEqual(['b', 'c'])
    expect(merged.attempts.map((a) => a.qid).sort()).toEqual(['b', 'c'])
  })
  it('지운 사실이 원격에만 있어도 이 기기의 옛 기록이 지워진다', () => {
    const old = store(['a', 'b'], 100)
    const merged = mergeStores(old, resetQuestions(old, ['a'], 200), 0)
    expect(Object.keys(merged.cards)).toEqual(['b'])
    expect(merged.resets).toEqual({ a: 200 })
  })
  it('지운 뒤 다시 푼 기록은 남는다', () => {
    const cleared = resetQuestions(store(['a'], 100), ['a'], 200)
    const again = { ...cleared, cards: { a: { ...newCard('a', 300), lastAt: 300 } }, attempts: [att('a', 300, true)] }
    const merged = mergeStores(again, store(['a'], 100), 0)
    expect(merged.cards.a.lastAt).toBe(300)
    expect(merged.attempts).toHaveLength(1)
  })
  it('지움 기록이 없으면 결과에 resets 를 만들지 않는다', () => {
    expect('resets' in mergeStores(store(['a'], 100), store(['b'], 100), 0)).toBe(false)
  })
})
