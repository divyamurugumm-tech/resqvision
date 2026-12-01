/**
 * src/utils/cocoModelLoader.ts
 * Reliable on-device TensorFlow.js + COCO-SSD loader for ResQVision.
 * - Uses the explicit TensorFlow.js hosted modelUrl (avoiding tfhub.dev redirects):
 *   https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/model.json
 * - Calls await tf.ready() preferring WebGL, falling back cleanly to CPU.
 * - Uses a 90-second timeout and publishes live download progress (shard count + elapsed
 *   seconds) for the UI progress bar.
 * - Logs all errors clearly to console.error and resets cleanly for "Retry Model Load".
 */

import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgl';
import '@tensorflow/tfjs-backend-cpu';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

export type ModelLoadStage =
  | 'initialising_backend'
  | 'downloading_model'
  | 'ready'
  | 'error';

export interface ModelLoadProgress {
  stage: ModelLoadStage;
  elapsedSeconds: number;
  timeoutSeconds: number;
  shardsLoaded: number;
  totalShards: number;
  percent: number;
  backend: string | null;
}

export interface LoadedCocoModel {
  model: cocoSsd.ObjectDetection;
  backend: string;
}

export const EXPLICIT_COCO_SSD_MODEL_URL =
  'https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/model.json';

const MODEL_LOAD_TIMEOUT_MS = 90_000;
const BACKEND_INIT_TIMEOUT_MS = 8_000;
const TOTAL_MODEL_FILES = 6; // model.json + 5 weight shards

let cachedModelPromise: Promise<LoadedCocoModel> | null = null;
let currentProgress: ModelLoadProgress = {
  stage: 'initialising_backend',
  elapsedSeconds: 0,
  timeoutSeconds: 90,
  shardsLoaded: 0,
  totalShards: TOTAL_MODEL_FILES,
  percent: 0,
  backend: null,
};
const progressSubscribers = new Set<(progress: ModelLoadProgress) => void>();

/**
 * Publishes updated loading stage and download progress to all mounted UI listeners.
 */
function publishProgress(patch: Partial<ModelLoadProgress>): void {
  currentProgress = { ...currentProgress, ...patch };
  for (const listener of progressSubscribers) {
    listener(currentProgress);
  }
}

/**
 * Wraps any promise in a hard timeout so stalled requests reject cleanly.
 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timerId = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);

    promise.then(
      (value) => {
        window.clearTimeout(timerId);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timerId);
        reject(err);
      },
    );
  });
}

/**
 * Activates WebGL first and falls back to CPU before calling tf.ready().
 */
async function initialiseTfBackend(): Promise<string> {
  (globalThis as Record<string, unknown>).tf = tf;

  try {
    await withTimeout(
      tf.setBackend('webgl'),
      BACKEND_INIT_TIMEOUT_MS,
      'WebGL backend setup timed out.',
    );
    await withTimeout(
      tf.ready(),
      BACKEND_INIT_TIMEOUT_MS,
      'tf.ready() timed out on WebGL backend.',
    );
    if (tf.getBackend() === 'webgl') {
      return 'webgl';
    }
    throw new Error(`Expected webgl backend, active backend is "${tf.getBackend() ?? 'none'}".`);
  } catch (webglErr) {
    console.warn('[ResQVision] WebGL backend unavailable, falling back to CPU:', webglErr);
    await withTimeout(
      tf.setBackend('cpu'),
      BACKEND_INIT_TIMEOUT_MS,
      'CPU backend setup timed out.',
    );
    await withTimeout(
      tf.ready(),
      BACKEND_INIT_TIMEOUT_MS,
      'tf.ready() timed out on CPU backend.',
    );
    return tf.getBackend() || 'cpu';
  }
}

/**
 * Counts how many ssdlite_mobilenet_v2 files (model.json + 5 shards) have completed
 * downloading using the browser Performance Resource Timing API.
 */
function countLoadedModelFiles(): number {
  if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
    return 0;
  }
  const entries = performance.getEntriesByType('resource');
  const uniqueNames = new Set<string>();
  for (const entry of entries) {
    if (entry.name.includes('ssdlite_mobilenet_v2/')) {
      uniqueNames.add(entry.name);
    }
  }
  return Math.min(TOTAL_MODEL_FILES, uniqueNames.size);
}

/**
 * Loads COCO-SSD (lite_mobilenet_v2) from the explicit storage.googleapis.com URL with
 * a 90-second timeout and live progress updates.
 */
export function loadCocoSsdModel(
  onProgress?: (progress: ModelLoadProgress) => void,
  forceRetry = false,
): Promise<LoadedCocoModel> {
  if (onProgress) {
    progressSubscribers.add(onProgress);
    onProgress(currentProgress);
  }

  if (forceRetry) {
    cachedModelPromise = null;
  }

  if (cachedModelPromise) {
    return cachedModelPromise;
  }

  cachedModelPromise = (async () => {
    const startTime = Date.now();
    let progressTimer: number | null = null;

    try {
      publishProgress({
        stage: 'initialising_backend',
        elapsedSeconds: 0,
        shardsLoaded: 0,
        percent: 5,
        backend: null,
      });

      const backend = await initialiseTfBackend();

      publishProgress({
        stage: 'downloading_model',
        backend,
        percent: 12,
      });

      // Poll elapsed seconds and completed resource shards every 400 ms during download
      progressTimer = window.setInterval(() => {
        const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
        const shardsLoaded = countLoadedModelFiles();
        const shardPct = Math.round((shardsLoaded / TOTAL_MODEL_FILES) * 75);
        const timePct = Math.min(12, Math.floor(elapsedSeconds / 3));
        publishProgress({
          stage: 'downloading_model',
          elapsedSeconds,
          shardsLoaded,
          percent: Math.min(95, 12 + shardPct + timePct),
        });
      }, 400);

      const model = await withTimeout(
        cocoSsd.load({
          base: 'lite_mobilenet_v2',
          modelUrl: EXPLICIT_COCO_SSD_MODEL_URL,
        }),
        MODEL_LOAD_TIMEOUT_MS,
        'COCO-SSD model download timed out after 90 seconds. Automatically falling back to Gemini Vision.',
      );

      publishProgress({
        stage: 'ready',
        elapsedSeconds: Math.floor((Date.now() - startTime) / 1000),
        shardsLoaded: TOTAL_MODEL_FILES,
        percent: 100,
        backend,
      });

      return { model, backend };
    } catch (error) {
      cachedModelPromise = null;
      publishProgress({
        stage: 'error',
        elapsedSeconds: Math.floor((Date.now() - startTime) / 1000),
      });
      console.error('[ResQVision] Failed to initialise or download COCO-SSD model:', error);
      throw error instanceof Error ? error : new Error(String(error));
    } finally {
      if (progressTimer !== null) {
        window.clearInterval(progressTimer);
      }
    }
  })();

  return cachedModelPromise;
}

/**
 * Unsubscribes a progress listener when DashboardPage unmounts.
 */
export function unsubscribeModelProgress(onProgress: (progress: ModelLoadProgress) => void): void {
  progressSubscribers.delete(onProgress);
}
