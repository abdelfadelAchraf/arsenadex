# Lesson execution

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Analyzing
  Analyzing --> Drawing: validated lesson
  Analyzing --> Idle: clarify or retry
  Drawing --> Explaining: board applied
  Explaining --> Waiting: segment finished
  Explaining --> Interrupted: stop or student speech
  Interrupted --> Waiting
  Waiting --> Observing: check ink
  Observing --> Waiting: result or stale
  Waiting --> Drawing: next step
  Waiting --> Completed: student ends review
```

The workspace represents this lifecycle through request, segment, observation, and voice states. A segment commit precedes client speech scheduling. A generation guards delayed narrations and invalidates pending observation after interruption. Board commits that already occurred persist. Solve mode prohibits agent tools from revealing later plan segments. [Voice lifecycle](11-realtime-voice.md)
