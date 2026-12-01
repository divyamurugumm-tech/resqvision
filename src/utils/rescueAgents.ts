/**
 * src/utils/rescueAgents.ts
 * Four-agent rescue planning pipeline + Gemini report client (with deterministic template
 * fallback) for ResQVision's Rescue Plan step.
 *
 * Each agent function is isolated and returns the exact structured contract:
 * { agent, input_summary, output, confidence, notes }
 */

import * as turf from '@turf/turf';
import type { FeatureCollection, Polygon } from 'geojson';
import type { FloodPolygonProperties, SampleFacility } from '../data/velacheryGeoData';
import type { GeoreferencedDetectionRecord } from './exporters';
import type { SatelliteAnalysisResult, StrandedCheckResult } from './spatialLoop';

export interface AgentResult<TOutput = unknown> {
  agent: string;
  input_summary: string;
  output: TOutput;
  confidence: number;
  notes: string;
}

export interface DetectionAgentOutput {
  totalDetections: number;
  peopleCount: number;
  vehicleCount: number;
  boatCount: number;
  buildingCount: number;
  damagedBuildingCount: number;
  averageConfidence: number;
  floodWaterHeuristicPercent: number;
  dataSource: 'sample' | 'uploaded';
  detectorLabel: string;
}

export interface ZonePriorityAssessment {
  zoneId: string;
  zoneName: string;
  areaSqKm: number;
  centroidLat: number;
  centroidLon: number;
  priority: 'High' | 'Medium' | 'Low';
  score: number;
  strandedPeople: number;
  atRiskCount: number;
  vehiclesInWater: number;
  damagedBuildings: number;
  reasons: string[];
}

export interface ZoneGeoDistance {
  zoneId: string;
  nearestHospital: { name: string; distanceKm: number; lat: number; lon: number; label: 'sample' };
  nearestShelter: { name: string; distanceKm: number; lat: number; lon: number; label: 'sample' };
  nearestRoadAccess: {
    roadName: string;
    distanceMeters: number;
    lat: number;
    lon: number;
    label: 'sample roads · unverified';
  } | null;
}

export interface RescueResourcesInput {
  boats: number;
  medicalTeams: number;
  ambulances: number;
}

export interface ZoneResourceAssignment {
  zoneId: string;
  zoneName: string;
  priority: 'High' | 'Medium' | 'Low';
  targetLat: number;
  targetLon: number;
  stagingLat: number;
  stagingLon: number;
  stagingLabel: string;
  assignedBoats: number;
  assignedMedicalTeams: number;
  assignedAmbulances: number;
  explanation: string;
}

export interface RescuePlannerOutput {
  requestedResources: RescueResourcesInput;
  assignments: ZoneResourceAssignment[];
  unassignedResources: RescueResourcesInput;
}

export interface FinalReportResult {
  reportText: string;
  source: 'gemini' | 'template';
  fallbackReason?: string;
}

/**
 * Agent 1: DetectionAgent
 * Summarizes COCO-SSD or Gemini Vision object detections and HSV flood coverage heuristic.
 */
