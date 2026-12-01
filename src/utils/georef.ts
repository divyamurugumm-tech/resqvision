/**
 * src/utils/georef.ts
 * Georeferencing math module for ResQVision.
 * Implements a 3D pinhole camera projection from drone image pixels (u, v) onto a flat
 * ground plane at a given altitude above ground, converting North-East-Down (NED) offsets
 * into WGS84 latitude/longitude coordinates — plus the exact inverse projection and a
 * startup self-test verifying round-trip accuracy (< 0.5 m).
 */

export interface CameraIntrinsics {
  fx: number;
  fy: number;
  cx: number;
  cy: number;
}

export interface DroneTelemetry {
  droneLat: number;
  droneLon: number;
  /** Altitude above ground level in metres (default 50 m) */
  altitudeMeters: number;
  /** Compass heading in degrees clockwise from true North (0 = North, 90 = East) */
  headingDeg: number;
  /** Gimbal pitch in degrees (-90 = straight down nadir, 0 = horizontal forward) */
  pitchDeg: number;
  /** Horizontal field of view in degrees (default 84 deg) */
  fovDeg: number;
  /** Whether to derive fx/fy/cx/cy from fovDeg or use custom intrinsics */
  useCustomIntrinsics: boolean;
  customFx: number;
  customFy: number;
  customCx: number;
  customCy: number;
}

export interface GeoPoint {
  lat: number;
  lon: number;
  northMeters: number;
  eastMeters: number;
}

export interface PixelPoint {
  u: number;
  v: number;
  inFrontOfCamera: boolean;
}

export interface GeorefSelfTestResult {
  passed: boolean;
  maxErrorMeters: number;
  casesTested: number;
}

/** Mean Earth radius in metres used for local tangent-plane degree conversions */
const EARTH_RADIUS_METERS = 6378137;

/**
 * Converts degrees to radians.
 */
function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Converts radians to degrees.
 */
function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Computes pinhole camera intrinsics (fx, fy, cx, cy) from image size and horizontal FOV,
 * or returns the user's custom intrinsics when custom mode is enabled.
 *
 * Math:
 *   For a symmetric pinhole camera with horizontal field of view `fovDeg`:
 *   tan(fov / 2) = (imageWidth / 2) / fx
 *   => fx = (imageWidth / 2) / tan(fov / 2)
 *   Assuming square pixels, fy = fx, and principal point (cx, cy) = (width/2, height/2).
 */
export function resolveIntrinsics(
  imageWidth: number,
  imageHeight: number,
  telemetry: Pick<
    DroneTelemetry,
    'fovDeg' | 'useCustomIntrinsics' | 'customFx' | 'customFy' | 'customCx' | 'customCy'
  >,
): CameraIntrinsics {
  if (telemetry.useCustomIntrinsics) {
    return {
      fx: Math.max(1, telemetry.customFx),
      fy: Math.max(1, telemetry.customFy),
      cx: telemetry.customCx,
      cy: telemetry.customCy,
    };
  }

  const clampedFov = Math.min(165, Math.max(10, telemetry.fovDeg));
  const halfFovRad = degToRad(clampedFov) / 2;
  const fx = imageWidth / 2 / Math.tan(halfFovRad);

  return {
    fx,
    fy: fx,
    cx: imageWidth / 2,
    cy: imageHeight / 2,
  };
}

/**
 * Selects the pixel anchor point inside a detection bounding box `[x, y, width, height]`:
 * - If gimbal pitch < -80 deg (near straight-down nadir), uses the bounding-box center.
 * - Otherwise (oblique view), uses the bottom-center of the bounding box where the object
 *   touches the ground plane.
 */
export function getBboxGroundPixel(
  bbox: [number, number, number, number],
  pitchDeg: number,
): { u: number; v: number } {
  const [x, y, w, h] = bbox;
  const u = x + w / 2;
  const v = pitchDeg < -80 ? y + h / 2 : y + h;
  return { u, v };
}

