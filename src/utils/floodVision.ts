/**
 * src/utils/floodVision.ts
 * Browser-side vision and cloud-fallback detection helpers for ResQVision:
 * 1. Maps COCO-SSD classes into disaster-response categories (person, vehicle, boat).
 * 2. Calls server-side Gemini Vision (/api/detect-objects) as fallback or manual option,
 *    converting normalized [ymin, xmin, ymax, xmax] (0-1000) boxes (including buildings
 *    with damage_level) into pixel bounding boxes.
 * 3. Computes a fast HSV colour heuristic flood-water percentage and overlay mask.
 * 4. Renders copper bounding boxes + labels + confidence onto an HTML5 canvas.
 * 5. Implements simple IoU tracking for stable video IDs.
 */

export type ResQClass = 'person' | 'vehicle' | 'boat' | 'building';

export interface RawDetection {
  class: ResQClass;
  rawClass: string;
  confidence: number;
  /** [x, y, width, height] in source image/video pixel coordinates */
  bbox: [number, number, number, number];
  /** Optional building damage level returned by Gemini Vision */
  damage_level?: string;
}

export interface TrackedDetection extends RawDetection {
  id: string;
}

export interface FloodEstimateResult {
  floodPercent: number;
  maskCanvas: HTMLCanvasElement;
}

/**
 * Maps raw TensorFlow.js COCO-SSD class names into ResQVision response classes.
 */
export function mapCocoClassToResQ(cocoClass: string): ResQClass | null {
  const normalized = cocoClass.toLowerCase().trim();
  if (normalized === 'person') {
    return 'person';
  }
  if (
    normalized === 'car' ||
    normalized === 'truck' ||
    normalized === 'bus' ||
    normalized === 'motorcycle' ||
    normalized === 'bicycle'
  ) {
    return 'vehicle';
  }
  if (normalized === 'boat') {
    return 'boat';
  }
  return null;
}

/**
 * Encodes an HTMLImageElement or HTMLVideoElement as a compact JPEG base64 payload and
 * requests Gemini Vision object detections from /api/detect-objects, converting
 * normalized [ymin, xmin, ymax, xmax] (0-1000) coordinates into pixel [x, y, w, h] boxes.
 */
export async function detectWithGeminiVision(
  source: HTMLImageElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
): Promise<RawDetection[]> {
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
  const uploadW = Math.max(1, Math.round(sourceWidth * scale));
  const uploadH = Math.max(1, Math.round(sourceHeight * scale));

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = uploadW;
  tempCanvas.height = uploadH;
  const ctx = tempCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create canvas context for Gemini Vision upload.');
  }

  ctx.drawImage(source, 0, 0, uploadW, uploadH);
  const dataUrl = tempCanvas.toDataURL('image/jpeg', 0.84);
  const base64Data = dataUrl.split(',')[1] ?? '';

  const response = await fetch('/api/detect-objects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: base64Data,
      mimeType: 'image/jpeg',
    }),
  });

  const payload = (await response.json()) as {
    detections?: Array<{
      label: ResQClass;
      confidence: number;
      box_2d: [number, number, number, number];
      damage_level?: string;
    }>;
    error?: string;
  };

  if (!response.ok || !Array.isArray(payload.detections)) {
    throw new Error(payload.error || `Gemini Vision failed with status ${response.status}.`);
  }

  return payload.detections.map((det) => {
    const [ymin, xmin, ymax, xmax] = det.box_2d;
    const x = (xmin / 1000) * sourceWidth;
    const y = (ymin / 1000) * sourceHeight;
    const w = Math.max(4, ((xmax - xmin) / 1000) * sourceWidth);
    const h = Math.max(4, ((ymax - ymin) / 1000) * sourceHeight);

    return {
      class: det.label,
      rawClass: det.label,
      confidence: det.confidence,
      bbox: [x, y, w, h],
      damage_level: det.damage_level,
    };
  });
}

/**
 * Converts RGB (0-255) into HSV (hue 0-360, sat 0-1, val 0-1).
 */
