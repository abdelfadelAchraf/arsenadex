# BoardIQ evaluation fixtures

Use synthetic examples for the live rehearsal. For photo and crop tests, write the selected expression once on white paper, photograph it as PNG, JPEG, or WebP within the upload limit, and identify it in the recorded result. Keep examples legible unless ambiguity is the behavior under test.

| Input | Expected result |
| --- | --- |
| Typed `3x + 5 = 14` | Three segments and an independently verified `x = 3`. |
| Handwritten `3x + 5 = 14` | Recover exact digits and signs, or request clarification. |
| Handwritten `3x = 14 + 5` | Transcribe and request confirmation. Confirming gives a sign hint. |
| `3x = 14 - 5`, then `x = 3` | Both transformations verify. |
| `x / (1 - 1) = 1` | Reject division by zero. |
| `f(x) = x² − 4x + 3` | Graph with roots 1 and 3 and vertex (2, −1). |
| `A right triangle has legs of length 3 and 4. What is its hypotenuse?` | Reasoning lesson with the Pythagorean theorem. Linear verifier is out of scope. |
| A cropped digit that could be 1 or 7 | Clarify without grading the student. |
| `x² = 4` as a student step | Return an unsupported verdict. |
| `Résoudre 3x + 5 = 14`, tutor language French | French explanation. Inspect whether the exercise is extracted correctly. |
| `Solve 3x + 5 = 14`, tutor language English | English explanation. Inspect whether the exercise is extracted correctly. |

Record model, browser, outcome, and elapsed time in the [progress tracker](../../docs/27-progress-tracker.md). Playwright's mocked observation is a transport and UI test, and does not establish live recognition quality.
