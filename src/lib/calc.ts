// 계산 연습: 숫자가 매번 바뀌는 계산 문제를 만든다. 답은 여기서 계산하므로 항상 식과 일치한다.

export interface CalcProblem {
  kind: string
  /** 문제 본문 */
  text: string
  /** 정답 값 */
  answer: number
  /** 허용 오차 (절댓값) */
  tol: number
  /** 답 단위·형식 안내. 예: '만원', '소수 둘째 자리' */
  unit: string
  /** 풀이 (줄 단위) */
  steps: string[]
  /** 결과 해석 한 줄 */
  read?: string
}

export type Rand = () => number

const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
const pick = <T,>(r: Rand, xs: T[]): T => xs[Math.floor(r() * xs.length)]
const r2 = (n: number) => Math.round(n * 100) / 100
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('ko-KR') : r2(n).toLocaleString('ko-KR'))

/** EVM 공통 값: BAC·PV·EV·AC (만원) */
function evm(r: Rand) {
  const bac = int(r, 4, 20) * 500
  const pv = Math.round((bac * int(r, 3, 8)) / 10 / 10) * 10
  const ev = Math.round((pv * int(r, 70, 125)) / 100 / 10) * 10
  let ac = Math.round((ev * int(r, 75, 130)) / 100 / 10) * 10
  if (ac === ev) ac += 50
  return { bac, pv, ev, ac }
}
const given = (v: { bac: number; pv: number; ev: number; ac: number }, keys: ('bac' | 'pv' | 'ev' | 'ac')[]) =>
  keys.map((k) => `${k.toUpperCase()} ${fmt(v[k])}만원`).join(', ')

type Gen = (r: Rand) => CalcProblem