function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta > 1e-5) {
    if (max === rn) {
      h = 60 * (((gn - bn) / delta) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / delta + 2);
    } else {
      h = 60 * ((rn - gn) / delta + 4);
    }
  }
  if (h < 0) {
    h += 360;
  }

  const s = max === 0 ? 0 : delta / max;
  const v = max;
  return { h, s, v };
}

/**
 * Heuristic check for muddy/brown or dark murky water pixels.
 */
function isFloodWaterPixel(h: number, s: number, v: number): boolean {
  const isMuddyBrown = h >= 16 && h <= 48 && s >= 0.18 && s <= 0.78 && v >= 0.24 && v <= 0.84;
  const isDarkWater = s <= 0.34 && v >= 0.05 && v <= 0.27;
  const isMurkySlate = h >= 175 && h <= 230 && s >= 0.14 && s <= 0.58 && v >= 0.12 && v <= 0.52;
  return isMuddyBrown || isDarkWater || isMurkySlate;
}

/**
 * Estimates flood-water percentage using an HSV pixel heuristic and produces an overlay mask.
 */
export function estimateFloodWater(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  width: number,
  height: number,
): FloodEstimateResult {
  const scale = Math.min(1, 240 / Math.max(1, width));
  const sampleW = Math.max(1, Math.round(width * scale));
  const sampleH = Math.max(1, Math.round(height * scale));

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleW;
  sampleCanvas.height = sampleH;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = sampleW;
  maskCanvas.height = sampleH;
  const maskCtx = maskCanvas.getContext('2d');

  if (!sampleCtx || !maskCtx) {
    return { floodPercent: 0, maskCanvas };
  }

  sampleCtx.drawImage(source, 0, 0, sampleW, sampleH);
  const imageData = sampleCtx.getImageData(0, 0, sampleW, sampleH);
  const data = imageData.data;

  const maskImageData = maskCtx.createImageData(sampleW, sampleH);
  const maskData = maskImageData.data;

  let floodPixels = 0;
  const totalPixels = sampleW * sampleH;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const { h, s, v } = rgbToHsv(r, g, b);

    if (isFloodWaterPixel(h, s, v)) {
      floodPixels += 1;
      maskData[i] = 242;
      maskData[i + 1] = 138;
      maskData[i + 2] = 75;
      maskData[i + 3] = 110;
    } else {
      maskData[i + 3] = 0;
    }
  }

  maskCtx.putImageData(maskImageData, 0, 0);

  const floodPercent = Number(((floodPixels / totalPixels) * 100).toFixed(1));
  return { floodPercent, maskCanvas };
}

/**
 * Draws the source frame, optional HSV flood overlay, and bounding boxes + labels +
 * confidence (plus building damage_level when available) onto the target canvas.
 */
export function drawAnnotationsOnCanvas(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLVideoElement,
  detections: TrackedDetection[],
  options: {
    showFloodOverlay: boolean;
    floodMaskCanvas: HTMLCanvasElement | null;
    width: number;
    height: number;
  },
): void {
  const { showFloodOverlay, floodMaskCanvas, width, height } = options;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);

  if (showFloodOverlay && floodMaskCanvas) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(floodMaskCanvas, 0, 0, width, height);
    ctx.restore();
  }

  const lineWidth = Math.max(2, Math.round(width / 380));
  const fontSize = Math.max(12, Math.round(width / 58));
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;

  for (const det of detections) {
    const [bx, by, bw, bh] = det.bbox;
    const isBuilding = det.class === 'building';
    const boxColor = isBuilding ? '#D99A54' : '#F28A4B';

    ctx.fillStyle = isBuilding ? 'rgba(217, 154, 84, 0.12)' : 'rgba(242, 138, 75, 0.12)';
    ctx.fillRect(bx, by, bw, bh);

    ctx.strokeStyle = boxColor;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(bx, by, bw, bh);

    const damageSuffix =
      det.damage_level && det.damage_level !== 'n/a' ? ` (${det.damage_level})` : '';
    const labelText = `${det.id} · ${det.class}${damageSuffix} ${Math.round(det.confidence * 100)}%`;
    const textMetrics = ctx.measureText(labelText);
    const padX = 7;
    const padY = 4;
    const tagW = textMetrics.width + padX * 2;
    const tagH = fontSize + padY * 2;
    const tagX = Math.max(0, Math.min(bx, width - tagW));
    const tagY = by - tagH >= 0 ? by - tagH : by + 2;

    ctx.fillStyle = 'rgba(18, 11, 8, 0.9)';
    ctx.fillRect(tagX, tagY, tagW, tagH);

    ctx.strokeStyle = isBuilding ? 'rgba(217, 154, 84, 0.85)' : 'rgba(242, 138, 75, 0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tagX, tagY, tagW, tagH);

    ctx.fillStyle = '#FFF5EB';
    ctx.textBaseline = 'top';
    ctx.fillText(labelText, tagX + padX, tagY + padY);
  }
}

