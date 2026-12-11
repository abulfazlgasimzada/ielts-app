import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { isSafeRelativePath } from '../../shared/content/validate'

export function safeJoin(base: string, rel: string): string | null {
  if (!isSafeRelativePath(rel)) return null
  const root = resolve(base)
  const target = resolve(root, rel)
  const inside = relative(root, target)
  if (inside === '' || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside))
    return null
  return join(root, rel)
}