/**
 * Projects an image pixel `(u, v)` onto the flat ground plane at `altitudeMeters` below the
 * drone and returns `{ lat, lon, northMeters, eastMeters }`, or `null` if the ray points
 * above the horizon.
 *
 * Step-by-step math:
 * 1. Pinhole camera ray in camera frame C (x = right, y = down, z = forward):
 *      r_c = [ (u - cx) / fx, (v - cy) / fy, 1 ]
 * 2. Map to unrotated level NED frame (North, East, Down) at pitch = 0, heading = 0:
 *      N_0 = z_c,  E_0 = x_c,  D_0 = y_c
 * 3. Rotate by gimbal pitch `p` (negative p tilts optical axis downward toward +D):
 *      N' =  N_0 * cos(p) + D_0 * sin(p)
 *      E' =  E_0
 *      D' = -N_0 * sin(p) + D_0 * cos(p)
 * 4. Rotate by compass heading `psi` clockwise from North toward East:
 *      N_ned = N' * cos(psi) - E' * sin(psi)
 *      E_ned = N' * sin(psi) + E' * cos(psi)
 *      D_ned = D'
 * 5. Intersect flat ground plane at Down = altitudeMeters:
 *      scale t = altitudeMeters / D_ned   (valid when D_ned > 0)
 *      northMeters = t * N_ned,  eastMeters = t * E_ned
 * 6. Convert local North/East metres to WGS84 latitude/longitude offsets:
 *      dLat = (northMeters / R_earth) * (180 / pi)
 *      dLon = (eastMeters / (R_earth * cos(droneLatRad))) * (180 / pi)
 */
export function pixelToLatLon(
  u: number,
  v: number,
  intrinsics: CameraIntrinsics,
  telemetry: Pick<DroneTelemetry, 'droneLat' | 'droneLon' | 'altitudeMeters' | 'headingDeg' | 'pitchDeg'>,
): GeoPoint | null {
  const { fx, fy, cx, cy } = intrinsics;
  const { droneLat, droneLon, altitudeMeters, headingDeg, pitchDeg } = telemetry;

  // 1. Camera-frame ray
  const xC = (u - cx) / fx;
  const yC = (v - cy) / fy;
  const zC = 1;

  // 2. Unrotated NED components (pitch = 0, heading = 0)
  const n0 = zC;
  const e0 = xC;
  const d0 = yC;

  // 3. Apply pitch rotation around East axis
  const p = degToRad(pitchDeg);
  const cosP = Math.cos(p);
  const sinP = Math.sin(p);
  const nPrime = n0 * cosP + d0 * sinP;
  const ePrime = e0;
  const dPrime = -n0 * sinP + d0 * cosP;

  // 4. Apply heading rotation clockwise around Down axis
  const psi = degToRad(headingDeg);
  const cosH = Math.cos(psi);
  const sinH = Math.sin(psi);
  const nNed = nPrime * cosH - ePrime * sinH;
  const eNed = nPrime * sinH + ePrime * cosH;
  const dNed = dPrime;

  // Ray must point downward (D_ned > 0) to intersect ground below the drone
  if (dNed <= 1e-6) {
    return null;
  }

  // 5. Intersect flat ground plane at Down = altitudeMeters
  const t = altitudeMeters / dNed;
  const northMeters = t * nNed;
  const eastMeters = t * eNed;

  // 6. Convert North/East metres to latitude and longitude
  const latRad = degToRad(droneLat);
  const dLat = radToDeg(northMeters / EARTH_RADIUS_METERS);
  const dLon = radToDeg(eastMeters / (EARTH_RADIUS_METERS * Math.cos(latRad)));

  return {
    lat: droneLat + dLat,
    lon: droneLon + dLon,
    northMeters,
    eastMeters,
  };
}

/**
 * Inverse projection: maps a ground `(lat, lon)` coordinate back to image pixel `(u, v)`.
 *
 * Math:
 * 1. Convert (lat, lon) difference relative to drone into local (dN, dE, dD = altitudeMeters).
 * 2. Apply inverse heading rotation (-psi) and inverse pitch rotation (-p).
 * 3. Map back to camera frame [x_c, y_c, z_c] = [E_0, D_0, N_0].
 * 4. Divide by z_c and scale by intrinsics: u = cx + fx*(x_c/z_c), v = cy + fy*(y_c/z_c).
 */
