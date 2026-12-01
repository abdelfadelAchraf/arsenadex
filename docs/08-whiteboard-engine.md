# Whiteboard engine

The board uses a fixed 900×620 document coordinate space. SVG and viewport transforms keep pointer locations independent of zoom. Canvas is used for localized observation crops. SVG supports pen strokes, equations, text, shapes, arrows, graphs, highlights, and errors. A lesson uses fixed tutor positions. Student step text appears in its own column.

A transaction increments the board revision. Student actions additionally increment a revision used to reject stale observer results. Undo and redo restore board content under a new revision. Removing a target also removes its annotations. Student actions may remove tutor work, and tutor erasure is restricted to tutor elements. [Drawing protocol](09-drawing-protocol.md)
