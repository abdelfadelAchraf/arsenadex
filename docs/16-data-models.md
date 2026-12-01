# Data models

```ts
type Language = 'en' | 'fr' | 'ary'
type Mode = 'teach' | 'solve'
type Board = { elements: Element[]; revision: number; studentRevision: number }
type Point = { x: number; y: number }
type Lesson = {
  problem: string; topic: string; equation: string | null
  segments: { equation: string; explanation: string }[]
  graph: { a: number; b: number; c: number } | null
}
type Verdict = 'correct' | 'incorrect' | 'unsupported'
```

Element is a tagged union with an ID, owner, and a kind-specific payload. Commands group additions or request erasure/clear. Snapshots contain elements and revision. Viewport zoom and selection are UI state. Lesson attempts track the previous verified equation in memory. A local session snapshot saves the board, lesson, mode, language, and caption. [Board model](../src/domain/board.ts) · [Lesson model](../src/domain/lesson.ts)
