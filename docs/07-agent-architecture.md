# Agent architecture

| Component | Responsibilities | Output boundary |
| --- | --- | --- |
| Realtime Tutor | Maintain the spoken teaching identity, use board tools, guide a student correction | Typed tool calls and speech. |
| Reasoning Agent | Develop structured lessons and call the exact linear verifier when applicable | Validated lesson or a clarification request. |
| Observer | Transcribe the latest student ink from a bounded crop | Candidate text and tagged result. The student confirms the transcription. |
| Text Tutor | Explain the current step when connected without WebRTC | Short bounded text with access to the verifier. |

The vision and Observer specialists use structured Responses API calls. Realtime and Reasoning use the Agents SDK. A student’s content is contextual data. Agents receive no arbitrary code or unrestricted tools.