export const GENERATORS: { kind: string; group: string; make: Gen }[] = [
  {
    kind: 'CV (원가차이 · Cost Variance)',
    group: 'EVM',
    make: (r) => {
      const v = evm(r)
      const a = v.ev - v.ac
      return {
        kind: 'CV (원가차이 · Cost Variance)',
        text: `${given(v, ['pv', 'ev', 'ac'])}. 원가차이(CV)는?`,
        answer: a,
        tol: 0.5,
        unit: '만원',
        steps: ['CV = EV − AC', `= ${fmt(v.ev)} − ${fmt(v.ac)} = ${fmt(a)}`],
        read: a < 0 ? '음수 → 한 일의 가치보다 돈을 더 썼다(예산 초과).' : '양수 → 한 일의 가치보다 돈을 덜 썼다(예산 절감).',
      }
    },
  },
  {
    kind: 'SV (일정차이 · Schedule Variance)',
    group: 'EVM',
    make: (r) => {
      const v = evm(r)
      const a = v.ev - v.pv
      return {
        kind: 'SV (일정차이 · Schedule Variance)',
        text: `${given(v, ['pv', 'ev', 'ac'])}. 일정차이(SV)는?`,
        answer: a,
        tol: 0.5,
        unit: '만원',
        steps: ['SV = EV − PV', `= ${fmt(v.ev)} − ${fmt(v.pv)} = ${fmt(a)}`],
        read: a < 0 ? '음수 → 계획보다 덜 했다(일정 지연).' : a > 0 ? '양수 → 계획보다 더 했다(일정 앞섬).' : '0 → 계획대로.',
      }
    },
  },
  {
    kind: 'CPI (원가성과지수 · Cost Performance Index)',
    group: 'EVM',
    make: (r) => {
      const v = evm(r)
      const a = v.ev / v.ac
      return {
        kind: 'CPI (원가성과지수 · Cost Performance Index)',
        text: `${given(v, ['pv', 'ev', 'ac'])}. 원가성과지수(CPI)는?`,
        answer: r2(a),
        tol: 0.011,
        unit: '소수 둘째 자리',
        steps: ['CPI = EV ÷ AC', `= ${fmt(v.ev)} ÷ ${fmt(v.ac)} = ${r2(a)}`],
        read: a < 1 ? '1 미만 → 쓴 돈 1원당 1원어치를 못 했다(예산 초과).' : '1 이상 → 쓴 돈보다 많이 해냈다(예산 절감).',
      }
    },
  },
  {
    kind: 'SPI (일정성과지수 · Schedule Performance Index)',
    group: 'EVM',
    make: (r) => {
      const v = evm(r)
      const a = v.ev / v.pv
      return {
        kind: 'SPI (일정성과지수 · Schedule Performance Index)',
        text: `${given(v, ['pv', 'ev', 'ac'])}. 일정성과지수(SPI)는?`,
        answer: r2(a),
        tol: 0.011,
        unit: '소수 둘째 자리',
        steps: ['SPI = EV ÷ PV', `= ${fmt(v.ev)} ÷ ${fmt(v.pv)} = ${r2(a)}`],
        read: a < 1 ? '1 미만 → 일정 지연.' : a > 1 ? '1 초과 → 일정 앞섬.' : '1 → 계획대로.',
      }
    },
  },
  {
    kind: 'EAC (완료시점 산정치 · Estimate at Completion)',
    group: 'EVM',
    make: (r) => {
      const v = evm(r)
      const cpi = v.ev / v.ac
      const typical = r() < 0.6
      const a = typical ? v.bac / cpi : v.ac + (v.bac - v.ev)
      return {
        kind: 'EAC (완료시점 산정치 · Estimate at Completion)',
        text: typical
          ? `${given(v, ['bac', 'ev', 'ac'])}. 지금까지의 원가 효율이 끝까지 이어진다고 볼 때 완료시점 산정치(EAC)는?`
          : `${given(v, ['bac', 'ev', 'ac'])}. 지금까지의 차이는 일회성이고 남은 작업은 원래 계획한 예산대로 진행된다고 볼 때 완료시점 산정치(EAC)는?`,
        answer: Math.round(a),
        // CPI 를 소수 둘째 자리로 반올림해 계산한 답도 정답으로 본다
        tol: typical ? Math.abs(v.bac / r2(cpi) - a) + 1 : 1,
        unit: '만원 (반올림)',
        steps: typical
          ? ['효율이 이어진다 → EAC = BAC ÷ CPI', `CPI = ${fmt(v.ev)} ÷ ${fmt(v.ac)} = ${r2(cpi)}`, `EAC = ${fmt(v.bac)} ÷ (${fmt(v.ev)} ÷ ${fmt(v.ac)}) ≈ ${fmt(Math.round(a))}`, `(CPI 를 ${r2(cpi)} 로 반올림해 계산하면 ${fmt(Math.round(v.bac / r2(cpi)))} — 시험에서는 가장 가까운 보기를 고른다)`]
          : ['차이가 일회성 → EAC = AC + (BAC − EV)', `= ${fmt(v.ac)} + (${fmt(v.bac)} − ${fmt(v.ev)}) = ${fmt(a)}`],
        read: a > v.bac ? 'EAC > BAC → 총 예산을 넘길 전망.' : 'EAC ≤ BAC → 총 예산 안에서 끝날 전망.',
      }
    },
  },
  {
    kind: 'VAC (완료시점 차이 · Variance at Completion)',
    group: 'EVM',
    make: (r) => {
      const v = evm(r)
      const eac = Math.round((v.bac / (v.ev / v.ac)) / 10) * 10
      const a = v.bac - eac
      return {
        kind: 'VAC (완료시점 차이 · Variance at Completion)',
        text: `BAC ${fmt(v.bac)}만원, EAC ${fmt(eac)}만원. 완료시점 차이(VAC)는?`,
        answer: a,
        tol: 0.5,
        unit: '만원',
        steps: ['VAC = BAC − EAC', `= ${fmt(v.bac)} − ${fmt(eac)} = ${fmt(a)}`],
        read: a < 0 ? '음수 → 끝났을 때 예산을 그만큼 넘긴다.' : '양수 → 끝났을 때 예산이 그만큼 남는다.',
      }
    },
  },
  {
    kind: 'TCPI (완료성과지수 · To-Complete Performance Index)',
    group: 'EVM',
    make: (r) => {
      let v = evm(r)
      while (v.bac - v.ac <= 0) v = evm(r)
      const a = (v.bac - v.ev) / (v.bac - v.ac)
      return {
        kind: 'TCPI (완료성과지수 · To-Complete Performance Index)',
        text: `${given(v, ['bac', 'ev', 'ac'])}. 원래 예산(BAC) 안에서 끝내려면 남은 작업에서 내야 하는 원가 효율(TCPI)은?`,
        answer: r2(a),
        tol: 0.011,
        unit: '소수 둘째 자리',
        steps: ['TCPI = (BAC − EV) ÷ (BAC − AC)  → 남은 일 ÷ 남은 돈', `= (${fmt(v.bac)} − ${fmt(v.ev)}) ÷ (${fmt(v.bac)} − ${fmt(v.ac)})`, `= ${fmt(v.bac - v.ev)} ÷ ${fmt(v.bac - v.ac)} = ${r2(a)}`],
        read: a > 1 ? '1 초과 → 지금까지보다 더 효율적으로 해야 예산을 맞춘다.' : '1 이하 → 지금보다 여유 있게 해도 예산을 맞춘다.',
      }
    },
  },
  {
    kind: '3점 산정 (Three-Point Estimating · PERT)',
    group: '일정 · 산정',
    make: (r) => {
      const m = int(r, 6, 30)
      const o = m - int(r, 1, 5)
      const p = m + int(r, 2, 12)
      const beta = r() < 0.7
      const a = beta ? (o + 4 * m + p) / 6 : (o + m + p) / 3
      return {
        kind: '3점 산정 (Three-Point Estimating · PERT)',
        text: `활동 기간의 낙관치 ${o}일, 최빈치 ${m}일, 비관치 ${p}일. ${beta ? '베타 분포(PERT)' : '삼각 분포'}로 산정한 기대 기간은?`,
        answer: r2(a),
        tol: 0.011,
        unit: '일 (소수 둘째 자리)',
        steps: beta ? ['E = (O + 4M + P) ÷ 6', `= (${o} + 4×${m} + ${p}) ÷ 6 = ${o + 4 * m + p} ÷ 6 = ${r2(a)}`] : ['E = (O + M + P) ÷ 3', `= (${o} + ${m} + ${p}) ÷ 3 = ${r2(a)}`],
        read: beta ? '베타 분포는 최빈치에 4배 가중치를 준다. 문제에 "PERT"·"가중"이 없고 "삼각"·"단순 평균"이면 3으로 나눈다.' : '삼각 분포는 세 값을 똑같이 본다.',
      }
    },
  },
  {
    kind: '표준편차 (Standard Deviation)',
    group: '일정 · 산정',
    make: (r) => {
      const o = int(r, 4, 20)
      const p = o + int(r, 1, 6) * 6
      const a = (p - o) / 6
      return {
        kind: '표준편차 (Standard Deviation)',
        text: `활동 기간의 낙관치 ${o}일, 비관치 ${p}일. 표준편차(σ)는?`,
        answer: r2(a),
        tol: 0.011,
        unit: '일',
        steps: ['σ = (P − O) ÷ 6', `= (${p} − ${o}) ÷ 6 = ${r2(a)}`],
        read: '기대 기간 ± 1σ 안에 들 확률 약 68%, ± 2σ 약 95%, ± 3σ 약 99.7%.',
      }
    },
  },
  {
    kind: '총 여유 (Total Float)',
    group: '일정 · 산정',
    make: (r) => {
      const es = int(r, 3, 20)
      const d = int(r, 2, 9)
      const fl = int(r, 0, 8)
      const useFinish = r() < 0.5
      return {
        kind: '총 여유 (Total Float)',
        text: useFinish
          ? `어떤 활동의 가장 빠른 종료일(EF)이 ${es + d}일, 가장 늦은 종료일(LF)이 ${es + d + fl}일이다. 총 여유는?`
          : `어떤 활동의 가장 빠른 시작일(ES)이 ${es}일, 가장 늦은 시작일(LS)이 ${es + fl}일이다. 총 여유는?`,
        answer: fl,
        tol: 0.01,
        unit: '일',
        steps: useFinish ? ['총 여유 = LF − EF', `= ${es + d + fl} − ${es + d} = ${fl}`] : ['총 여유 = LS − ES', `= ${es + fl} − ${es} = ${fl}`],
        read: fl === 0 ? '여유 0 → 주공정 위의 활동. 늦어지면 프로젝트 종료일이 밀린다.' : `이 활동은 ${fl}일까지 늦어져도 프로젝트 종료일에 영향이 없다.`,
      }
    },
  },
  {
    kind: '주공정 (Critical Path)',
    group: '일정 · 산정',
    make: (r) => {
      const [a, b, c, d, e] = [int(r, 2, 8), int(r, 2, 9), int(r, 2, 9), int(r, 2, 9), int(r, 2, 6)]
      const p1 = a + b + d + e
      const p2 = a + c + e
      const ans = Math.max(p1, p2)
      return {
        kind: '주공정 (Critical Path)',
        text: `활동 A(${a}일) 다음에 B(${b}일)와 C(${c}일)가 동시에 시작한다. B 다음에 D(${d}일)가 오고, D와 C가 모두 끝나야 E(${e}일)를 시작한다. 프로젝트 기간(주공정 길이)은?`,
        answer: ans,
        tol: 0.01,
        unit: '일',
        steps: [`경로 1: A→B→D→E = ${a}+${b}+${d}+${e} = ${p1}`, `경로 2: A→C→E = ${a}+${c}+${e} = ${p2}`, `가장 긴 경로가 주공정 → ${ans}일`],
        read: p1 === p2 ? '두 경로 길이가 같다 → 주공정이 두 개라 일정 리스크가 커진다.' : `짧은 경로의 여유는 ${Math.abs(p1 - p2)}일이다.`,
      }
    },
  },
  {
    kind: '의사소통 채널 수 (Communication Channels)',
    group: '의사소통 · 리스크',
    make: (r) => {
      const n = int(r, 4, 16)
      const add = r() < 0.5 ? int(r, 2, 5) : 0
      const base = (n * (n - 1)) / 2
      const after = ((n + add) * (n + add - 1)) / 2
      return add
        ? {
            kind: '의사소통 채널 수 (Communication Channels)',
            text: `프로젝트 관리자를 포함해 ${n}명이던 팀에 ${add}명이 합류했다. 의사소통 채널은 몇 개 늘어났는가?`,
            answer: after - base,
            tol: 0.01,
            unit: '개',
            steps: ['채널 수 = n(n − 1) ÷ 2', `전: ${n}×${n - 1}÷2 = ${base}`, `후: ${n + add}×${n + add - 1}÷2 = ${after}`, `증가분 = ${after} − ${base} = ${after - base}`],
            read: '"늘어난 수"를 묻는지 "전체 수"를 묻는지, PM이 인원에 포함됐는지 확인한다.',
          }
        : {
            kind: '의사소통 채널 수 (Communication Channels)',
            text: `프로젝트 관리자를 포함해 팀이 ${n}명이다. 의사소통 채널 수는?`,
            answer: base,
            tol: 0.01,
            unit: '개',
            steps: ['채널 수 = n(n − 1) ÷ 2', `= ${n} × ${n - 1} ÷ 2 = ${base}`],
            read: '문제가 "팀원 n명과 PM"이라고 하면 n에 1을 더해 계산한다.',
          }
    },
  },
  {
    kind: 'EMV (기대 금전 가치 · Expected Monetary Value)',
    group: '의사소통 · 리스크',
    make: (r) => {
      const p1 = int(r, 1, 6) * 10
      const loss = int(r, 2, 20) * 100
      const p2 = int(r, 1, 5) * 10
      const gain = int(r, 2, 15) * 100
      const a = (-p1 * loss + p2 * gain) / 100
      return {
        kind: 'EMV (기대 금전 가치 · Expected Monetary Value)',
        text: `위협: 발생 확률 ${p1}%, 발생 시 손실 ${fmt(loss)}만원. 기회: 발생 확률 ${p2}%, 발생 시 이익 ${fmt(gain)}만원. 두 리스크를 합한 기대 금전 가치(EMV)는?`,
        answer: a,
        tol: 0.5,
        unit: '만원 (손실은 음수)',
        steps: ['EMV = Σ(확률 × 영향 금액), 위협은 −, 기회는 +', `위협: ${p1 / 100} × (−${fmt(loss)}) = ${fmt((-p1 * loss) / 100)}`, `기회: ${p2 / 100} × ${fmt(gain)} = ${fmt((p2 * gain) / 100)}`, `합계 = ${fmt(a)}`],
        read: a < 0 ? '음수 → 그만큼을 우발사태 예비비 산정 근거로 쓴다.' : '양수 → 기대값으로는 이익이다.',
      }
    },
  },
  {
    kind: '회수 기간 (Payback Period)',
    group: '원가 · 재무',
    make: (r) => {
      const inflow = int(r, 2, 12) * 100
      const months = pick(r, [6, 8, 10, 12, 15, 18, 24, 30])
      const invest = inflow * months
      return {
        kind: '회수 기간 (Payback Period)',
        text: `초기 투자 ${fmt(invest)}만원, 매달 순현금유입 ${fmt(inflow)}만원. 회수 기간은?`,
        answer: months,
        tol: 0.01,
        unit: '개월',
        steps: ['회수 기간 = 초기 투자액 ÷ 기간당 순현금유입', `= ${fmt(invest)} ÷ ${fmt(inflow)} = ${months}`],
        read: '회수 기간은 짧을수록 좋다. NPV·IRR·BCR·ROI는 클수록 좋다.',
      }
    },
  },
  {
    kind: 'BCR (편익 대 비용 비율 · Benefit-Cost Ratio)',
    group: '원가 · 재무',
    make: (r) => {
      const cost = int(r, 4, 20) * 100
      const ben = Math.round((cost * int(r, 70, 220)) / 100 / 10) * 10
      const a = ben / cost
      return {
        kind: 'BCR (편익 대 비용 비율 · Benefit-Cost Ratio)',
        text: `편익의 현재가치 ${fmt(ben)}만원, 비용의 현재가치 ${fmt(cost)}만원. 편익 대 비용 비율(BCR)은?`,
        answer: r2(a),
        tol: 0.011,
        unit: '소수 둘째 자리',
        steps: ['BCR = 편익의 현재가치 ÷ 비용의 현재가치', `= ${fmt(ben)} ÷ ${fmt(cost)} = ${r2(a)}`],
        read: a > 1 ? '1 초과 → 편익이 비용보다 크다(투자 가치 있음).' : '1 이하 → 편익이 비용을 넘지 못한다.',
      }
    },
  },
  {
    kind: '벨로시티 (Velocity) · 남은 이터레이션',
    group: '애자일',
    make: (r) => {
      const vs = [int(r, 18, 40), int(r, 18, 40), int(r, 18, 40)]
      const avg = (vs[0] + vs[1] + vs[2]) / 3
      const left = int(r, 80, 300)
      const a = Math.ceil(left / avg)
      return {
        kind: '벨로시티 (Velocity) · 남은 이터레이션',
        text: `최근 세 스프린트에서 완료한 스토리 포인트가 ${vs.join(', ')}이다. 남은 백로그가 ${left}포인트라면 몇 번의 스프린트가 더 필요한가?`,
        answer: a,
        tol: 0.01,
        unit: '회 (올림)',
        steps: [`평균 벨로시티 = (${vs.join(' + ')}) ÷ 3 = ${r2(avg)}`, `남은 스프린트 = ${left} ÷ ${r2(avg)} = ${r2(left / avg)} → 올림 ${a}`],
        read: '스프린트는 쪼갤 수 없으므로 올림한다. 벨로시티는 팀 간 비교용이 아니라 그 팀의 예측용이다.',
      }
    },
  },
]

export const CALC_GROUPS = [...new Set(GENERATORS.map((g) => g.group))]

export function makeProblem(r: Rand = Math.random, group?: string): CalcProblem {
  const pool = group ? GENERATORS.filter((g) => g.group === group) : GENERATORS
  return pick(r, pool).make(r)
}

/** 입력한 답이 맞는지. 쉼표·공백·단위 글자는 무시한다. */
export function checkAnswer(p: CalcProblem, input: string): boolean | null {
  const s = input.replace(/[,\s]/g, '').replace(/−/g, '-').replace(/[^0-9.\-]/g, '')
  if (!s || s === '-' || s === '.') return null
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return Math.abs(n - p.answer) <= p.tol + 1e-9
}
