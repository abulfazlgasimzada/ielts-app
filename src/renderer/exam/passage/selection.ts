export interface BlockRange {
  blockId: string
  start: number
  end: number
}

function textOffset(block: Element, container: Node, offset: number): number {
  const measure = document.createRange()
  measure.selectNodeContents(block)
  measure.setEnd(container, offset)
  return measure.toString().length
}

/** One range per block the selection touches; text outside the blocks is ignored. */
export function selectionToRanges(root: HTMLElement, sel: Selection): BlockRange[] {
  if (sel.rangeCount === 0 || sel.isCollapsed) return []
  const picked = sel.getRangeAt(0)
  const found: BlockRange[] = []
  for (const block of root.querySelectorAll<HTMLElement>('[data-block-id]')) {
    const whole = document.createRange()
    whole.selectNodeContents(block)
    const startSide = whole.comparePoint(picked.startContainer, picked.startOffset)
    const endSide = whole.comparePoint(picked.endContainer, picked.endOffset)
    if (startSide > 0 || endSide < 0) continue
    const length = block.textContent?.length ?? 0
    const start = startSide < 0 ? 0 : textOffset(block, picked.startContainer, picked.startOffset)
    const end = endSide > 0 ? length : textOffset(block, picked.endContainer, picked.endOffset)
    if (end > start) found.push({ blockId: block.dataset.blockId ?? '', start, end })
  }
  return found
}
