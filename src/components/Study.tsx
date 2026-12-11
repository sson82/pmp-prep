import { useMemo, useRef, useState } from 'react'
import { GLOSSARY, GLOSSARY_SECTIONS, type Term } from '../data/glossary'
import { CONFUSABLES, PRINCIPLES } from '../data/studyNotes'
import { CALC_GROUPS, checkAnswer, makeProblem, type CalcProblem } from '../lib/calc'
import { termSections, termsIn } from '../lib/glossary'
import type { Question, StoreData } from '../types'

type Tab = 'terms' | 'formula' | 'calc' | 'pairs' | 'rules'
const TABS: [Tab, string][] = [
  ['terms', '용어'],
  ['formula', '계산식'],
  ['calc', '계산 연습'],
  ['pairs', '헷갈리는 쌍'],
  ['rules', '풀이 원칙'],
]

const SECTION_OF = termSections()

/** 목록을 쪽으로 나눈다. resetKey(필터 조건)가 바뀌면 1쪽으로 돌아간다. */
function usePaged<T>(rows: T[], size: number, resetKey: string) {
  const [at, setAt] = useState({ key: resetKey, page: 0 })
  const top = useRef<HTMLDivElement>(null)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const cur = at.key === resetKey ? Math.min(at.page, pages - 1) : 0
  const go = (n: number) => {
    setAt({ key: resetKey, page: Math.max(0, Math.min(pages - 1, n)) })
    top.current?.scrollIntoView({ block: 'start' })
  }
  return { slice: rows.slice(cur * size, cur * size + size), page: cur, pages, go, top }
}

function Pager({ page, pages, go }: { page: number; pages: number; go: (n: number) => void }) {
  if (pages <= 1) return null
  return (
    <nav className="pager" aria-label="쪽 이동">
      <button className="btn" onClick={() => go(page - 1)} disabled={page === 0}>
        ‹ 이전
      </button>
      <select className="select compact" value={page} onChange={(e) => go(Number(e.target.value))} aria-label="쪽 선택">
        {Array.from({ length: pages }, (_, i) => (
          <option key={i} value={i}>
            {i + 1} / {pages}
          </option>
        ))}
      </select>
      <button className="btn" onClick={() => go(page + 1)} disabled={page === pages - 1}>
        다음 ›
      </button>
    </nav>
  )
}

interface Props {
  data: StoreData
  /** 틀린 문항의 용어를 찾을 전체 문제은행 */
  bank: Question[]
}

