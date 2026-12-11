import { useMemo, useState } from 'react'
import { resetQuestions } from '../lib/cloud'
import { prolabNo } from '../lib/origin'
import { shuffle } from '../lib/session'
import type { Question, StoreData } from '../types'

interface Props {
  data: StoreData
  /** 구매 문제집 문항 (번호순 정렬 전) */
  questions: Question[]
  onStudy: (title: string, qs: Question[]) => void
  commit: (fn: (d: StoreData) => StoreData) => void
}

const SET = 50
/** 세트별 `기록 지우기` 버튼. 지금은 가려 둔다 — 나중에 설정 화면으로 옮길 예정(성은님 2026-12-11). */
const SHOW_RESET: boolean = false

/** 기출 2250: 구매 문제집(ProLab PMP Exam)을 원본 번호 순서대로 50문항씩 푼다 */
export function Prolab({ data, questions, onStudy, commit }: Props) {
  const all = useMemo(() => [...questions].sort((a, b) => prolabNo(a) - prolabNo(b)), [questions])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const lastCorrect = useMemo(() => {
    // 문항별 가장 최근 풀이 결과
    const m = new Map<string, boolean>()
    for (const a of data.attempts) m.set(a.qid, a.correct)
    return m
  }, [data.attempts])

  if (all.length === 0)
    return (
      <div className="card">
        <h2>기출 2250</h2>
        <p className="muted">문항을 불러오지 못했습니다. 로그인 상태(사내 서버 연결)를 확인하세요.</p>
      </div>
    )

  const seen = all.filter((q) => data.cards[q.id])
  const ids = new Set(all.map((q) => q.id))
  const at = data.attempts.filter((a) => ids.has(a.qid))
  const acc = at.length ? Math.round((at.filter((a) => a.correct).length / at.length) * 100) : null
  const wrongNow = all.filter((q) => lastCorrect.get(q.id) === false)
  const unseen = all.filter((q) => !data.cards[q.id])
  const sets = Array.from({ length: Math.ceil(all.length / SET) }, (_, i) => all.slice(i * SET, (i + 1) * SET))
  const range = () => {
    const a = Number(from) || 1
    const b = Number(to) || a + SET - 1
    return all.filter((q) => prolabNo(q) >= a && prolabNo(q) <= b)
  }

  return (
    <div className="learn">
      <div className="card">
        <div className="row between">
          <h2>기출 2250</h2>
          <span className="muted small">ProLab PMP Exam v26.10 · {all.length}문항</span>
        </div>
        <p className="muted">
          구매 문제집을 원본 번호 순서대로 풉니다. 보기 순서도 원본(A~E) 그대로이고, 해설은 문제집 해설입니다. 기록은 다른 메뉴와 같이 쌓여 오답관리·학습현황에 반영됩니다.
        </p>
        <section className="kpis">
          <div className="kpi">
            <span className="muted">진도</span>
            <b>
              {seen.length}/{all.length}
            </b>
          </div>
          <div className="kpi">
            <span className="muted">정답률</span>
            <b>{acc === null ? '–' : `${acc}%`}</b>
          </div>
          <div className="kpi">
            <span className="muted">지금 틀린 문항</span>
            <b>{wrongNow.length}</b>
          </div>
          <div className="kpi">
            <span className="muted">남은 문항</span>
            <b>{unseen.length}</b>
          </div>
        </section>
        <div className="pl-actions">
          <button className="btn primary" disabled={!unseen.length} onClick={() => onStudy(`기출 이어풀기 #${prolabNo(unseen[0])}~`, unseen.slice(0, SET))}>
            이어서 풀기 ({Math.min(SET, unseen.length)}문항)
          </button>
          <button className="btn" disabled={!wrongNow.length} onClick={() => onStudy('기출 틀린 문항', wrongNow)}>
            틀린 문항 다시 ({wrongNow.length})
          </button>
          <button className="btn" onClick={() => onStudy('기출 무작위 50', shuffle(all).slice(0, SET))}>
            무작위 50
          </button>
        </div>
        <div className="pl-actions">
          <input className="select compact" inputMode="numeric" placeholder="시작 번호" value={from} onChange={(e) => setFrom(e.target.value.replace(/\D/g, ''))} aria-label="시작 번호" />
          <input className="select compact" inputMode="numeric" placeholder="끝 번호" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, ''))} aria-label="끝 번호" />
          <button className="btn" disabled={!from || range().length === 0} onClick={() => onStudy(`기출 #${from}~${to || Number(from) + SET - 1}`, range())}>
            번호로 풀기
          </button>
        </div>
      </div>

      <div className="card">
        <h3>세트별 ({SET}문항씩)</h3>
        <ul className="set-grid">
          {sets.map((qs) => {
            const a = prolabNo(qs[0])
            const b = prolabNo(qs[qs.length - 1])
            const s = qs.filter((q) => data.cards[q.id]).length
            const rest = qs.filter((q) => !data.cards[q.id])
            const ok = qs.filter((q) => lastCorrect.get(q.id) === true).length
            return (
              <li key={a}>
                <button
                  className={`topic${s === qs.length ? ' done' : ''}`}
                  onClick={() =>
                    // 풀다 만 세트는 안 푼 문항부터 이어서, 다 푼 세트는 처음부터 다시
                    rest.length && rest.length < qs.length ? onStudy(`기출 #${prolabNo(rest[0])}~${b} 이어서`, rest) : onStudy(`기출 #${a}~${b}`, qs)
                  }
                >
                  <b>
                    #{a}~{b}
                  </b>
                  {rest.length > 0 && rest.length < qs.length && <span className="small resume">이어서 #{prolabNo(rest[0])}부터</span>}
                  <span className="muted small">
                    {s}/{qs.length}
                    {s > 0 && ` · 정답 ${Math.round((ok / s) * 100)}%`}
                  </span>
                  <span className="mini-track">
                    <span style={{ width: `${(s / qs.length) * 100}%` }} />
                  </span>
                </button>
                {SHOW_RESET && s > 0 && (
                  <button
                    className="link small set-reset"
                    onClick={() => {
                      if (confirm(`#${a}~${b} 세트의 풀이 기록 ${s}문항을 지울까요?\n진도·정답률·오답관리·학습현황에서 모두 빠지고 되돌릴 수 없습니다.`))
                        commit((d) => resetQuestions(d, qs.map((q) => q.id), Date.now()))
                    }}
                  >
                    기록 지우기
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
