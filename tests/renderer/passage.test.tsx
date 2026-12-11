// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PassageView } from '../../src/renderer/exam/passage/PassageView'
import { selectionToRanges } from '../../src/renderer/exam/passage/selection'
import type { Passage } from '../../src/shared/content/schema'
import type { Annotation } from '../../src/shared/exam/annotations'

afterEach(cleanup)

const passage: Passage = {
  id: 'p1',
  title: 'Bees',
  blocks: [
    { id: 'b1', type: 'paragraph', label: 'A', text: 'Bees make honey.' },
    { id: 'b2', type: 'paragraph', text: 'Wasps do not.' },
    { id: 'b3', type: 'image', src: 'images/hive 1.png', alt: 'A hive' }
  ]
} as Passage

function firstText(el: Element): Text {
  return el.firstChild as Text
}

describe('selectionToRanges', () => {
  it('returns one range per block with offsets inside each block', () => {
    document.body.innerHTML = `<div id="root"><h2>Title</h2>
      <p><span data-block-id="b1">Bees make honey.</span></p>
      <p><span data-block-id="b2">Wasps do not.</span></p></div>`
    const root = document.getElementById('root') as HTMLElement
    const first = root.querySelector('[data-block-id="b1"]') as Element
    const second = root.querySelector('[data-block-id="b2"]') as Element
    const range = document.createRange()
    range.setStart(firstText(first), 5)
    range.setEnd(firstText(second), 5)
    const sel = window.getSelection() as Selection
    sel.removeAllRanges()
    sel.addRange(range)
    expect(selectionToRanges(root, sel)).toEqual([
      { blockId: 'b1', start: 5, end: 16 },
      { blockId: 'b2', start: 0, end: 5 }
    ])
  })

  it('clips a selection that starts in the title', () => {
    document.body.innerHTML = `<div id="root"><h2 id="t">Title</h2>
      <p><span data-block-id="b1">Bees make honey.</span></p></div>`
    const root = document.getElementById('root') as HTMLElement
    const range = document.createRange()
    range.setStart(firstText(document.getElementById('t') as Element), 2)
    range.setEnd(firstText(root.querySelector('[data-block-id]') as Element), 4)
    const sel = window.getSelection() as Selection
    sel.removeAllRanges()
    sel.addRange(range)
    expect(selectionToRanges(root, sel)).toEqual([{ blockId: 'b1', start: 0, end: 4 }])
  })
})

describe('PassageView', () => {
  it('renders highlights as mark elements', () => {
    const annotations: Annotation[] = [
      { id: 'h', blockId: 'b1', start: 0, end: 4, kind: 'highlight' }
    ]
    render(
      <PassageView passage={passage} testId="t1" annotations={annotations} dispatch={vi.fn()} />
    )
    const mark = document.querySelector('mark')
    expect(mark).toHaveTextContent('Bees')
  })

  it('shows the paragraph label, notes count and image url', () => {
    const annotations: Annotation[] = [
      { id: 'n', blockId: 'b2', start: 0, end: 5, kind: 'note', note: 'wasps' }
    ]
    render(
      <PassageView passage={passage} testId="t1" annotations={annotations} dispatch={vi.fn()} />
    )
    expect(screen.getByText('A').tagName).toBe('STRONG')
    expect(screen.getByRole('button', { name: 'Notes (1)' })).toBeInTheDocument()
    expect(screen.getByAltText('A hive')).toHaveAttribute(
      'src',
      'ielts-content://test/t1/images/hive%201.png'
    )
  })

  it('dispatches a note from the panel delete button', () => {
    const dispatch = vi.fn()
    const annotations: Annotation[] = [
      { id: 'n', blockId: 'b2', start: 0, end: 5, kind: 'note', note: 'wasps' }
    ]
    render(
      <PassageView passage={passage} testId="t1" annotations={annotations} dispatch={dispatch} />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Notes (1)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'removeAnnotation', id: 'n' })
  })
})
