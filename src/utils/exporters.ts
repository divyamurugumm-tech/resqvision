/**
 * src/utils/exporters.ts
 * Export utilities for ResQVision /dashboard.
 * Generates and downloads GeoJSON, CSV, annotated PNG image, and annotated WebM video blobs.
 */

export interface GeoreferencedDetectionRecord {
  id: string;
  class: 'person' | 'vehicle' | 'boat' | 'building';
  confidence: number;
  bbox: [number, number, number, number];
  lat: number;
  lon: number;
  timestamp: string;
  status: 'detected' | 'tracked';
  data_source: 'uploaded' | 'sample';
  damage_level?: string;
}

/**
 * Triggers a clean browser file download for a Blob or string payload.
 */
function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports all georeferenced detections as a standard RFC 7946 GeoJSON FeatureCollection.
 */
export function exportDetectionsAsGeoJSON(records: GeoreferencedDetectionRecord[]): void {
  const featureCollection = {
    type: 'FeatureCollection',
    features: records.map((rec) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [Number(rec.lon.toFixed(7)), Number(rec.lat.toFixed(7))],
      },
      properties: {
        id: rec.id,
        class: rec.class,
        confidence: Number(rec.confidence.toFixed(4)),
        bbox: rec.bbox.map((v) => Math.round(v)),
        lat: Number(rec.lat.toFixed(7)),
        lon: Number(rec.lon.toFixed(7)),
        timestamp: rec.timestamp,
        status: rec.status,
        data_source: rec.data_source,
        ...(rec.damage_level ? { damage_level: rec.damage_level } : {}),
      },
    })),
  };

  const blob = new Blob([JSON.stringify(featureCollection, null, 2)], {
    type: 'application/geo+json',
  });
  triggerDownload(blob, `resqvision-detections-${Date.now()}.geojson`);
}

/**
 * Exports all georeferenced detections as a CSV file containing the required fields:
 * id, class, confidence, bbox, lat, lon, timestamp, status, data_source, damage_level.
 */
export function exportDetectionsAsCSV(records: GeoreferencedDetectionRecord[]): void {
  const header = 'id,class,confidence,bbox,lat,lon,timestamp,status,data_source,damage_level';

  const rows = records.map((rec) => {
    const bboxStr = `"[${rec.bbox.map((v) => Math.round(v)).join(';')}]"`;
    return [
      rec.id,
      rec.class,
      rec.confidence.toFixed(4),
      bboxStr,
      rec.lat.toFixed(7),
      rec.lon.toFixed(7),
      `"${rec.timestamp}"`,
      rec.status,
      rec.data_source,
      rec.damage_level ?? '',
    ].join(',');
  });

  const csvContent = [header, ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `resqvision-detections-${Date.now()}.csv`);
}

/**
 * Exports the current annotated HTML5 canvas as a downloadable PNG image.
 */
export function exportCanvasAsPNG(canvas: HTMLCanvasElement): void {
  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `resqvision-annotated-${Date.now()}.png`);
    }
  }, 'image/png');
}

/**
 * Downloads a recorded WebM video Blob produced by MediaRecorder.
 */
export function exportRecordedWebM(videoBlob: Blob): void {
  triggerDownload(videoBlob, `resqvision-annotated-${Date.now()}.webm`);
}

/**
 * Downloads the generated drone waypoint mission plan as a structured JSON file.
 */
export function exportMissionPlanAsJSON(missionData: unknown): void {
  const blob = new Blob([JSON.stringify(missionData, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `resqvision-drone-mission-${Date.now()}.json`);
}

/**
 * Downloads the generated emergency response report as a plain-text briefing file.
 */
export function exportRescueReportAsText(reportText: string): void {
  const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8;' });
  triggerDownload(blob, `resqvision-rescue-report-${Date.now()}.txt`);
}
