// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { revealQuestion } from '../../src/renderer/exam/reveal'
import { InlineText } from '../../src/renderer/exam/questions/InlineText'
import { plainText } from '../../src/renderer/exam/questions/plainText'
import { QuestionGroupView } from '../../src/renderer/exam/questions/QuestionGroupView'
import { createSession, sessionReducer } from '../../src/shared/exam/session'
import type { QuestionGroup, Test } from '../../src/shared/content/schema'

afterEach(() => {
  cleanup()
})

const choices = [
  { key: 'A', text: 'Alpha' },
  { key: 'B', text: 'Beta' },
  { key: 'C', text: 'Gamma' },
  { key: 'D', text: 'Delta' }
]

function show(
  group: QuestionGroup,
  extra: { responses?: Record<number, string>; locked?: boolean } = {}
): { onAnswer: ReturnType<typeof vi.fn> } & ReturnType<typeof render> {
  const onAnswer = vi.fn()
  const view = render(
    <QuestionGroupView
      group={group}
      testId="t1"
      responses={extra.responses ?? {}}
      onAnswer={onAnswer}
      locked={extra.locked ?? false}
    />
  )
  return { onAnswer, ...view }
}

describe('InlineText', () => {
  it('renders bold and italic without raw markup', () => {
    const { container } = render(<InlineText text="Write **ONE WORD** from the *text*." />)
    expect(container.querySelector('strong')).toHaveTextContent('ONE WORD')
    expect(container.querySelector('em')).toHaveTextContent('text')
    expect(container).not.toHaveTextContent('*')
  })
})

describe('plainText', () => {
  it('strips bold and italic markers', () => {
    expect(plainText('Who is **the** *author*?')).toBe('Who is the author?')
  })
})

describe('revealQuestion', () => {
  it('focuses the fieldset when every checkbox is disabled', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => cb())
    Element.prototype.scrollIntoView = vi.fn()
    show(
      {
        id: 'g',
        instructions: '',
        type: 'mcq-multi',
        numbers: [5, 6],
        prompt: 'Which two?',
        options: choices,
        answer: ['A', 'C']
      },
      { locked: true }
    )
    revealQuestion(5)
    expect(document.getElementById('q-5')).toHaveFocus()
    vi.unstubAllGlobals()
  })
})

describe('choice questions', () => {
  it('mcq-single answers with the option key', () => {
    const { onAnswer, container } = show({
      id: 'g',
      instructions: 'Choose **A**.',
      type: 'mcq-single',
      questions: [{ number: 1, prompt: 'Pick', options: choices, answer: 'B' }]
    })
    expect(screen.getByRole('heading', { name: 'Question 1' })).toBeInTheDocument()
    expect(container.querySelector('#q-1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Beta/ }))
    expect(onAnswer).toHaveBeenCalledWith(1, 'B')
  })

  it('tfng and ynng answer with the label', () => {
    const tfng = show({
      id: 'g',
      instructions: '',
      type: 'tfng',
      questions: [{ number: 2, statement: 'Yes?', answer: 'TRUE' }]
    })
    fireEvent.click(screen.getByRole('radio', { name: 'NOT GIVEN' }))
    expect(tfng.onAnswer).toHaveBeenCalledWith(2, 'NOT GIVEN')
    cleanup()
    const ynng = show({
      id: 'g',
      instructions: '',
      type: 'ynng',
      questions: [{ number: 3, statement: 'Does it?', answer: 'YES' }]
    })
    fireEvent.click(screen.getByRole('radio', { name: 'YES' }))
    expect(ynng.onAnswer).toHaveBeenCalledWith(3, 'YES')
  })

  const multi: QuestionGroup = {
    id: 'g',
    instructions: '',
    type: 'mcq-multi',
    numbers: [5, 6],
    prompt: 'Which two?',
    options: choices,
    answer: ['A', 'C']
  }

  it('mcq-multi assigns sorted picks to numbers and blocks a third pick', () => {
    const { onAnswer } = show(multi, { responses: { 5: 'B', 6: 'D' } })
    expect(screen.getByText('Choose TWO letters.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Alpha/ })).toBeDisabled()
    cleanup()
    const picked = show(multi, { responses: { 5: 'D' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /Alpha/ }))
    expect(picked.onAnswer).toHaveBeenCalledWith(5, 'A')
    expect(picked.onAnswer).toHaveBeenCalledWith(6, 'D')
    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('matching disables an option that another question already uses', () => {
    const { onAnswer } = show(
      {
        id: 'g',
        instructions: '',
        type: 'matching',
        optionsTitle: 'People',
        options: choices,
        allowReuse: false,
        questions: [
          { number: 7, prompt: 'First', answer: 'A' },
          { number: 8, prompt: 'Second', answer: 'B' }
        ]
      },
      { responses: { 7: 'A' } }
    )
    const second = screen.getAllByRole('combobox')[1]
    expect(second.querySelector('option[value="A"]')).toBeDisabled()
    expect(second.querySelector('option[value="B"]')).not.toBeDisabled()
    fireEvent.change(second, { target: { value: 'C' } })
    expect(onAnswer).toHaveBeenCalledWith(8, 'C')
  })
})

describe('typed answers', () => {
  const gapFill: QuestionGroup = {
    id: 'g',
    instructions: '',
    type: 'gap-fill',
    wordLimit: { maxWords: 1, allowNumber: false },
    layout: 'text',
    lines: ['Bees make {{10}} in hives.'],
    answers: { '10': ['honey'] }
  }

  it('sends typed text on every change and null when cleared', () => {
    const { onAnswer } = show(gapFill, { responses: { 10: 'honey' } })
    const input = screen.getByRole('textbox')
    expect(input).toHaveAttribute('placeholder', '10')
    fireEvent.change(input, { target: { value: ' wax ' } })
    expect(onAnswer).toHaveBeenCalledWith(10, 'wax')
    fireEvent.change(input, { target: { value: '  ' } })
    expect(onAnswer).toHaveBeenLastCalledWith(10, null)
  })

  it('keeps the typed text when time runs out right after typing', () => {
    const test = {
      formatVersion: 1,
      id: 't1',
      title: 'T',
      kind: 'academic',
      reading: { passages: [{ id: 'p1', title: 'P', blocks: [], groups: [gapFill] }] }
    } as Test
    let state = sessionReducer(test, createSession(test, { section: 'reading', mode: 'exam' }), {
      type: 'start'
    })
    const onAnswer = (n: number, value: string | null): void => {
      state = sessionReducer(test, state, { type: 'answer', number: n, value })
    }
    render(
      <QuestionGroupView
        group={gapFill}
        testId="t1"
        responses={{}}
        onAnswer={onAnswer}
        locked={false}
      />
    )
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'wax' } })
    state = sessionReducer(test, state, { type: 'tick', deltaMs: 4_000_000 })
    expect(state.status).toBe('submitted')
    expect(state.responses[10]).toBe('wax')
  })

  it('short-answer sends on blur', () => {
    const { onAnswer } = show({
      id: 'g',
      instructions: '',
      type: 'short-answer',
      wordLimit: { maxWords: 2, allowNumber: true },
      questions: [{ number: 11, prompt: 'Who?', answer: ['bee'] }]
    })
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'a bee' } })
    fireEvent.blur(input)
    expect(onAnswer).toHaveBeenCalledWith(11, 'a bee')
  })

  it('diagram-label places inputs by percent over the image', () => {
    const { container, onAnswer } = show({
      id: 'g',
      instructions: '',
      type: 'diagram-label',
      wordLimit: { maxWords: 1, allowNumber: false },
      image: { src: 'images/hive 1.png', alt: 'A hive' },
      labels: [{ number: 12, x: 25, y: 40, answer: ['comb'] }]
    })
    expect(screen.getByAltText('A hive')).toHaveAttribute(
      'src',
      'ielts-content://test/t1/images/hive%201.png'
    )
    expect(container.querySelector('#q-12')).toHaveStyle({ left: '25%', top: '40%' })
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'comb' } })
    fireEvent.blur(input)
    expect(onAnswer).toHaveBeenCalledWith(12, 'comb')
  })
})