export function runDetectionAgent(
  detections: GeoreferencedDetectionRecord[],
  floodWaterPercent: number,
  dataSource: 'sample' | 'uploaded',
  detectorLabel = 'On-device · COCO-SSD',
): AgentResult<DetectionAgentOutput> {
  const peopleCount = detections.filter((d) => d.class === 'person').length;
  const vehicleCount = detections.filter((d) => d.class === 'vehicle').length;
  const boatCount = detections.filter((d) => d.class === 'boat').length;
  const buildingCount = detections.filter((d) => d.class === 'building').length;
  const damagedBuildingCount = detections.filter(
    (d) =>
      d.class === 'building' &&
      d.damage_level &&
      ['minor', 'moderate', 'severe'].includes(d.damage_level.toLowerCase()),
  ).length;
  const avgConf =
    detections.length > 0
      ? Number(
          (detections.reduce((sum, d) => sum + d.confidence, 0) / detections.length).toFixed(2),
        )
      : 0;

  return {
    agent: 'DetectionAgent',
    input_summary: `${detections.length} ${detectorLabel} detections (${dataSource}), ${floodWaterPercent.toFixed(1)}% HSV flood heuristic`,
    output: {
      totalDetections: detections.length,
      peopleCount,
      vehicleCount,
      boatCount,
      buildingCount,
      damagedBuildingCount,
      averageConfidence: avgConf,
      floodWaterHeuristicPercent: floodWaterPercent,
      dataSource,
      detectorLabel,
    },
    confidence: detections.length > 0 ? avgConf : 0.45,
    notes:
      detections.length > 0
        ? `${detectorLabel} identified ${peopleCount} people, ${vehicleCount} vehicles, ${boatCount} boats, and ${buildingCount} buildings (${damagedBuildingCount} damaged).`
        : 'No person/vehicle/boat/building objects exceeded confidence threshold in current frame.',
  };
}

/**
 * Agent 2: DamageAgent
 * Scores each flood polygon as High / Medium / Low priority from flood coverage area,
 * possibly-stranded people inside the zone, at-risk detections near edge, vehicles in water,
 * and damaged buildings detected inside/near flood zones.
 */
export function runDamageAgent(
  floodGeoJSON: FeatureCollection<Polygon, FloodPolygonProperties>,
  satelliteAnalysis: SatelliteAnalysisResult,
  strandedResults: StrandedCheckResult[],
): AgentResult<ZonePriorityAssessment[]> {
  const zones: ZonePriorityAssessment[] = floodGeoJSON.features.map((poly) => {
    const zoneId = poly.properties.id;
    const areaSqKm = Number((satelliteAnalysis.polygonAreas[zoneId] ?? 0).toFixed(3));
    const centroid = turf.centroid(poly);
    const [centroidLon, centroidLat] = centroid.geometry.coordinates;

    const insideZone = strandedResults.filter(
      (r) => r.matchedPolygonId === zoneId && r.status === 'possibly_stranded',
    );
    const nearZone = strandedResults.filter(
      (r) => r.matchedPolygonId === zoneId && r.status === 'at_risk',
    );

    const strandedPeople = insideZone.filter((r) => r.class === 'person').length;
    const vehiclesInWater = insideZone.filter((r) => r.class === 'vehicle').length;
    const damagedBuildings = [...insideZone, ...nearZone].filter(
      (r) =>
        r.class === 'building' &&
        r.damage_level &&
        ['minor', 'moderate', 'severe'].includes(r.damage_level.toLowerCase()),
    ).length;
    const atRiskCount = nearZone.length;

    const reasons: string[] = [];
    let score = 0;

    if (strandedPeople > 0) {
      score += strandedPeople * 40;
      reasons.push(`${strandedPeople} possibly-stranded person(s) inside flood polygon`);
    }
    if (vehiclesInWater > 0) {
      score += vehiclesInWater * 18;
      reasons.push(`${vehiclesInWater} submerged/flooded vehicle(s) detected in zone`);
    }
    if (damagedBuildings > 0) {
      score += damagedBuildings * 22;
      reasons.push(`${damagedBuildings} damaged building(s) flagged inside/near flood boundary`);
    }
    if (atRiskCount > 0) {
      score += atRiskCount * 15;
      reasons.push(`${atRiskCount} detection(s) within 50 m flood edge buffer`);
    }
    if (areaSqKm >= 0.25) {
      score += 20;
      reasons.push(`Large flood footprint (${areaSqKm.toFixed(3)} sq km, sample Sentinel-1 style)`);
    } else {
      score += 8;
      reasons.push(`Flood footprint ${areaSqKm.toFixed(3)} sq km (sample Sentinel-1 style)`);
    }

    let priority: 'High' | 'Medium' | 'Low' = 'Low';
    if (strandedPeople > 0 || score >= 45 || poly.properties.severity === 'High') {
      priority = score >= 38 || strandedPeople > 0 ? 'High' : 'Medium';
    } else if (score >= 22 || atRiskCount > 0) {
      priority = 'Medium';
    }

    return {
      zoneId,
      zoneName: poly.properties.name,
      areaSqKm,
      centroidLat,
      centroidLon,
      priority,
      score,
      strandedPeople,
      atRiskCount,
      vehiclesInWater,
      damagedBuildings,
      reasons,
    };
  });

  // Sort High -> Medium -> Low, breaking ties by score
  const rankOrder = { High: 0, Medium: 1, Low: 2 };
  zones.sort((a, b) => rankOrder[a.priority] - rankOrder[b.priority] || b.score - a.score);

  const highCount = zones.filter((z) => z.priority === 'High').length;
  return {
    agent: 'DamageAgent',
    input_summary: `${zones.length} sample flood polygons + ${strandedResults.length} stranded checks`,
    output: zones,
    confidence: 0.78,
    notes: `Classified ${highCount} High-priority zone(s) using stranded counts, water-trapped vehicles, building damage, and polygon area.`,
  };
}

