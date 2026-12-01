# Voice engine evidence

The English studio greeting is a five-second original Kokoro 82M synthesis of approved portfolio copy. It was generated locally with Kokoro ONNX 0.6.1 and the published English voice preset, using CPU inference and pinned upstream model hashes. The mono Opus file is about 23 kB. No model runs in the public browser to play the greeting. The file is fetched from ISHU after the visitor enables voice. The public build and publication inspector require its exact reviewed digest.

Spoken answers use the visitor’s browser. The recommender prefers matching languages and quality markers reported by the browser, including Natural and Enhanced voice names. Visitors can audition a response voice before choosing it. Settings distinguish device voices from online voices. The adapter matches the written reply’s language, adjusts spoken project names, queues complete phrases and stops promptly when interrupted. It retries a failed voice before playback with a suitable device voice when available. Microphone recognition remains opt-in.

The automated Edge journey verifies the actual recorded greeting decodes, plays and stops. Injected provider events separately test response voice preview, opt-in, cancellation and microphone-state transitions. On the test machine, headless Edge reported eight relevant native voices, none explicitly marked Natural or Neural, and did not play the native greeting. The studio recording therefore provides a verified voice introduction without depending on those native voice paths. Quality and availability of dynamic replies remain browser-dependent.

[Model and license](https://huggingface.co/hexgrad/Kokoro-82M) · [Pinned ONNX model release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1).
