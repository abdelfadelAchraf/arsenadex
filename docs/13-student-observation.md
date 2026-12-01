# Student observation

```mermaid
sequenceDiagram
  participant S as Student
  participant W as Workspace
  participant O as Observer
  S->>W: Finish drawing an equation
  W->>W: Debounce 1.8 seconds and crop recent ink
  W->>O: Crop, prior equation, student revision
  O-->>W: Candidate or clarification
  W->>W: Verify revision and generation are current
  W-->>S: Ask for transcription confirmation
  S->>W: Confirm or edit
  W-->>S: Verified verdict and contextual hint
```

Typed steps bypass OCR. New input cancels pending feedback by revision or request generation. A student can request Check ink manually. A confirmed transcription is added as a student equation so the board can highlight the full expression. Support for character-level coordinates is a future enhancement.