/**
 * Agent 3: GeoAgent
 * Computes distances from each flood zone centroid to bundled sample hospitals and shelters
 * (explicitly labelled sample) plus nearest unflooded road access point.
 */
export function runGeoAgent(
  zones: ZonePriorityAssessment[],
  facilities: SampleFacility[],
  strandedResults: StrandedCheckResult[],
): AgentResult<ZoneGeoDistance[]> {
  const hospitals = facilities.filter((f) => f.type === 'hospital');
  const shelters = facilities.filter((f) => f.type === 'shelter');

  const distances: ZoneGeoDistance[] = zones.map((zone) => {
    const zPt = turf.point([zone.centroidLon, zone.centroidLat]);

    const nearestHosp = hospitals
      .map((h) => ({
        name: h.name,
        lat: h.lat,
        lon: h.lon,
        distanceKm: Number(
          turf.distance(zPt, turf.point([h.lon, h.lat]), { units: 'kilometers' }).toFixed(2),
        ),
        label: 'sample' as const,
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)[0];

    const nearestShlt = shelters
      .map((s) => ({
        name: s.name,
        lat: s.lat,
        lon: s.lon,
        distanceKm: Number(
          turf.distance(zPt, turf.point([s.lon, s.lat]), { units: 'kilometers' }).toFixed(2),
        ),
        label: 'sample' as const,
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)[0];

    const zoneAccessCandidate = strandedResults.find(
      (r) => r.matchedPolygonId === zone.zoneId && r.accessPoint !== null,
    )?.accessPoint;

    return {
      zoneId: zone.zoneId,
      nearestHospital: nearestHosp,
      nearestShelter: nearestShlt,
      nearestRoadAccess: zoneAccessCandidate
        ? {
            roadName: zoneAccessCandidate.roadName,
            distanceMeters: zoneAccessCandidate.distanceMeters,
            lat: zoneAccessCandidate.lat,
            lon: zoneAccessCandidate.lon,
            label: 'sample roads · unverified',
          }
        : null,
    };
  });

  return {
    agent: 'GeoAgent',
    input_summary: `${zones.length} flood zones checked against ${facilities.length} sample facilities`,
    output: distances,
    confidence: 0.84,
    notes: 'All hospital, shelter, and road access distances are computed from bundled sample layers.',
  };
}

/**
 * Agent 4: RescuePlannerAgent
 * Greedily assigns user-provided boats, medical teams, and ambulances to zones ordered by
 * priority (High -> Medium -> Low), providing an explicit rationale for every allocation.
 */
export function runRescuePlannerAgent(
  zones: ZonePriorityAssessment[],
  geoDistances: ZoneGeoDistance[],
  resources: RescueResourcesInput,
): AgentResult<RescuePlannerOutput> {
  let remBoats = Math.max(0, Math.floor(resources.boats));
  let remMed = Math.max(0, Math.floor(resources.medicalTeams));
  let remAmb = Math.max(0, Math.floor(resources.ambulances));

  const assignments: ZoneResourceAssignment[] = zones.map((zone) => {
    const geo = geoDistances.find((g) => g.zoneId === zone.zoneId);
    let assignedBoats = 0;
    let assignedMedicalTeams = 0;
    let assignedAmbulances = 0;

    if (zone.priority === 'High') {
      if (remBoats > 0) {
        assignedBoats = zone.strandedPeople > 0 && remBoats >= 2 ? 2 : 1;
        remBoats -= assignedBoats;
      }
      if (remMed > 0) {
        assignedMedicalTeams = 1;
        remMed -= 1;
      }
      if (remAmb > 0) {
        assignedAmbulances = 1;
        remAmb -= 1;
      }
    } else if (zone.priority === 'Medium') {
      if (remBoats > 0) {
        assignedBoats = 1;
        remBoats -= 1;
      }
      if (remMed > 0) {
        assignedMedicalTeams = 1;
        remMed -= 1;
      }
      if (remAmb > 0) {
        assignedAmbulances = 1;
        remAmb -= 1;
      }
    } else {
      // Low priority gets remaining unassigned boats/ambulances only if surplus exists
      if (remBoats > 0) {
        assignedBoats = 1;
        remBoats -= 1;
      }
    }

    const stagingLat = geo?.nearestRoadAccess?.lat ?? geo?.nearestShelter.lat ?? zone.centroidLat;
    const stagingLon = geo?.nearestRoadAccess?.lon ?? geo?.nearestShelter.lon ?? zone.centroidLon;
    const stagingLabel = geo?.nearestRoadAccess
      ? `${geo.nearestRoadAccess.roadName} (sample roads · unverified)`
      : `${geo?.nearestShelter.name ?? 'Nearest shelter'} (sample)`;

    const hasUnits = assignedBoats + assignedMedicalTeams + assignedAmbulances > 0;
    const explanation = hasUnits
      ? `Greedy ${zone.priority}-priority dispatch from ${stagingLabel}: ${assignedBoats} boat(s), ${assignedMedicalTeams} medical team(s), ${assignedAmbulances} ambulance(s) based on ${zone.reasons[0] ?? 'zone score'}.`
      : `Queued for monitoring (${zone.priority} priority): all available response units already allocated to higher-priority sectors.`;

    return {
      zoneId: zone.zoneId,
      zoneName: zone.zoneName,
      priority: zone.priority,
      targetLat: zone.centroidLat,
      targetLon: zone.centroidLon,
      stagingLat,
      stagingLon,
      stagingLabel,
      assignedBoats,
      assignedMedicalTeams,
      assignedAmbulances,
      explanation,
    };
  });

  return {
    agent: 'RescuePlannerAgent',
    input_summary: `${resources.boats} boat(s), ${resources.medicalTeams} medical team(s), ${resources.ambulances} ambulance(s) across ${zones.length} zones`,
    output: {
      requestedResources: resources,
      assignments,
      unassignedResources: {
        boats: remBoats,
        medicalTeams: remMed,
        ambulances: remAmb,
      },
    },
    confidence: 0.8,
    notes: 'Greedy priority allocation complete. Human commander approval required — verify before dispatch.',
  };
}

/**
 * Deterministic fallback emergency report built strictly from the 4 agent outputs
 * whenever the server-side Gemini endpoint is unavailable or returns an error.
 */
export function buildTemplateRescueReport(
  detectionAgent: AgentResult<DetectionAgentOutput>,
  damageAgent: AgentResult<ZonePriorityAssessment[]>,
  geoAgent: AgentResult<ZoneGeoDistance[]>,
  plannerAgent: AgentResult<RescuePlannerOutput>,
  safetyWarnings: string[],
): string {
  const det = detectionAgent.output;
  const zones = damageAgent.output;
  const geos = geoAgent.output;
  const plan = plannerAgent.output;

  const lines: string[] = [
    'RESQVISION EMERGENCY ASSESSMENT BRIEF (TEMPLATE FALLBACK)',
    'IMPORTANT: Verify before dispatch — human commander review required.',
    '',
    '1. SITUATION SUMMARY',
    `- Detection Source: ${det.dataSource} imagery (${det.detectorLabel}) | Objects: ${det.totalDetections} (People: ${det.peopleCount}, Vehicles: ${det.vehicleCount}, Boats: ${det.boatCount}${det.buildingCount > 0 ? `, Buildings: ${det.buildingCount} [${det.damagedBuildingCount} damaged]` : ''})`,
    `- Flood Water Estimate (heuristic): ${det.floodWaterHeuristicPercent.toFixed(1)}%`,
    `- Average Detection Confidence: ${(det.averageConfidence * 100).toFixed(0)}%`,
    '',
    '2. PRIORITY ZONES',
    ...zones.map((z) => {
      const g = geos.find((item) => item.zoneId === z.zoneId);
      const hospText = g
        ? `${g.nearestHospital.name} (${g.nearestHospital.distanceKm} km, sample)`
        : 'N/A';
      const shltText = g
        ? `${g.nearestShelter.name} (${g.nearestShelter.distanceKm} km, sample)`
        : 'N/A';
      return `- [${z.priority}] ${z.zoneId} (${z.zoneName}): ${z.reasons.join('; ')}. Nearest hospital: ${hospText}; shelter: ${shltText}.`;
    }),
    '',
    '3. RESOURCE ASSIGNMENTS (VERIFY BEFORE DISPATCH)',
    ...plan.assignments.map(
      (a) =>
        `- ${a.zoneId} (${a.priority}): Boats=${a.assignedBoats}, Medical Teams=${a.assignedMedicalTeams}, Ambulances=${a.assignedAmbulances}. ${a.explanation}`,
    ),
    '',
    '4. SAFETY ADVISORIES',
    ...(safetyWarnings.length > 0
      ? safetyWarnings.map((w) => `- ${w}`)
      : ['- No elevated safety advisories triggered; still verify before dispatch.']),
  ];

  return lines.join('\n');
}

/**
 * Calls the server-side /api/rescue-report Gemini endpoint using only the structured
 * outputs from the 4 agents. Falls back cleanly to buildTemplateRescueReport on failure.
 */
export async function requestGeminiRescueReport(params: {
  detectionAgent: AgentResult<DetectionAgentOutput>;
  damageAgent: AgentResult<ZonePriorityAssessment[]>;
  geoAgent: AgentResult<ZoneGeoDistance[]>;
  plannerAgent: AgentResult<RescuePlannerOutput>;
  safetyWarnings: string[];
}): Promise<FinalReportResult> {
  const { detectionAgent, damageAgent, geoAgent, plannerAgent, safetyWarnings } = params;
  const agents = [detectionAgent, damageAgent, geoAgent, plannerAgent];

  try {
    const response = await fetch('/api/rescue-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agents,
        resources: plannerAgent.output.requestedResources,
        safetyWarnings,
      }),
    });

    const data = (await response.json()) as { report?: string; error?: string };
    if (!response.ok || !data.report) {
      throw new Error(data.error || `Server responded with status ${response.status}`);
    }

    return {
      reportText: data.report,
      source: 'gemini',
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Gemini request failed.';
    console.warn('[ResQVision] Gemini report unavailable, using template fallback:', reason);
    return {
      reportText: buildTemplateRescueReport(
        detectionAgent,
        damageAgent,
        geoAgent,
        plannerAgent,
        safetyWarnings,
      ),
      source: 'template',
      fallbackReason: reason,
    };
  }
}
