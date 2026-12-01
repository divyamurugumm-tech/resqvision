/**
 * src/data/velacheryGeoData.ts
 * Bundled sample geospatial layers for Velachery, Chennai (centered around 12.98, 80.22):
 * 1. Sample Sentinel-1 SAR style flood polygons (clearly labelled SAMPLE DATA, not live).
 *    Note: Polygon "Velachery Central Street Basin" is positioned so the default sample
 *    drone telemetry (12.98, 80.22) covers its eastern shoreline, placing submerged street
 *    detections inside the flood polygon while sidewalk detections sit near/outside the edge.
 * 2. Sample road network LineStrings ("sample roads · unverified").
 * 3. Sample nearby hospitals and relief shelters ("sample").
 */

import type { FeatureCollection, LineString, Polygon } from 'geojson';

export interface FloodPolygonProperties {
  id: string;
  name: string;
  severity: 'High' | 'Medium' | 'Low';
  source: string;
  captureDate: string;
}

export interface RoadProperties {
  id: string;
  name: string;
  label: string;
}

export interface SampleFacility {
  id: string;
  name: string;
  type: 'hospital' | 'shelter';
  lat: number;
  lon: number;
  sourceLabel: 'sample';
}

export const SAMPLE_FLOOD_CAPTURE_DATE = '2024-12-04 (Sample Sentinel-1 SAR)';

/**
 * Returns bundled Sentinel-1 SAR style sample flood polygons around Velachery, Chennai.
 */
export function getSampleFloodGeoJSON(): FeatureCollection<Polygon, FloodPolygonProperties> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          id: 'FLZ-01',
          name: 'Velachery Central Street & Lake Overflow',
          severity: 'High',
          source: 'SAMPLE DATA · Sentinel-1 style · not live',
          captureDate: SAMPLE_FLOOD_CAPTURE_DATE,
        },
        geometry: {
          type: 'Polygon',
          // Eastern boundary cuts right through lon 80.22014 at 12.9800 so the sample
          // drone image's flooded road lies inside while the dry sidewalk sits on the edge
          coordinates: [
            [
              [80.2138, 12.9768],
              [80.22014, 12.9776],
              [80.22014, 12.9808],
              [80.2186, 12.9822],
              [80.2145, 12.9818],
              [80.2132, 12.9792],
              [80.2138, 12.9768],
            ],
          ],
        },
      },
      {
        type: 'Feature',
        properties: {
          id: 'FLZ-02',
          name: 'Pallikaranai North Marsh & 100ft Bypass Lowland',
          severity: 'High',
          source: 'SAMPLE DATA · Sentinel-1 style · not live',
          captureDate: SAMPLE_FLOOD_CAPTURE_DATE,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [80.2175, 12.9695],
              [80.2258, 12.9698],
              [80.2266, 12.9752],
              [80.2212, 12.9762],
              [80.2168, 12.9736],
              [80.2175, 12.9695],
            ],
          ],
        },
      },
      {
        type: 'Feature',
        properties: {
          id: 'FLZ-03',
          name: 'Tansi Nagar & Dhandeeswaram East Pocket',
          severity: 'Medium',
          source: 'SAMPLE DATA · Sentinel-1 style · not live',
          captureDate: SAMPLE_FLOOD_CAPTURE_DATE,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [80.2218, 12.9802],
              [80.2274, 12.9806],
              [80.2279, 12.9846],
              [80.2232, 12.9852],
              [80.2214, 12.9824],
              [80.2218, 12.9802],
            ],
          ],
        },
      },
      {
        type: 'Feature',
        properties: {
          id: 'FLZ-04',
          name: 'Vijayanagar Bus Terminus Retention Pocket',
          severity: 'Medium',
          source: 'SAMPLE DATA · Sentinel-1 style · not live',
          captureDate: SAMPLE_FLOOD_CAPTURE_DATE,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [80.2192, 12.9762],
              [80.2228, 12.9764],
              [80.2231, 12.9788],
              [80.2196, 12.9786],
              [80.2192, 12.9762],
            ],
          ],
        },
      },
    ],
  };
}

/**
 * Returns a bundled sample road network around Velachery, Chennai for computing
 * nearest unflooded access points. Always labelled "sample roads · unverified".
 */
export function getSampleRoadsGeoJSON(): FeatureCollection<LineString, RoadProperties> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          id: 'RD-01',
          name: 'Velachery Main Road (Elevated Spine)',
          label: 'sample roads · unverified',
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [80.22035, 12.9752],
            [80.22042, 12.9792],
            [80.22048, 12.9828],
            [80.22055, 12.9862],
          ],
        },
      },
      {
        type: 'Feature',
        properties: {
          id: 'RD-02',
          name: '100 Feet Bypass Corridor',
          label: 'sample roads · unverified',
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [80.2118, 12.9762],
            [80.2122, 12.9801],
            [80.2126, 12.9844],
            [80.2156, 12.9868],
          ],
        },
      },
      {
        type: 'Feature',
        properties: {
          id: 'RD-03',
          name: 'Taramani Link Road',
          label: 'sample roads · unverified',
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [80.22055, 12.9854],
            [80.2252, 12.9864],
            [80.2305, 12.9874],
          ],
        },
      },
      {
        type: 'Feature',
        properties: {
          id: 'RD-04',
          name: 'Vijayanagar East Approach',
          label: 'sample roads · unverified',
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [80.22042, 12.9792],
            [80.2248, 12.9794],
            [80.2292, 12.9798],
          ],
        },
      },
    ],
  };
}

/**
 * Returns bundled sample hospitals and relief shelters near Velachery, Chennai.
 * Always marked as sample data for prototype evaluation.
 */
export function getSampleFacilities(): SampleFacility[] {
  return [
    {
      id: 'HOSP-01',
      name: 'Velachery Medical Centre (Sample)',
      type: 'hospital',
      lat: 12.9848,
      lon: 80.2212,
      sourceLabel: 'sample',
    },
    {
      id: 'HOSP-02',
      name: 'Guindy Trauma & Relief Clinic (Sample)',
      type: 'hospital',
      lat: 12.9942,
      lon: 80.2165,
      sourceLabel: 'sample',
    },
    {
      id: 'SHLT-01',
      name: 'Velachery High-Ground School Shelter (Sample)',
      type: 'shelter',
      lat: 12.9834,
      lon: 80.2178,
      sourceLabel: 'sample',
    },
    {
      id: 'SHLT-02',
      name: 'Taramani Community Relief Hall (Sample)',
      type: 'shelter',
      lat: 12.9872,
      lon: 80.2296,
      sourceLabel: 'sample',
    },
  ];
}
