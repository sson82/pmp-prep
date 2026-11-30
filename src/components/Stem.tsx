/** 문항 지문. 마크다운 표(| a | b |) 블록은 표로 그린다 */
export function Stem({ text, sub }: { text: string; sub?: boolean }) {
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
        return <p key={i}>{b}</p>
      })}
    </div>
  )
}
