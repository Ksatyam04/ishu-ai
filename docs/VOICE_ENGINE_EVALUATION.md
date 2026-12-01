# Voice engine evidence

The public site uses the browser speech adapter. Voice output starts after the visitor enables it. The voice selector prefers a matching device locale when one is available and can use another installed voice or the browser default. Recognition is push-to-talk using English (India) or Hindi. Speech is cancelled before capture to prevent self-transcription. The optional microphone meter measures live RMS only during an opted-in capture session. Speaking animation follows utterance start, end and word-boundary events. Procedural cues are separately opt-in.

The automated Edge journey injects recognition and synthesis provider events. It verifies the greeting call, actual UI transitions and interruption before microphone capture. Unit tests cover permission denial and cancellation. Headless provider tests establish control behavior. Device acoustic quality, recognition accuracy and latency need real, consented audio measurements. The browser speech provider can process audio remotely.

The next comparison records actual voice latency and pronunciation with a consented English, Hindi and Hinglish corpus. Any browser neural alternative needs a pinned model, compatible license, measured download and first-audio times, and an opt-in path with the baseline always available.