/** 학습노트: 용어 · 계산식 · 계산 연습 · 헷갈리는 쌍 · 풀이 원칙 */
export function Study({ data, bank }: Props) {
  const [tab, setTab] = useState<Tab>('terms')
  return (
    <div className="study">
      <div className="card">
        <h2>학습노트</h2>
        <p className="muted">문제를 풀기 전후로 짧게 훑어보는 정리입니다. 용어와 계산식은 가린 채 떠올려 보고, 계산은 숫자가 바뀌는 문제로 직접 풀어 봅니다.</p>
        <div className="seg wide study-tabs" role="tablist">
          {TABS.map(([t, label]) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'terms' && <TermList data={data} bank={bank} />}
      {tab === 'formula' && <TermList data={data} bank={bank} formulaOnly />}
      {tab === 'calc' && <CalcDrill />}
      {tab === 'pairs' && <Pairs />}
      {tab === 'rules' && <Rules />}
    </div>
  )
}

/** 틀린 문항에 나온 용어별 횟수 */
function useWeakTerms(data: StoreData, bank: Question[]) {
  return useMemo(() => {
    const wrong = new Set(data.attempts.filter((a) => !a.correct).map((a) => a.qid))
    const count = new Map<string, number>()
    for (const q of bank) {
      if (!wrong.has(q.id)) continue
      for (const t of termsIn(q, 20)) count.set(t.name, (count.get(t.name) ?? 0) + 1)
    }
    return count
  }, [data.attempts, bank])
}

function TermList({ data, bank, formulaOnly }: Props & { formulaOnly?: boolean }) {
  const [query, setQuery] = useState('')
  const [section, setSection] = useState('전체')
  const [hide, setHide] = useState(false)
  const [weakOnly, setWeakOnly] = useState(false)
  const [shown, setShown] = useState<Set<string>>(new Set())
  const weak = useWeakTerms(data, bank)

  const rows = useMemo(() => {
    const k = query.trim().toLowerCase()
    const list = GLOSSARY.map((t, i) => ({ t, section: SECTION_OF[i] })).filter(({ t, section: s }) => {
      if (formulaOnly && !t.formula) return false
      if (section !== '전체' && s !== section) return false
      if (weakOnly && !weak.has(t.name)) return false
      if (!k) return true
      return [t.name, ...t.ko, ...t.en].some((x) => x.toLowerCase().includes(k)) || t.def.toLowerCase().includes(k)
    })
    if (weakOnly) list.sort((a, b) => (weak.get(b.t.name) ?? 0) - (weak.get(a.t.name) ?? 0))
    return list
  }, [query, section, weakOnly, weak, formulaOnly])

  const pg = usePaged(rows, 6, `${query}|${section}|${weakOnly}|${formulaOnly}`)

  const reveal = (name: string) =>
    setShown((s) => {
      const n = new Set(s)
      if (n.has(name)) n.delete(name)
      else n.add(name)
      return n
    })

  return (
    <div className="card" ref={pg.top}>
      <div className="study-filters">
        <input type="search" placeholder={formulaOnly ? '계산식 검색 (예: CPI, 여유)' : '용어 검색 (예: 헌장, EAC, backlog)'} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="검색" />
        <select className="select compact" value={section} onChange={(e) => setSection(e.target.value)} aria-label="분야">
          <option>전체</option>
          {GLOSSARY_SECTIONS.map(([label]) => (
            <option key={label}>{label}</option>
          ))}
        </select>
      </div>
      <div className="row study-toggles">
        <label className="row small">
          <input
            type="checkbox"
            checked={hide}
            onChange={(e) => {
              setHide(e.target.checked)
              setShown(new Set())
            }}
          />
          {formulaOnly ? '식 가리고 떠올리기' : '뜻 가리고 떠올리기'}
        </label>
        <label className="row small">
          <input type="checkbox" checked={weakOnly} onChange={(e) => setWeakOnly(e.target.checked)} />
          내가 틀린 문제에 나온 것만 ({weak.size})
        </label>
        <span className="muted small">{rows.length}개</span>
      </div>
      {rows.length === 0 ? (
        <p className="muted">{weakOnly && weak.size === 0 ? '아직 틀린 문항이 없습니다.' : '조건에 맞는 항목이 없습니다.'}</p>
      ) : (
        <ul className="term-list">
          {pg.slice.map(({ t, section: s }) => {
            const open = !hide || shown.has(t.name)
            return (
              <li key={t.name} className={hide ? 'term-item hideable' : 'term-item'} onClick={hide ? () => reveal(t.name) : undefined}>
                <div className="term-head">
                  <b>{t.name}</b>
                  <span className="chips inline">
                    {weak.has(t.name) && <span className="chip warn">오답 {weak.get(t.name)}</span>}
                    <span className="chip">{s}</span>
                  </span>
                </div>
                {open ? <TermBody t={t} formulaFirst={formulaOnly} /> : <p className="muted small term-tap">눌러서 확인</p>}
              </li>
            )
          })}
        </ul>
      )}
      <Pager page={pg.page} pages={pg.pages} go={pg.go} />
    </div>
  )
}

function TermBody({ t, formulaFirst }: { t: Term; formulaFirst?: boolean }) {
  const formula = t.formula ? <code className="formula">{t.formula}</code> : null
  return (
    <div className="term-body">
      {formulaFirst && formula}
      {t.en.length > 0 && <p className="term-en">{t.en.join(' · ')}</p>}
      <p>{t.def}</p>
      {!formulaFirst && formula}
      {t.read && <p className="muted">{t.read}</p>}
    </div>
  )
}

function CalcDrill() {
  const [group, setGroup] = useState('전체')
  const [p, setP] = useState<CalcProblem>(() => makeProblem())
  const [input, setInput] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const [score, setScore] = useState({ ok: 0, n: 0 })

  const next = (g = group) => {
    setP(makeProblem(Math.random, g === '전체' ? undefined : g))
    setInput('')
    setResult(null)
  }
  const submit = (giveUp = false) => {
    if (result !== null) return
    const ok = giveUp ? false : checkAnswer(p, input)
    if (ok === null) return
    setResult(ok)
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), n: s.n + 1 }))
  }

  return (
    <div className="card">
      <div className="row between">
        <select
          className="select compact"
          value={group}
          onChange={(e) => {
            setGroup(e.target.value)
            next(e.target.value)
          }}
          aria-label="분야"
        >
          <option>전체</option>
          {CALC_GROUPS.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <span className="muted small">
          {score.n > 0 ? `${score.ok} / ${score.n} 정답` : '숫자는 매번 바뀝니다'}
        </span>
      </div>
      <p className="calc-kind">
        <span className="chip">{p.kind}</span>
      </p>
      <p className="calc-text">{p.text}</p>
      <form
        className="row calc-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (result === null) submit()
          else next()
        }}
      >
        <input type="text" inputMode="text" autoComplete="off" placeholder={`답 (${p.unit})`} value={input} onChange={(e) => setInput(e.target.value)} disabled={result !== null} aria-label="답" />
        {result === null ? (
          <>
            <button type="submit" className="btn primary" disabled={checkAnswer(p, input) === null}>
              확인
            </button>
            <button type="button" className="btn" onClick={() => submit(true)}>
              풀이 보기
            </button>
          </>
        ) : (
          <button type="submit" className="btn primary">
            다음 문제
          </button>
        )}
      </form>
      {result !== null && (
        <div className={`feedback ${result ? 'ok' : 'ng'}`}>
          <b>
            {result ? '정답' : '오답'} · 답 {p.answer.toLocaleString('ko-KR')} <span className="muted">({p.unit})</span>
          </b>
          <code className="formula">{p.steps.join('\n')}</code>
          {p.read && <p>{p.read}</p>}
        </div>
      )}
    </div>
  )
}

