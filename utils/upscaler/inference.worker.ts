import { loadAndCompile, loadLiteRt, Tensor, supportsFeature } from '@litertjs/core';
import { createOnnxSession, loadOnnxUpscalerRuntime } from './onnxRuntime';

type Engine = 'litert' | 'onnx';
type InitMessage = {
  type: 'init';
  id: number;
  bytes: ArrayBuffer;
  accelerator: 'wasm' | 'webgpu';
  engine?: Engine;
  inputShape?: number[];
  outputShape?: number[];
};
type RunMessage = { type: 'run'; id: number; data: ArrayBuffer; shape: number[]; inputName: string; outputName: string };
type ReleaseMessage = { type: 'release' };
let engine: Engine = 'litert';
let model: any;
let ort: any;
let inputDetails: any[] = [];
let outputDetails: any[] = [];

const SOFTWARE_ADAPTER_RE = /swiftshader|software|llvmpipe|lavapipe/;
const ADAPTER_PROBE_TIMEOUT_MS = 3000;

/** Rejects virtual/software adapters so WebGPU is only picked where real hardware GPUs exist. */
async function ensureHardwareWebGPUAdapter(): Promise<void> {
  const gpu = (navigator as Navigator & { gpu?: any }).gpu;
  const timeout = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ADAPTER_PROBE_TIMEOUT_MS));
  const adapter = await Promise.race([gpu?.requestAdapter?.(), timeout]);
  if (!adapter || adapter.isFallbackAdapter) throw new Error('No hardware WebGPU adapter is reachable inside this worker.');
  const info = adapter.info;
  const description = [info?.vendor, info?.architecture, info?.device, info?.description].join(' ').toLowerCase();
  if (SOFTWARE_ADAPTER_RE.test(description)) throw new Error(`WebGPU resolves to a software adapter (${description || 'unknown'}) inside this worker.`);
}

function disposeTensor(tensor: any): void {
  tensor?.delete?.();
  tensor?.dispose?.();
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = async ({ data }: MessageEvent<InitMessage | RunMessage | ReleaseMessage>) => {
  if (data.type === 'release') {
    if (engine === 'onnx') {
      try { await model?.release?.(); } catch { /* best effort */ }
      model = undefined;
    } else {
      model?.delete?.();
      model = undefined;
    }
    scope.close();
    return;
  }
  if (data.type === 'init') {
    engine = data.engine ?? 'litert';
    try {
      if (engine === 'onnx') {
        if (data.accelerator === 'webgpu') await ensureHardwareWebGPUAdapter();
        ort = await loadOnnxUpscalerRuntime();
        model = await createOnnxSession(ort, new Uint8Array(data.bytes), data.accelerator);
        const inputName = model.inputNames?.[0] || 'input';
        const outputName = model.outputNames?.[0] || 'output';
        inputDetails = [{ name: inputName, shape: data.inputShape, type: 'float32' }];
        outputDetails = [{ name: outputName, shape: data.outputShape, type: 'float32' }];
        scope.postMessage({ type: 'ready', id: data.id, inputDetails, outputDetails });
        return;
      }

      const getLocalWasmUrl = (path: string) => {
        const fileName = path.split('/').pop() || path;
        return fileName.endsWith('.wasm') ? `/litert/wasm/${fileName}` : undefined;
      };

      // Emscripten's worker branch resolves .wasm artifacts against the worker
      // script location (/_next/static/chunks/…), not the base passed to
      // loadLiteRt. Keep runtime files same-origin: they ship with the app and
      // should not incur a hidden remote download during model initialization.
      (self as unknown as { Module?: unknown }).Module = {
        locateFile: (path: string) => {
          return getLocalWasmUrl(path) || ('/litert/wasm/' + path);
        }
      };
      if (data.accelerator === 'webgpu') await ensureHardwareWebGPUAdapter();
      const jspi = await supportsFeature('jspi').catch(() => false);
      await loadLiteRt('/litert/wasm/', { jspi });
      model = await loadAndCompile(new Uint8Array(data.bytes), { accelerator: data.accelerator });
      inputDetails = model.getInputDetails();
      outputDetails = model.getOutputDetails();
      const serializable = (details: any[]) => details.map(({ name, shape, type }: any) => ({ name, shape: Array.from(shape), type }));
      scope.postMessage({ type: 'ready', id: data.id, inputDetails: serializable(inputDetails), outputDetails: serializable(outputDetails) });
    } catch (error) {
      scope.postMessage({ type: 'error', id: data.id, error: error instanceof Error ? error.message : String(error) });
    }
    return;
  }
  if (data.type === 'run') {
    let input: any;
    let outputs: any;
    try {
      if (engine === 'onnx') {
        input = new ort.Tensor('float32', new Float32Array(data.data), data.shape);
        outputs = await model.run({ [data.inputName]: input });
        const output = Array.isArray(outputs) ? outputs[0] : outputs[data.outputName];
        const result = new Float32Array(output.data as Float32Array);
        scope.postMessage({ type: 'result', id: data.id, data: result.buffer }, [result.buffer]);
      } else {
        input = new Tensor(new Float32Array(data.data), data.shape, 'float32');
        outputs = await model.run({ [data.inputName]: input });
        const output = Array.isArray(outputs) ? outputs[0] : outputs[data.outputName];
        const cpu = await output.moveTo('wasm');
        const result = new Float32Array(cpu.toTypedArray() as Float32Array);
        if (cpu !== output) cpu.delete();
        scope.postMessage({ type: 'result', id: data.id, data: result.buffer }, [result.buffer]);
      }
    } catch (error) {
      scope.postMessage({ type: 'error', id: data.id, error: error instanceof Error ? error.message : String(error) });
    } finally {
      disposeTensor(input);
      if (outputs && !Array.isArray(outputs)) Object.values(outputs).forEach(disposeTensor);
      else if (Array.isArray(outputs)) outputs.forEach(disposeTensor);
    }
  }
};
