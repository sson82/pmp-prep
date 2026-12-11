import { useRef, useState } from 'react'

/** 목록을 쪽으로 나눈다. resetKey(필터 조건)가 바뀌면 1쪽으로 돌아간다. */
export function usePaged<T>(rows: T[], size: number, resetKey: string) {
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
