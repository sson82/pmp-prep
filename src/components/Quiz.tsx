import { useEffect, useMemo, useRef, useState } from 'react'
import type { FreqLevel } from '../lib/frequency'
import type { Term } from '../data/glossary'
import { termsIn } from '../lib/glossary'
import { isProlab, SourceBadges } from '../lib/origin'
import { highlight, Stem } from './Stem'
import { ThemeToggle } from './ThemeToggle'
import { shuffle } from '../lib/session'
import { Insight } from './Insight'
import type { Attempt, Confidence, Question, SessionMode } from '../types'
import { APPROACH_LABEL, DOMAIN_LABEL, EDITION_LABEL } from '../types'

interface Result {
  q: Question
  selected: number[]
  correct: boolean
  ms: number
}

interface Props {
  title: string
  questions: Question[]
  mode: SessionMode
  /** 모의고사 제한 시간(초). 지정하면 시간 종료 시 자동 채점 */
  timeLimitSec?: number
  onRecord: (q: Question, a: Omit<Attempt, 'qid' | 'at'>) => void
  onExit: () => void
  /** 세션 키: 기록에 남겨 회차별 점수 추이를 만든다 */
  sid: number
  /** 전체 풀이 기록 — 문항별 히스토리 표시에 쓴다 */
  attempts?: Attempt[]
  freq: Map<string, { count: number; level: FreqLevel }>
}

type Lang = 'both' | 'en' | 'ko'
const LANG_KEY = 'pmp-prep:lang'
const loadLang = (): Lang => {
  try {
    const v = localStorage.getItem(LANG_KEY)
    return v === 'ko' || v === 'both' ? v : 'en'
  } catch {
    return 'en'
  }
}

const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x))
const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

