# Drawing protocol

Tool definitions use Zod inputs. The wrapper returns a short outcome string and uses the SDK call ID to deduplicate operations within the active response. A board action returns committed/rejected, and a read or verification tool returns a JSON string. The UI exposes sanitized tool names and outcomes.

| Tool | Example input | Result or side effect |
| --- | --- | --- |
| get_board_state | `{}` | Return revision and a recent element summary. |
| write_text | `{"text":"Try this","position":{"x":40,"y":120}}` | Add a tutor label. |
| write_equation | `{"text":"3x=9","position":{"x":50,"y":150}}` | Add a tutor equation. |
| draw_line | `{"start":{"x":40,"y":80},"end":{"x":80,"y":105}}` | Add a line. |
| draw_arrow | Same point schema as draw_line | Add a directed line. |
| draw_shape | Endpoints plus `"shape":"triangle"` | Add an allowed shape. |
| draw_diagram | `{"kind":"flow","title":"Trace a value","labels":["Read input","Update total"]}` | Add a bounded flow, timeline, or contrast. |
| plot_function | `{"a":1,"b":-4,"c":3}` | Add a bounded graph when none exists. |
| highlight_element | `{"id":"lesson-0"}` | Highlight an existing element. |
| annotate_error | `{"id":"step-id"}` | Only mark a previously verified error. |
| erase_element | `{"id":"voice-call-id"}` | Remove tutor-owned content. |
| inspect_student_work | `{}` | Request recognition and show a candidate for learner confirmation. |
| check_solution_step | `{"before":"3x=9","after":"x=3"}` | Return a deterministic verdict and reason. |
| request_student_input | `{"message":"What can we subtract?"}` | Display an invitation. |
| change_teaching_mode | `{"mode":"solve"}` | Ask the learner to confirm using the mode control. |
| present_lesson_segment | `{"index":0}` | Commit a validated segment before discussing it. |

Coordinates must be in document bounds. Text length, shape names, IDs, coefficients, and segment indexes are bounded. The dispatcher rejects ownership violations, missing targets, and capacity overruns. Invalid arguments, stale IDs, and rejected mutations produce visible recovery outcomes.