/**
 * Computes Intersection over Union (IoU) between two `[x, y, width, height]` boxes.
 */
function computeIoU(
  boxA: [number, number, number, number],
  boxB: [number, number, number, number],
): number {
  const [ax, ay, aw, ah] = boxA;
  const [bx, by, bw, bh] = boxB;

  const x1 = Math.max(ax, bx);
  const y1 = Math.max(ay, by);
  const x2 = Math.min(ax + aw, bx + bw);
  const y2 = Math.min(ay + ah, by + bh);

  const interW = Math.max(0, x2 - x1);
  const interH = Math.max(0, y2 - y1);
  const interArea = interW * interH;

  if (interArea <= 0) {
    return 0;
  }

  const unionArea = aw * ah + bw * bh - interArea;
  return unionArea > 0 ? interArea / unionArea : 0;
}

interface TrackEntry {
  id: string;
  class: ResQClass;
  bbox: [number, number, number, number];
  missedFrames: number;
}

/**
 * Simple IoU-based multi-frame tracker that preserves stable IDs across sampled video frames.
 */
export class IoUTracker {
  private nextIndex = 1;
  private activeTracks: TrackEntry[] = [];

  /**
   * Resets all active tracks when a new media source starts.
   */
  reset(): void {
    this.nextIndex = 1;
    this.activeTracks = [];
  }

  /**
   * Matches incoming raw detections against previous tracks of the same class using IoU.
   */
  update(detections: RawDetection[]): TrackedDetection[] {
    const matchedTrackIndices = new Set<number>();
    const results: TrackedDetection[] = [];

    for (const det of detections) {
      let bestTrackIdx = -1;
      let bestIoU = 0.22;

      for (let i = 0; i < this.activeTracks.length; i++) {
        if (matchedTrackIndices.has(i)) continue;
        const track = this.activeTracks[i];
        if (track.class !== det.class) continue;
        const iou = computeIoU(track.bbox, det.bbox);
        if (iou >= bestIoU) {
          bestIoU = iou;
          bestTrackIdx = i;
        }
      }

      if (bestTrackIdx !== -1) {
        matchedTrackIndices.add(bestTrackIdx);
        const existing = this.activeTracks[bestTrackIdx];
        existing.bbox = det.bbox;
        existing.missedFrames = 0;
        results.push({ ...det, id: existing.id });
      } else {
        const newId = `DET-${String(this.nextIndex++).padStart(2, '0')}`;
        this.activeTracks.push({
          id: newId,
          class: det.class,
          bbox: det.bbox,
          missedFrames: 0,
        });
        results.push({ ...det, id: newId });
      }
    }

    const keptTracks: TrackEntry[] = [];
    for (let i = 0; i < this.activeTracks.length; i++) {
      const track = this.activeTracks[i];
      if (!matchedTrackIndices.has(i)) {
        track.missedFrames += 1;
      }
      if (track.missedFrames <= 4) {
        keptTracks.push(track);
      }
    }
    this.activeTracks = keptTracks;

    return results;
  }
}
