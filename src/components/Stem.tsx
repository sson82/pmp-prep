import type { ReactNode } from 'react'

/** text 안의 핵심 문구를 <mark>로 감싼다 (긴 구절 우선, 대소문자 무시) */
export function highlight(text: string, phrases?: string[]): ReactNode {
  const ps = (phrases ?? []).filter((p) => p.trim().length > 1).sort((a, b) => b.length - a.length)
  if (!ps.length) return text
  const re = new RegExp(`(${ps.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  const parts = text.split(re)
  if (parts.length === 1) return text
  return parts.map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))
}

/** 문항 지문. 마크다운 표(| a | b |) 블록은 표로 그린다 */
export function Stem({ text, sub, marks }: { text: string; sub?: boolean; marks?: string[] }) {
  const blocks = text.split(/\n{2,}/)
  return (
    <div className={sub ? 'stem stem-sub' : 'stem'}>
      {blocks.map((b, i) => {
        const rows = b.split('\n')
        if (rows.length > 1 && rows.every((r) => r.trim().startsWith('|'))) {
          const cells = rows.filter((r) => !/^\|[\s|:-]+\|?$/.test(r.trim())).map((r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
          const [head, ...body] = cells
          return (
            <div className="stem-table" key={i}>
              <table>
                <thead>
                  <tr>{head.map((c, j) => <th key={j}>{c}</th>)}</tr>
                </thead>
                <tbody>
                  {body.map((r, k) => (
                    <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        return <p key={i}>{highlight(b, marks)}</p>
      })}
    </div>
  )
}