function Pairs() {
  const groups = useMemo(() => [...new Set(CONFUSABLES.map((c) => c.group))], [])
  const [group, setGroup] = useState('전체')
  const [hide, setHide] = useState(false)
  const [shown, setShown] = useState<Set<number>>(new Set())
  const rows = CONFUSABLES.map((c, i) => ({ c, i })).filter(({ c }) => group === '전체' || c.group === group)
  const pg = usePaged(rows, 5, group)
  return (
    <div className="card" ref={pg.top}>
      <div className="row between study-toggles">
        <select className="select compact" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="분야">
          <option>전체</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <label className="row small">
          <input
            type="checkbox"
            checked={hide}
            onChange={(e) => {
              setHide(e.target.checked)
              setShown(new Set())
            }}
          />
          차이 가리고 떠올리기
        </label>
      </div>
      <ul className="term-list">
        {pg.slice.map(({ c, i }) => {
          const open = !hide || shown.has(i)
          return (
            <li
              key={i}
              className={hide ? 'term-item hideable' : 'term-item'}
              onClick={
                hide
                  ? () =>
                      setShown((s) => {
                        const n = new Set(s)
                        if (n.has(i)) n.delete(i)
                        else n.add(i)
                        return n
                      })
                  : undefined
              }
            >
              <div className="term-head">
                <b>
                  {c.a} <span className="muted">vs</span> {c.b}
                </b>
                <span className="chip">{c.group}</span>
              </div>
              {open ? (
                <>
                  <div className="pair-cols">
                    <div>
                      <span className="pair-name">{c.a}</span>
                      <p>{c.aDef}</p>
                    </div>
                    <div>
                      <span className="pair-name">{c.b}</span>
                      <p>{c.bDef}</p>
                    </div>
                  </div>
                  <p className="pair-key">
                    <b>구분 단서</b> {c.key}
                  </p>
                </>
              ) : (
                <p className="muted small term-tap">눌러서 확인</p>
              )}
            </li>
          )
        })}
      </ul>
      <Pager page={pg.page} pages={pg.pages} go={pg.go} />
    </div>
  )
}

function Rules() {
  const tags = ['전체', '공통', '예측형', '애자일', '사람']
  const [tag, setTag] = useState('전체')
  const rows = PRINCIPLES.filter((p) => tag === '전체' || p.tag === tag)
  const pg = usePaged(rows, 5, tag)
  return (
    <div className="card" ref={pg.top}>
      <p className="muted">상황 문제에서 보기를 가르는 판단 기준입니다. 보기 네 개가 모두 그럴듯할 때 이 기준으로 걸러 냅니다.</p>
      <div className="seg study-tags">
        {tags.map((t) => (
          <button key={t} className={tag === t ? 'on' : ''} onClick={() => setTag(t)}>
            {t}
          </button>
        ))}
      </div>
      <ol className="term-list rules" start={pg.page * 5 + 1}>
        {pg.slice.map((p) => (
          <li key={p.title} className="term-item">
            <div className="term-head">
              <b>{p.title}</b>
              <span className="chip">{p.tag}</span>
            </div>
            <p className="term-en">{p.en}</p>
            <p>{p.body}</p>
            <p className="rule-line ok">
              <b>고른다</b> {p.pick}
            </p>
            <p className="rule-line ng">
              <b>거른다</b> {p.avoid}
            </p>
          </li>
        ))}
      </ol>
      <Pager page={pg.page} pages={pg.pages} go={pg.go} />
    </div>
  )
}
