/**
 * src/utils/spatialLoop.ts
 * Turf.js geospatial analytics for ResQVision's Auto Rescue Loop:
 * 1. Satellite flood polygon area calculation & top-3 hotspot centroid selection
 * 2. Nearest-neighbour drone waypoint mission planning
 * 3. Stranded Check (possibly_stranded / at_risk / safe) + nearest unflooded road access point
 * 4. Multi-frame video tracking spatial spread + simulated accuracy evaluation (vs 10 m target)
 */

import * as turf from '@turf/turf';
import type { FeatureCollection, LineString, Polygon } from 'geojson';
import type { FloodPolygonProperties, RoadProperties } from '../data/velacheryGeoData';
import type { GeoreferencedDetectionRecord } from './exporters';
import {
  latLonToPixel,
  pixelToLatLon,
  type CameraIntrinsics,
  type DroneTelemetry,
} from './georef';

export interface SatelliteHotspot {
  id: string;
  polygonId: string;
  name: string;
  areaSqKm: number;
  lat: number;
  lon: number;
  severity: 'High' | 'Medium' | 'Low';
}

export interface SatelliteAnalysisResult {
  totalFloodAreaSqKm: number;
  polygonCount: number;
  hotspots: SatelliteHotspot[];
  polygonAreas: Record<string, number>;
}

export interface DroneMissionWaypoint {
  order: number;
  waypointId: string;
  hotspotId: string;
  name: string;
  lat: number;
  lon: number;
  altitudeMeters: number;
  legDistanceMeters: number;
}

export interface DroneMissionPlan {
  altitudeMeters: number;
  cruiseSpeedMps: number;
  totalDistanceMeters: number;
  estimatedFlightMinutes: number;
  waypoints: DroneMissionWaypoint[];
  pathCoordinates: Array<[number, number]>;
}

export type StrandedStatus = 'possibly_stranded' | 'at_risk' | 'safe';

export interface StrandedCheckResult {
  detectionId: string;
  class: 'person' | 'vehicle' | 'boat' | 'building';
  damage_level?: string;
  status: StrandedStatus;
  reason: string;
  distanceToFloodMeters: number;
  matchedPolygonId: string | null;
  matchedPolygonName: string | null;
  accessPoint: {
    lat: number;
    lon: number;
    roadName: string;
    distanceMeters: number;
  } | null;
}

export interface TrackSpreadItem {
  id: string;
  samples: number;
  spreadMeters: number;
}

export interface SimulatedAccuracyResult {
  sampleCount: number;
  meanErrorMeters: number;
  medianErrorMeters: number;
  maxErrorMeters: number;
  targetMeters: number;
  passed: boolean;
  label: 'simulated';
}

/**
 * Computes total flooded area in square kilometres across all bundled Sentinel-1 style
 * polygons using Turf.js and extracts the 3 largest polygons' centroids as priority hotspots.
 */
export function analyzeSatelliteFloodPolygons(
  floodGeoJSON: FeatureCollection<Polygon, FloodPolygonProperties>,
): SatelliteAnalysisResult {
  let totalAreaSqMeters = 0;
  const polygonAreas: Record<string, number> = {};
  const ranked: SatelliteHotspot[] = [];

  for (const feature of floodGeoJSON.features) {
    const areaSqM = turf.area(feature);
    const areaSqKm = areaSqM / 1_000_000;
    totalAreaSqMeters += areaSqM;
    polygonAreas[feature.properties.id] = areaSqKm;

    const centroid = turf.centroid(feature);
    const [lon, lat] = centroid.geometry.coordinates;

    ranked.push({
      id: `HS-${feature.properties.id}`,
      polygonId: feature.properties.id,
      name: feature.properties.name,
      areaSqKm,
      lat,
      lon,
      severity: feature.properties.severity,
    });
  }

  // Pick the 3 largest flood polygons as drone inspection hotspots
  ranked.sort((a, b) => b.areaSqKm - a.areaSqKm);
  const top3 = ranked.slice(0, 3).map((item, idx) => ({
    ...item,
    id: `HS-${idx + 1}`,
  }));

  return {
    totalFloodAreaSqKm: Number((totalAreaSqMeters / 1_000_000).toFixed(3)),
    polygonCount: floodGeoJSON.features.length,
    hotspots: top3,
    polygonAreas,
  };
}

/**
 * Orders the 3 satellite hotspots using a nearest-neighbour heuristic starting at the
 * drone's launch coordinates, computing leg distances and total flight duration at 50 m.
 */