describe('word-bank', () => {
  const wordBank: QuestionGroup = {
    id: 'g',
    instructions: '',
    type: 'word-bank',
    options: choices,
    lines: ['The {{21}} and the {{22}}.'],
    answers: { '21': 'C', '22': 'A' }
  }

  it('fills a slot by clicking the slot and then an option', () => {
    const { onAnswer } = show(wordBank)
    fireEvent.click(screen.getByRole('button', { name: 'Question 21, empty' }))
    fireEvent.click(screen.getByRole('option', { name: /Gamma/ }))
    expect(onAnswer).toHaveBeenCalledWith(21, 'C')
  })

  it('greys out used options and clears a slot with the cross', () => {
    const { onAnswer } = show(wordBank, { responses: { 21: 'C' } })
    expect(screen.getByRole('button', { name: /^C Gamma/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Clear question 21' }))
    expect(onAnswer).toHaveBeenCalledWith(21, null)
  })

  it('drops a dragged chip onto a slot', () => {
    const { onAnswer } = show(wordBank)
    const slot = screen.getByRole('button', { name: 'Question 22, empty' }).parentElement!
    document.elementsFromPoint = () => [slot]
    const chip = screen.getByRole('button', { name: /^B Beta/ })
    fireEvent.pointerDown(chip, { clientX: 0, clientY: 0, pointerId: 1 })
    fireEvent.pointerMove(chip, { clientX: 30, clientY: 10, pointerId: 1 })
    expect(chip).toHaveStyle({ transform: 'translate(30px, 10px)' })
    fireEvent.pointerUp(chip, { clientX: 30, clientY: 10, pointerId: 1 })
    expect(onAnswer).toHaveBeenCalledWith(22, 'B')
  })
})

describe('locked and review', () => {
  it('disables inputs when locked', () => {
    show(
      {
        id: 'g',
        instructions: '',
        type: 'short-answer',
        wordLimit: { maxWords: 1, allowNumber: false },
        questions: [{ number: 1, prompt: 'Who?', answer: ['bee'] }]
      },
      { locked: true }
    )
    expect(screen.getByRole('textbox')).toBeDisabled()
  })

  it('shows the expected answer and explanation for a wrong answer', () => {
    render(
      <QuestionGroupView
        testId="t1"
        group={{
          id: 'g',
          instructions: '',
          type: 'tfng',
          questions: [
            { number: 1, statement: 'S1', answer: 'TRUE', explanation: 'See paragraph A.' },
            { number: 2, statement: 'S2', answer: 'FALSE' }
          ]
        }}
        responses={{ 1: 'FALSE', 2: 'FALSE' }}
        onAnswer={vi.fn()}
        locked={false}
        review={{
          1: { correct: false, expected: 'TRUE' },
          2: { correct: true, expected: 'FALSE' }
        }}
      />
    )
    expect(screen.getByText('Correct answer: TRUE')).toBeInTheDocument()
    expect(screen.getByText('See paragraph A.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Correct' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Incorrect' })).toBeInTheDocument()
    screen.getAllByRole('radio').forEach((radio) => expect(radio).toBeDisabled())
  })
})
