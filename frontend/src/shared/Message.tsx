import type { ReactNode } from 'react'

export function Message({ children }: { children: ReactNode }) {
  return <div role="status" className="panel message">{children}</div>
}