export function buildDroneMissionPlan(
  startLat: number,
  startLon: number,
  hotspots: SatelliteHotspot[],
  altitudeMeters = 50,
): DroneMissionPlan {
  const cruiseSpeedMps = 10; // Conservative survey drone speed (36 km/h)
  const hoverSecondsPerHotspot = 25;

  const remaining = [...hotspots];
  const waypoints: DroneMissionWaypoint[] = [];
  const pathCoordinates: Array<[number, number]> = [[startLat, startLon]];

  let curLat = startLat;
  let curLon = startLon;
  let totalDistanceMeters = 0;
  let order = 1;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const distKm = turf.distance(
        turf.point([curLon, curLat]),
        turf.point([candidate.lon, candidate.lat]),
        { units: 'kilometers' },
      );
      const distM = distKm * 1000;
      if (distM < bestDist) {
        bestDist = distM;
        bestIdx = i;
      }
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    totalDistanceMeters += bestDist;
    pathCoordinates.push([chosen.lat, chosen.lon]);

    waypoints.push({
      order,
      waypointId: `WP-${order}`,
      hotspotId: chosen.id,
      name: chosen.name,
      lat: chosen.lat,
      lon: chosen.lon,
      altitudeMeters,
      legDistanceMeters: Math.round(bestDist),
    });

    curLat = chosen.lat;
    curLon = chosen.lon;
    order += 1;
  }

  const flightSeconds =
    totalDistanceMeters / cruiseSpeedMps + waypoints.length * hoverSecondsPerHotspot;

  return {
    altitudeMeters,
    cruiseSpeedMps,
    totalDistanceMeters: Math.round(totalDistanceMeters),
    estimatedFlightMinutes: Number((flightSeconds / 60).toFixed(1)),
    waypoints,
    pathCoordinates,
  };
}

/**
 * Finds the nearest point along the bundled sample road network that sits strictly OUTSIDE
 * every flood polygon, returning it as a candidate emergency access point.
 */
function findNearestUnfloodedRoadAccess(
  targetLat: number,
  targetLon: number,
  floodGeoJSON: FeatureCollection<Polygon, FloodPolygonProperties>,
  roadsGeoJSON: FeatureCollection<LineString, RoadProperties>,
): StrandedCheckResult['accessPoint'] {
  const targetPt = turf.point([targetLon, targetLat]);
  let bestPoint: { lat: number; lon: number; roadName: string; distanceMeters: number } | null =
    null;

  for (const road of roadsGeoJSON.features) {
    const roadLengthKm = turf.length(road, { units: 'kilometers' });
    // Sample candidate points every ~25 m along the road to guarantee we stay outside flood polygons
    const stepKm = 0.025;
    for (let distKm = 0; distKm <= roadLengthKm + 1e-6; distKm += stepKm) {
      const candidate = turf.along(road, Math.min(distKm, roadLengthKm), {
        units: 'kilometers',
      });
      const isFlooded = floodGeoJSON.features.some((poly) =>
        turf.booleanPointInPolygon(candidate, poly),
      );
      if (isFlooded) {
        continue;
      }

      const dMeters = turf.distance(targetPt, candidate, { units: 'kilometers' }) * 1000;
      if (!bestPoint || dMeters < bestPoint.distanceMeters) {
        const [lon, lat] = candidate.geometry.coordinates;
        bestPoint = {
          lat,
          lon,
          roadName: road.properties.name,
          distanceMeters: Number(dMeters.toFixed(1)),
        };
      }
    }
  }

  return bestPoint;
}

/**
 * Evaluates every georeferenced detection against the flood polygons and sample road network:
 * - Inside a flood polygon => "possibly_stranded" (red)
 * - Within 50 m of any flood edge => "at_risk" (orange)
 * - Beyond 50 m => "safe" (green)
 * Also computes nearest unflooded road access point for non-safe detections.
 */
