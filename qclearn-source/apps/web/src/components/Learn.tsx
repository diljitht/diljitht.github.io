import type { Doc } from '../document.ts'
import type { Block, Lesson } from '../learn.ts'
import { Figure } from './Figure.tsx'
import { Maths, Prose } from './Prose.tsx'

type Example = { id: string; name: string; about: string; doc: Doc }
type Props = {
  lessons: Lesson[]
  examples: Example[]
  /** The page being read: a lesson id, or `ex-` and an example id. */
  lessonId: string | null
  onSelect: (id: string | null) => void
  onOpen: (doc: Doc) => void
}

const exampleKey = (id: string) => `ex-${id}`

function Blocks({ page, blocks, onOpen }: { page: string; blocks: Block[]; onOpen: (doc: Doc) => void }) {
  return (
    <>
      {blocks.map((block, i) => {
        if ('p' in block) return <Prose key={i} text={block.p} />
        if ('h' in block) return <h3 key={i}>{block.h}</h3>
        if ('math' in block) return <div key={i} className="math-block"><Maths latex={block.math} display /></div>
        if ('list' in block) return <ul key={i}>{block.list.map((item, j) => <li key={j}><Prose text={item} /></li>)}</ul>
        return <Figure key={`${page}-${i}`} doc={block.figure.doc} caption={block.figure.caption} onOpen={onOpen} />
      })}
    </>
  )
}

/** The lessons, the example pages, and the page being read. */
export function Learn({ lessons, examples, lessonId, onSelect, onOpen }: Props) {
  const lesson = lessons.find(l => l.id === lessonId)
  const example = examples.find(e => exampleKey(e.id) === lessonId)
  const link = (id: string, label: string) => (
    <li key={id}>
      <button type="button" aria-current={lessonId === id ? 'page' : undefined} onClick={() => onSelect(id)}>{label}</button>
    </li>
  )
  return (
    <div className="learn">
      <nav aria-label="Lessons">
        <h2>Lessons</h2>
        <ol>{lessons.map((l, i) => link(l.id, `${i + 1}. ${l.title}`))}</ol>
        <h2>Examples</h2>
        <ul>{examples.map(e => link(exampleKey(e.id), e.name))}</ul>
      </nav>
      <article key={lessonId ?? 'start'}>
        {lesson ? (
          <>
            <h2>{lesson.title}</h2>
            <Blocks page={lesson.id} blocks={lesson.blocks} onOpen={onOpen} />
          </>
        ) : example ? (
          <>
            <h2>{example.name}</h2>
            <Prose text={example.about} />
            <Figure key={example.id} doc={example.doc} caption={`${example.name}: step through it, or open it in the editor to change it.`} onOpen={onOpen} />
          </>
        ) : (
          <>
            <h2>Learn quantum computing by building circuits</h2>
            <p>These lessons assume you know linear algebra. They teach the quantum ideas you need to design circuits, with the maths behind each one. Every figure is computed by the same simulator as the editor, so you can step through it, or open it in the editor and change it.</p>
            <p>Start with the first lesson, or watch one of the example circuits work.</p>
            {lessons.length > 0 && <button type="button" className="primary" onClick={() => onSelect(lessons[0].id)}>Start with lesson 1</button>}
          </>
        )}
      </article>
    </div>
  )
}
