import { api } from '../../api'

// Removes every attempt that belongs to one full exam.
export async function discardFullExam(fullExamId: string): Promise<void> {
  const all = await api.attempts.list()
  const ids = all.filter((a) => a.fullExamId === fullExamId).map((a) => a.id)
  for (const id of ids) await api.attempts.remove(id)
}