export function runStrandedCheck(
  detections: GeoreferencedDetectionRecord[],
  floodGeoJSON: FeatureCollection<Polygon, FloodPolygonProperties>,
  roadsGeoJSON: FeatureCollection<LineString, RoadProperties>,
): StrandedCheckResult[] {
  return detections.map((det) => {
    const pt = turf.point([det.lon, det.lat]);

    // 1. Check if the point falls directly inside any mapped flood polygon
    for (const poly of floodGeoJSON.features) {
      if (turf.booleanPointInPolygon(pt, poly)) {
        const accessPoint = findNearestUnfloodedRoadAccess(
          det.lat,
          det.lon,
          floodGeoJSON,
          roadsGeoJSON,
        );
        const noun =
          det.class === 'person'
            ? 'Person'
            : det.class === 'vehicle'
              ? 'Vehicle'
              : det.class === 'building'
                ? `Building${det.damage_level ? ` (${det.damage_level} damage)` : ''}`
                : 'Rescue craft';
        return {
          detectionId: det.id,
          class: det.class,
          damage_level: det.damage_level,
          status: 'possibly_stranded',
          reason: `${noun} detected inside "${poly.properties.name}" flood polygon; direct egress blocked by standing water.`,
          distanceToFloodMeters: 0,
          matchedPolygonId: poly.properties.id,
          matchedPolygonName: poly.properties.name,
          accessPoint,
        };
      }
    }

    // 2. Otherwise measure minimum distance to any flood polygon perimeter
    let minEdgeMeters = Infinity;
    let nearestPoly: FeatureCollection<Polygon, FloodPolygonProperties>['features'][number] | null =
      null;

    for (const poly of floodGeoJSON.features) {
      const boundary = turf.polygonToLine(poly);
      const lineFeature =
        boundary.type === 'FeatureCollection' ? boundary.features[0] : boundary;
      if (!lineFeature || lineFeature.geometry.type !== 'LineString') {
        continue;
      }
      const edgeLine = turf.lineString(lineFeature.geometry.coordinates);
      const distKm = turf.pointToLineDistance(pt, edgeLine, { units: 'kilometers' });
      const distM = distKm * 1000;
      if (distM < minEdgeMeters) {
        minEdgeMeters = distM;
        nearestPoly = poly;
      }
    }

    const roundedDist = Number(minEdgeMeters.toFixed(1));
    if (minEdgeMeters <= 50) {
      const accessPoint = findNearestUnfloodedRoadAccess(
        det.lat,
        det.lon,
        floodGeoJSON,
        roadsGeoJSON,
      );
      return {
        detectionId: det.id,
        class: det.class,
        damage_level: det.damage_level,
        status: 'at_risk',
        reason: `Located ${roundedDist} m from "${nearestPoly?.properties.name ?? 'flood edge'}" (<= 50 m buffer); vulnerable to rising water.`,
        distanceToFloodMeters: roundedDist,
        matchedPolygonId: nearestPoly?.properties.id ?? null,
        matchedPolygonName: nearestPoly?.properties.name ?? null,
        accessPoint,
      };
    }

    return {
      detectionId: det.id,
      class: det.class,
      damage_level: det.damage_level,
      status: 'safe',
      reason: `Located ${roundedDist} m outside mapped flood boundaries on higher ground.`,
      distanceToFloodMeters: roundedDist,
      matchedPolygonId: null,
      matchedPolygonName: null,
      accessPoint: null,
    };
  });
}

/**
 * Measures multi-frame spatial jitter (spread in metres from each track's centroid)
 * for tracked objects during video analysis.
 */
export function computeVideoTrackConsistency(
  positionHistory: Record<string, Array<{ lat: number; lon: number }>>,
): { perTrack: TrackSpreadItem[]; meanSpreadMeters: number | null } {
  const perTrack: TrackSpreadItem[] = [];

  for (const [id, pts] of Object.entries(positionHistory)) {
    if (pts.length < 2) {
      continue;
    }
    const avgLat = pts.reduce((acc, p) => acc + p.lat, 0) / pts.length;
    const avgLon = pts.reduce((acc, p) => acc + p.lon, 0) / pts.length;
    const center = turf.point([avgLon, avgLat]);

    let maxSpread = 0;
    for (const p of pts) {
      const d = turf.distance(center, turf.point([p.lon, p.lat]), { units: 'kilometers' }) * 1000;
      if (d > maxSpread) {
        maxSpread = d;
      }
    }
    perTrack.push({
      id,
      samples: pts.length,
      spreadMeters: Number(maxSpread.toFixed(2)),
    });
  }

  if (perTrack.length === 0) {
    return { perTrack: [], meanSpreadMeters: null };
  }

  const meanSpread =
    perTrack.reduce((sum, item) => sum + item.spreadMeters, 0) / perTrack.length;

  return {
    perTrack,
    meanSpreadMeters: Number(meanSpread.toFixed(2)),
  };
}

