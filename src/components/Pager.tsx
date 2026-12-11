/** 쪽 이동: 이전 · 쪽 선택 · 다음. 한 쪽뿐이면 그리지 않는다. */
export function Pager({ page, pages, go }: { page: number; pages: number; go: (n: number) => void }) {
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
