import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const cache = new URL('../.cache/i35/', import.meta.url);
const modelRoot = fileURLToPath(new URL('models/', cache));
const runtimeVersion = '3.8.1';
const models = {
  semantic: {
    id: 'Xenova/all-MiniLM-L6-v2', revision: '751bff37182d3f1213fa05d7196b954e230abad9',
    task: 'feature-extraction', files: [
      ['config.json', 650, '72147e4ff4426ebedbfa2146c4a0999def51a313'],
      ['tokenizer.json', 711661, 'c17ed520ed8438736732a54957a69306b8822215'],
      ['tokenizer_config.json', 366, '37fca74771bc76a8e01178ce3a6055a0995f8093'],
      ['onnx/model_quantized.onnx', 22972370, 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1'],
    ],
  },
  generative: {
    id: 'HuggingFaceTB/SmolLM2-135M-Instruct', revision: '12fd25f77366fa6b3b4b768ec3050bf629380bac',
    task: 'text-generation', files: [
      ['config.json', 861, '36293b6099200eb8aeb55ae2c01bca2ba46d80d0'],
      ['generation_config.json', 132, 'da6c4d71a43aa7e6f785bdbb28ea5025438a73fa'],
      ['tokenizer.json', 2104556, 'f922b1797f0c88e71addc8393787831f2477a4bd'],
      ['tokenizer_config.json', 3764, '8c7b22013909450429303ed10be4398bd63f5457'],
      ['onnx/model_quantized.onnx', 137147981, 'ecc1a19eece6494e2963cf74f78ace35916e8d0b803168ddd41db00979f18e39'],
    ],
  },
};

async function verifiedBytes(path, size, digest) {
  const gitBlob = digest.length === 40;
  const hash = createHash(gitBlob ? 'sha1' : 'sha256');
  if (gitBlob) hash.update(`blob ${size}\0`);
  let bytes = 0;
  try {
    for await (const chunk of createReadStream(path)) {
      bytes += chunk.length;
      if (bytes > size) return 0;
      hash.update(chunk);
    }
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
  return bytes === size && hash.digest('hex') === digest ? bytes : 0;
}

async function modelBytes(model, download) {
  let bytes = 0;
  for (const [name, size, digest] of model.files) {
    const path = join(modelRoot, model.id, name);
    const existing = await verifiedBytes(path, size, digest);
    if (existing) {
      bytes += existing;
      continue;
    }
    if (!download) throw new Error(`Missing or invalid local asset ${model.id}/${name}. Run with --prepare.`);
    const response = await fetch(`https://huggingface.co/${model.id}/resolve/${model.revision}/${name}`,
      { signal: AbortSignal.timeout(180_000) });
    if (!response.ok || !response.body) throw new Error(`Model download returned HTTP ${response.status} for ${model.id}/${name}.`);
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.${randomUUID()}.part`;
    let received = 0;
    try {
      await pipeline(response.body, async function* (source) {
        for await (const chunk of source) {
          received += chunk.byteLength;
          if (received > size) throw new Error(`Model download exceeded the pinned size for ${name}.`);
          yield chunk;
        }
      }, createWriteStream(temporary, { flags: 'wx' }));
      const validated = await verifiedBytes(temporary, size, digest);
      if (!validated) throw new Error(`Model download failed integrity verification for ${name}.`);
      await rename(temporary, path);
      bytes += validated;
    } finally {
      await rm(temporary, { force: true });
    }
  }
  return bytes;
}

export async function prepareModels() {
  const sizes = {};
  for (const [mode, model] of Object.entries(models)) sizes[mode] = await modelBytes(model, true);
  return sizes;
}

export async function verifyModels(modes) {
  const sizes = {};
  for (const mode of modes) sizes[mode] = await modelBytes(models[mode], false);
  return sizes;
}

export async function openModel(mode) {
  const runtime = new URL('runtime/node_modules/@huggingface/transformers/dist/transformers.node.mjs', cache);
  const { env, pipeline: openPipeline } = await import(runtime);
  if (env.version !== runtimeVersion) throw new Error(`Use Transformers.js ${runtimeVersion} for this benchmark.`);
  env.allowRemoteModels = false;
  env.localModelPath = modelRoot;
  env.useFSCache = false;
  const model = models[mode];
  return openPipeline(model.task, model.id, {
    device: 'cpu', dtype: 'q8', local_files_only: true,
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1, logSeverityLevel: 3 },
  });
}