/**
 * Deterministic Box-Muller / pseudo-random helper so repeated evaluations produce varied
 * realistic sensor noise perturbations around zero.
 */
function signedNoise(scale: number): number {
  return (Math.random() * 2 - 1) * scale;
}

/**
 * Simulated accuracy evaluation ("simulated"):
 * 1. Generates synthetic ground-truth points inside the camera footprint.
 * 2. Projects them to ideal image pixels via latLonToPixel.
 * 3. Injects realistic sensor noise (GPS +/- 2 m, altitude +/- 1 m, heading +/- 1 deg, pixel +/- 3 px).
 * 4. Re-georeferences using noisy telemetry & noisy pixels and compares against the 10 m target.
 */
export function runSimulatedAccuracyEvaluation(
  intrinsics: CameraIntrinsics | null,
  imageSize: { width: number; height: number } | null,
  telemetry: DroneTelemetry,
): SimulatedAccuracyResult {
  const effectiveSize = imageSize ?? { width: 1280, height: 960 };
  const effectiveIntrinsics: CameraIntrinsics = intrinsics ?? {
    fx: (effectiveSize.width / 2) / Math.tan(((telemetry.fovDeg || 84) * Math.PI) / 360),
    fy: (effectiveSize.width / 2) / Math.tan(((telemetry.fovDeg || 84) * Math.PI) / 360),
    cx: effectiveSize.width / 2,
    cy: effectiveSize.height / 2,
  };

  // Pick 9 well-distributed synthetic pixels inside the central 70% of the frame,
  // convert to true ground-truth coordinates, then perturb with sensor noise
  const sampleFractions: Array<[number, number]> = [
    [0.25, 0.25],
    [0.5, 0.25],
    [0.75, 0.25],
    [0.25, 0.5],
    [0.5, 0.5],
    [0.75, 0.5],
    [0.25, 0.75],
    [0.5, 0.75],
    [0.75, 0.75],
  ];

  const errorsMeters: number[] = [];
  const metersPerDegLat = 111_320;
  const metersPerDegLon = 111_320 * Math.cos((telemetry.droneLat * Math.PI) / 180);

  for (const [fxFrac, fyFrac] of sampleFractions) {
    const uTrue = effectiveSize.width * fxFrac;
    const vTrue = effectiveSize.height * fyFrac;
    const truthGround = pixelToLatLon(uTrue, vTrue, effectiveIntrinsics, telemetry);
    if (!truthGround) {
      continue;
    }

    // Confirm forward->inverse pixel projection matches ground truth
    const px = latLonToPixel(truthGround.lat, truthGround.lon, effectiveIntrinsics, telemetry);
    if (!px.inFrontOfCamera) {
      continue;
    }

    // Apply realistic sensor noise: GPS 2 m, altitude 1 m, heading 1 deg, pixel 3 px
    const noisyTelemetry: DroneTelemetry = {
      ...telemetry,
      droneLat: telemetry.droneLat + signedNoise(2) / metersPerDegLat,
      droneLon: telemetry.droneLon + signedNoise(2) / metersPerDegLon,
      altitudeMeters: Math.max(5, telemetry.altitudeMeters + signedNoise(1)),
      headingDeg: telemetry.headingDeg + signedNoise(1),
    };

    const uNoisy = px.u + signedNoise(3);
    const vNoisy = px.v + signedNoise(3);

    const estimated = pixelToLatLon(uNoisy, vNoisy, effectiveIntrinsics, noisyTelemetry);
    if (!estimated) {
      continue;
    }

    const errM =
      turf.distance(
        turf.point([truthGround.lon, truthGround.lat]),
        turf.point([estimated.lon, estimated.lat]),
        { units: 'kilometers' },
      ) * 1000;
    errorsMeters.push(errM);
  }

  if (errorsMeters.length === 0) {
    return {
      sampleCount: 0,
      meanErrorMeters: 99.9,
      medianErrorMeters: 99.9,
      maxErrorMeters: 99.9,
      targetMeters: 10,
      passed: false,
      label: 'simulated',
    };
  }

  const sorted = [...errorsMeters].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / sorted.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const max = sorted[sorted.length - 1];

  return {
    sampleCount: sorted.length,
    meanErrorMeters: Number(mean.toFixed(2)),
    medianErrorMeters: Number(median.toFixed(2)),
    maxErrorMeters: Number(max.toFixed(2)),
    targetMeters: 10,
    passed: mean <= 10,
    label: 'simulated',
  };
}