export function latLonToPixel(
  lat: number,
  lon: number,
  intrinsics: CameraIntrinsics,
  telemetry: Pick<DroneTelemetry, 'droneLat' | 'droneLon' | 'altitudeMeters' | 'headingDeg' | 'pitchDeg'>,
): PixelPoint {
  const { fx, fy, cx, cy } = intrinsics;
  const { droneLat, droneLon, altitudeMeters, headingDeg, pitchDeg } = telemetry;

  // 1. Convert lat/lon delta to local North/East metres
  const latRad = degToRad(droneLat);
  const northMeters = degToRad(lat - droneLat) * EARTH_RADIUS_METERS;
  const eastMeters = degToRad(lon - droneLon) * EARTH_RADIUS_METERS * Math.cos(latRad);
  const downMeters = altitudeMeters;

  // 2. Inverse heading rotation (-psi)
  const psi = degToRad(headingDeg);
  const cosH = Math.cos(psi);
  const sinH = Math.sin(psi);
  const nPrime = northMeters * cosH + eastMeters * sinH;
  const ePrime = -northMeters * sinH + eastMeters * cosH;
  const dPrime = downMeters;

  // 3. Inverse pitch rotation (-p)
  const p = degToRad(pitchDeg);
  const cosP = Math.cos(p);
  const sinP = Math.sin(p);
  const n0 = nPrime * cosP - dPrime * sinP;
  const d0 = nPrime * sinP + dPrime * cosP;
  const e0 = ePrime;

  // 4. Map back to camera frame [x_c, y_c, z_c]
  const xC = e0;
  const yC = d0;
  const zC = n0;

  if (zC <= 1e-6) {
    return { u: NaN, v: NaN, inFrontOfCamera: false };
  }

  return {
    u: cx + fx * (xC / zC),
    v: cy + fy * (yC / zC),
    inFrontOfCamera: true,
  };
}

/**
 * Computes ground distance in metres between two GeoPoints using local equirectangular
 * approximation (accurate at drone-footprint scales).
 */
function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const dN = a.northMeters - b.northMeters;
  const dE = a.eastMeters - b.eastMeters;
  return Math.hypot(dN, dE);
}

/**
 * Runs an automated round-trip georeferencing self-test on startup:
 * projects test pixels -> (lat, lon) -> back to (u, v) -> back to (lat, lon),
 * verifying that round-trip ground error is strictly under 0.5 metres.
 */
export function runGeorefSelfTest(): GeorefSelfTestResult {
  const testIntrinsics: CameraIntrinsics = {
    fx: 710.5,
    fy: 710.5,
    cx: 640,
    cy: 480,
  };

  const testCases: Array<{
    u: number;
    v: number;
    headingDeg: number;
    pitchDeg: number;
    altitudeMeters: number;
  }> = [
    { u: 640, v: 480, headingDeg: 0, pitchDeg: -90, altitudeMeters: 50 },
    { u: 320, v: 210, headingDeg: 35, pitchDeg: -90, altitudeMeters: 50 },
    { u: 960, v: 720, headingDeg: 142, pitchDeg: -65, altitudeMeters: 75 },
    { u: 180, v: 640, headingDeg: 275, pitchDeg: -52, altitudeMeters: 60 },
  ];

  let maxErrorMeters = 0;

  for (const tc of testCases) {
    const telemetry = {
      droneLat: 12.98,
      droneLon: 80.22,
      altitudeMeters: tc.altitudeMeters,
      headingDeg: tc.headingDeg,
      pitchDeg: tc.pitchDeg,
    };

    const ground1 = pixelToLatLon(tc.u, tc.v, testIntrinsics, telemetry);
    if (!ground1) {
      return { passed: false, maxErrorMeters: Infinity, casesTested: testCases.length };
    }

    const pxBack = latLonToPixel(ground1.lat, ground1.lon, testIntrinsics, telemetry);
    if (!pxBack.inFrontOfCamera) {
      return { passed: false, maxErrorMeters: Infinity, casesTested: testCases.length };
    }

    const ground2 = pixelToLatLon(pxBack.u, pxBack.v, testIntrinsics, telemetry);
    if (!ground2) {
      return { passed: false, maxErrorMeters: Infinity, casesTested: testCases.length };
    }

    const err = distanceMeters(ground1, ground2);
    if (err > maxErrorMeters) {
      maxErrorMeters = err;
    }
  }

  return {
    passed: maxErrorMeters < 0.5,
    maxErrorMeters,
    casesTested: testCases.length,
  };
}
