"""Render the approved public ISHU greeting locally with Kokoro ONNX."""
import argparse
from hashlib import file_digest
from pathlib import Path
from time import perf_counter

import numpy as np
from kokoro_onnx import Kokoro
from onnxruntime import InferenceSession, SessionOptions
import soundfile as sf


ASSETS = {
    "kokoro-v1.0.int8.onnx": "ae315a79b623f244700e4afb9246c46a26066782e049ba174bf3ba433970ee9c",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}
GREETING = "Hi, I’m Eeshoo. Ask me about Satyam Kumar’s projects, or let’s look at the code."


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def render(model_dir, output):
    for name, expected in ASSETS.items():
        if digest(model_dir / name) != expected:
            raise ValueError(f"Studio voice model checksum mismatch: {name}")
    start = perf_counter()
    options = SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    session = InferenceSession(str(model_dir / "kokoro-v1.0.int8.onnx"), options,
                               providers=["CPUExecutionProvider"])
    voice = Kokoro.from_session(session, str(model_dir / "voices-v1.0.bin"))
    try:
        samples, rate = voice.create(GREETING, voice="bf_emma", speed=0.96, lang="en-gb")
    finally:
        voice.voices.close()
    if not 2.5 < len(samples) / rate < 12 or not np.isfinite(samples).all():
        raise ValueError("Unexpected studio recording length or samples.")
    peak = float(np.max(np.abs(samples)))
    if not .05 < peak < 2:
        raise ValueError("The generated studio voice is unexpectedly quiet or clipped.")
    output.parent.mkdir(parents=True, exist_ok=True)
    sf.write(output, samples * (.87 / peak), rate, format="OGG", subtype="OPUS")
    observed = sf.info(output)
    if observed.channels != 1 or observed.subtype != "OPUS" or output.stat().st_size > 65536:
        raise ValueError("The generated voice exceeded the approved mono Opus asset profile.")
    print(f"Studio voice: {observed.duration:.2f}s, {output.stat().st_size} B, "
          f"rendered in {perf_counter() - start:.2f}s using CPU, SHA-256 {digest(output)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model_dir", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    render(args.model_dir, args.output)