export function Quiz({ title, questions, mode, timeLimitSec, onRecord, onExit, sid, freq, attempts }: Props) {
  const isMock = mode === 'mock'
  const [queue, setQueue] = useState(questions)
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<number[]>([])
  const [confidence, setConfidence] = useState<Confidence>('mid')
  const [submitted, setSubmitted] = useState(false)
  // 핵심 문구 강조: 기본은 끔. 켜면 세션이 끝날 때까지 유지
  const [marksOn, setMarksOn] = useState(false)
  // 힌트(용어 뜻·계산식): 문항마다 직접 눌러야 열린다
  const [hintOn, setHintOn] = useState(false)
  const [lang, setLangState] = useState<Lang>(loadLang)
  const setLang = (l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(LANG_KEY, l)
    } catch {
      // 저장 실패 시 이번 세션에만 적용
    }
  }
  const [results, setResults] = useState<Result[]>([])
  const [ended, setDone] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [startedAt] = useState(() => Date.now())
  const shownAt = useRef(0)
  const requeued = useRef(new Set<string>())

  const q = queue[idx]
  // 구매 문제집은 해설이 보기 기호(A~E)를 가리키므로 순서를 섞지 않는다
  const fixedOrder = q ? isProlab(q) : false
  const order = useMemo(() => (q ? (isProlab(q) ? q.options.map((_, i) => i) : shuffle(q.options.map((_, i) => i))) : []), [q])
  const multi = q ? q.answer.length > 1 : false
  const terms = useMemo(() => (q ? termsIn(q) : []), [q])
  const remaining = timeLimitSec ? timeLimitSec - (now - startedAt) / 1000 : undefined
  const done = ended || (remaining !== undefined && remaining <= 0)

  useEffect(() => {
    shownAt.current = Date.now()
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const toggle = (i: number) => {
    if (submitted) return
    if (multi) setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))
    else setSelected([i])
  }

  const submit = () => {
    if (!q || selected.length === 0 || submitted) return
    const ms = Date.now() - shownAt.current
    const correct = sameSet(selected, q.answer)
    onRecord(q, { correct, ms, selected, confidence, mode, sid })
    setResults((r) => [...r, { q, selected, correct, ms }])
    // 학습 모드에서 틀린 문항은 세션 끝에 한 번 더 출제(즉시 재학습)
    if (!correct && !isMock && !requeued.current.has(q.id)) {
      requeued.current.add(q.id)
      setQueue((qs) => [...qs, q])
    }
    if (isMock) next()
    else setSubmitted(true)
  }

  // 재출제는 학습 모드의 제출 시점에만 일어나고 '다음'은 그 뒤 렌더에서 눌리므로 queue는 최신이다
  const next = () => (idx + 1 >= queue.length ? setDone(true) : advance())

  const advance = () => {
    setIdx((i) => i + 1)
    setSelected([])
    setConfidence('mid')
    setSubmitted(false)
    setHintOn(false)
    shownAt.current = Date.now()
  }

  // 키보드: 1~5 보기 선택, Enter 제출/다음
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || !q) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const n = Number(e.key)
      if (n >= 1 && n <= order.length) toggle(order[n - 1])
      else if (e.key === 'Enter') {
        if (submitted) next()
        else submit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (questions.length === 0) {
    return (
      <div className="card empty">
        <p>조건에 맞는 문항이 없습니다.</p>
        <button className="btn" onClick={onExit}>
          돌아가기
        </button>
      </div>
    )
  }

  if (done || !q) return <Summary title={title} results={results} isMock={isMock} onExit={onExit} freq={freq} />

  const correctNow = submitted && sameSet(selected, q.answer)

  return (
    <div className="quiz">
      <div className="quiz-head">
        <button className="link" onClick={() => (results.length && !confirm('세션을 끝내고 결과를 볼까요?') ? null : setDone(true))}>
          ✕ 종료
        </button>
        <span className="muted">{title}</span>
        <span className="row">
          <span className="mono">
          {idx + 1} / {queue.length}
          {remaining !== undefined && <span className={remaining < 300 ? 'warn' : ''}> · ⏱ {fmt(Math.max(0, remaining))}</span>}
        </span>
          <ThemeToggle />
        </span>
      </div>
      <div className="progress">
        <div style={{ width: `${(idx / queue.length) * 100}%` }} />
      </div>

      <article className="card">
        <div className="chips">
          <span className={`chip dom-${q.domain}`}>{DOMAIN_LABEL[q.domain].split(' ')[0]}</span>
          <SourceBadges q={q} />
          <span className={`chip ed-${q.edition}`}>{EDITION_LABEL[q.edition]}</span>
          <span className={`chip ap-${q.approach}`}>{APPROACH_LABEL[q.approach]}</span>
          {submitted && q.answerBasis === 'review' && <span className="chip warn">정답 검토 필요</span>}
          {multi && <span className="chip warn">복수 선택 ({q.answer.length}개)</span>}
        </div>
        <div className="row wrap">
        {q.stemEn && (
          <div className="seg lang" role="radiogroup" aria-label="문제 언어">
            {(
              [
                ['en', 'English'],
                ['ko', '한글'],
                ['both', '영문+한글'],
              ] as const
            ).map(([v, label]) => (
              <button key={v} role="radio" aria-checked={lang === v} className={`lang-${v}${lang === v ? ' on' : ''}`} onClick={() => setLang(v)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {(q.keyPhrases?.length || q.keyPhrasesEn?.length) ? (
          <button className={`mark-toggle${marksOn ? ' on' : ''}`} aria-pressed={marksOn} onClick={() => setMarksOn(!marksOn)}>
            핵심
          </button>
        ) : null}
        {terms.length > 0 && !submitted && (
          <button className={`mark-toggle hint${hintOn ? ' on' : ''}`} aria-pressed={hintOn} onClick={() => setHintOn(!hintOn)}>
            힌트 {terms.length}
          </button>
        )}
        </div>
        {q.stemEn && lang !== 'ko' && <Stem text={q.stemEn} marks={marksOn ? q.keyPhrasesEn : undefined} />}
        {(!q.stemEn || lang !== 'en') && <Stem text={q.stem} sub={!!q.stemEn && lang === 'both'} marks={marksOn ? q.keyPhrases : undefined} />}

        {hintOn && !submitted && <Terms terms={terms} title="힌트 · 이 문제에 나온 용어" />}

        <ol className={submitted ? 'options done' : 'options'}>
          {order.map((oi, pos) => {
            const picked = selected.includes(oi)
            const isAns = q.answer.includes(oi)
            const missed = submitted && isAns && !picked
            const cls = ['opt', picked && 'picked', submitted && isAns && 'right', submitted && picked && !isAns && 'wrong', missed && 'missed']
              .filter(Boolean)
              .join(' ')
            return (
              <li key={oi}>
                <button className={cls} onClick={() => toggle(oi)} disabled={submitted}>
                  <span className="key">{fixedOrder ? 'ABCDE'[pos] : pos + 1}</span>
                  <span className="opt-text">
                    {q.optionsEn?.[oi] && lang !== 'ko' ? (
                      <>
                        <span>{highlight(q.optionsEn[oi], marksOn ? q.keyPhrasesEn : undefined)}</span>
                        {lang === 'both' && <span className="opt-ko">{highlight(q.options[oi], marksOn ? q.keyPhrases : undefined)}</span>}
                      </>
                    ) : (
                      <span>{highlight(q.options[oi], marksOn ? q.keyPhrases : undefined)}</span>
                    )}
                  </span>
                  {submitted && (picked || isAns) && (
                    <span className={`opt-tag ${picked ? (isAns ? 'ok' : 'ng') : 'miss'}`}>{picked ? (isAns ? '내 선택 ✓' : '내 선택 ✕') : '놓친 정답'}</span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>

        {!submitted ? (
          <div className="submit-row">
            <div className="seg" role="radiogroup" aria-label="확신도">
              {(
                [
                  ['low', '헷갈림'],
                  ['mid', '보통'],
                  ['high', '확신'],
                ] as const
              ).map(([v, label]) => (
                <button key={v} role="radio" aria-checked={confidence === v} className={confidence === v ? 'on' : ''} onClick={() => setConfidence(v)}>
                  {label}
                </button>
              ))}
            </div>
            <button className="btn primary" disabled={selected.length === 0} onClick={submit}>
              {isMock ? '다음' : '제출'}
            </button>
          </div>
        ) : (
          <div className={`feedback ${correctNow ? 'ok' : 'ng'}`}>
            <strong>{correctNow ? '정답입니다' : '오답입니다'}</strong>
            {!correctNow && <span className="muted"> · 오답노트에 추가했고, 이 세션 끝에 한 번 더 나옵니다</span>}
            {fixedOrder && <span className="src-cap">문제집 해설</span>}
            <p>{highlight(q.explanation, marksOn ? q.keyPhrases : undefined)}</p>
            {fixedOrder && q.optionNotes && <span className="src-cap">오답 보기별 이유 · Claude 보강</span>}
            <WhyWrong q={q} order={order} letters={fixedOrder} marks={marksOn ? q.keyPhrases : undefined} />
            <ReviewNote q={q} />
            <Terms terms={terms} title="용어 해설" />
            <Insight q={q} freq={q.topic ? freq.get(q.topic) : undefined} />
            <History q={q} attempts={attempts} sid={sid} letters={fixedOrder} />
            <button className="btn primary" onClick={next}>
              다음 →
            </button>
          </div>
        )}
      </article>
    </div>
  )
}

/** 문제에 나온 전문 용어의 뜻·계산식·읽는 법 (풀기 전 힌트, 제출 후 용어 해설) */
function Terms({ terms, title }: { terms: Term[]; title: string }) {
  if (!terms.length) return null
  return (
    <div className="terms">
      <b className="terms-title">{title}</b>
      <dl>
        {terms.map((t) => (
          <div key={t.name}>
            <dt>{t.name}</dt>
            <dd>
              {t.def}
              {t.formula && <code>{t.formula}</code>}
              {t.read && <span className="terms-read">읽는 법: {t.read}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const dayFmt = (t: number) => {
  const d = new Date(t)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/**
 * 이 문항의 내 풀이 기록 (제출 후에만 표시). 회차마다 결과 점·고른 보기·걸린 시간 막대·날짜를 나란히 그린다.
 * 같은 세션의 재출제는 한 번으로 친다(첫 시도 기준).
 */
function History({ q, attempts, sid, letters }: { q: Question; attempts?: Attempt[]; sid: number; letters: boolean }) {
  const mine = (attempts ?? []).filter((a) => a.qid === q.id)
  const rounds = mine.filter((a, i) => a.sid === undefined || mine.findIndex((x) => x.sid === a.sid) === i)
  if (!rounds.length) return null
  const ok = rounds.filter((a) => a.correct).length
  const maxMs = Math.max(...rounds.map((a) => a.ms), 1)
  const CONF = { low: '헷갈림', mid: '보통', high: '확신' } as const
  return (
    <div className="history" aria-label="이 문항 풀이 기록">
      <div className="history-head">
        <b>내 기록</b>
        <span className="muted small">
          {rounds.length}회 중 {ok}회 정답 ({Math.round((ok / rounds.length) * 100)}%)
        </span>
      </div>
      <ol className="history-chart">
        {rounds.map((a, i) => {
          const sec = Math.round(a.ms / 1000)
          return (
            <li key={a.at} className={a.correct ? 'ok' : 'ng'} title={new Date(a.at).toLocaleString()}>
              <span className="h-time">{sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`}</span>
              <span className="h-bar">
                <span style={{ height: `${Math.max(8, (a.ms / maxMs) * 100)}%` }} />
              </span>
              <span className="h-dot">{a.correct ? '○' : '✕'}</span>
              <span className="h-pick">{letters ? a.selected.map((x) => 'ABCDE'[x]).join(',') : CONF[a.confidence]}</span>
              <span className="h-label">
                {a.sid === sid ? '이번' : `${i + 1}회`} · {dayFmt(a.at)}
              </span>
              {letters && <span className="h-label">{CONF[a.confidence]}</span>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** 오답 보기가 왜 틀렸는지를 보기마다 한 줄씩. 정답 이유는 위 해설이 설명한다 */
function WhyWrong({ q, order, letters, marks }: { q: Question; order: number[]; letters?: boolean; marks?: string[] }) {
  if (!q.optionNotes?.length) return null
  const rows = order.map((oi, pos) => ({ oi, key: letters ? 'ABCDE'[pos] : String(pos + 1) })).filter(({ oi }) => !q.answer.includes(oi) && q.optionNotes![oi])
  if (!rows.length) return null
  return (
    <ul className="why-wrong">
      {rows.map(({ oi, key }) => (
        <li key={oi}>
          <b>{key}</b>
          <span>{highlight(q.optionNotes![oi], marks)}</span>
        </li>
      ))}
    </ul>
  )
}

/** 정답 검증에서 갈린 문항의 판정 메모. 'review'는 정답 자체가 갈릴 수 있는 문항 */
function ReviewNote({ q }: { q: Question }) {
  if (!q.reviewNote) return null
  return (
    <p className={`review-note${q.answerBasis === 'review' ? ' warn-box' : ''}`}>
      <b>{q.answerBasis === 'review' ? '정답 검토 필요' : '검증 메모'}</b> {q.reviewNote}
    </p>
  )
}

function Summary({
  title,
  results,
  isMock,
  onExit,
  freq,
}: {
  title: string
  results: Result[]
  isMock: boolean
  onExit: () => void
  freq: Map<string, { count: number; level: FreqLevel }>
}) {
  // 재출제 문항은 첫 시도만 점수에 반영
  const first = results.filter((r, i) => results.findIndex((x) => x.q.id === r.q.id) === i)
  const correct = first.filter((r) => r.correct).length
  const pct = first.length ? Math.round((correct / first.length) * 100) : 0
  const avg = first.length ? first.reduce((s, r) => s + r.ms, 0) / first.length / 1000 : 0
  const wrong = first.filter((r) => !r.correct)
  const [open, setOpen] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const list = showAll ? first : wrong
  const byDomain = (Object.keys(DOMAIN_LABEL) as Question['domain'][])
    .map((d) => {
      const rs = first.filter((r) => r.q.domain === d)
      return { d, n: rs.length, ok: rs.filter((r) => r.correct).length }
    })
    .filter((x) => x.n > 0)

  return (
    <div className="summary">
      <div className="card center">
        <p className="muted">{title} 결과</p>
        <p className="big">{pct}%</p>
        <p>
          {correct} / {first.length} 정답 · 문항당 평균 {avg.toFixed(0)}초
        </p>
        {isMock && <p className={pct >= 70 ? 'ok-text' : 'warn'}>{pct >= 70 ? '목표 정답률(70%) 이상입니다' : '목표 정답률 70%에 못 미쳤습니다. 오답노트를 복습하세요'}</p>}
        <div className="domain-scores">
          {byDomain.map(({ d, n, ok }) => (
            <span key={d}>
              {DOMAIN_LABEL[d].split(' ')[0]} <b>{Math.round((ok / n) * 100)}%</b> <span className="muted">({ok}/{n})</span>
            </span>
          ))}
        </div>
        <button className="btn primary" onClick={onExit}>
          홈으로
        </button>
      </div>
      {first.length > 0 && (
        <div className="card">
          <div className="row between">
            <h3>{showAll ? `전체 문항 해설 (${first.length})` : `틀린 문항 해설 (${wrong.length})`}</h3>
            <button className="link" onClick={() => setShowAll(!showAll)}>
              {showAll ? '틀린 문항만' : '전체 보기'}
            </button>
          </div>
          <ul className="review-list">
            {list.map((r) => (
              <li key={r.q.id}>
                <button className="link left" onClick={() => setOpen(open === r.q.id ? null : r.q.id)}>
                  <span className={r.correct ? 'ok-text' : 'wrong-text'}>{r.correct ? '○' : '✕'}</span> {r.q.stem}
                </button>
                {open === r.q.id && (
                  <div className="review-body">
                    <p>
                      내 답: <span className={r.correct ? 'ok-text' : 'wrong-text'}>{r.selected.map((i) => r.q.options[i]).join(', ')}</span>
                    </p>
                    <p>
                      정답: <span className="ok-text">{r.q.answer.map((i) => r.q.options[i]).join(', ')}</span>
                    </p>
                    <p>{r.q.explanation}</p>
                    {isProlab(r.q) && <WhyWrong q={r.q} order={r.q.options.map((_, i) => i)} letters />}
                    <ReviewNote q={r.q} />
                    <Insight q={r.q} freq={r.q.topic ? freq.get(r.q.topic) : undefined} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
