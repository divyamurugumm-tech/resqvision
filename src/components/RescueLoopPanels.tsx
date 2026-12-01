/**
 * src/components/RescueLoopPanels.tsx
 * Renders the step-specific inspector panels for the 6-step Auto Rescue Loop on /dashboard:
 * Satellite -> Mission -> Drone Analysis -> Stranded Check -> Accuracy -> Rescue Plan.
 */

import { useState } from 'react';
import {
  Satellite,
  Navigation,
  ScanSearch,
  AlertTriangle,
  Target,
  ShieldCheck,
  Download,
  FileJson,
  FileSpreadsheet,
  Film,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { GeoreferencedDetectionRecord } from '../utils/exporters';
import {
  exportCanvasAsPNG,
  exportDetectionsAsCSV,
  exportDetectionsAsGeoJSON,
  exportMissionPlanAsJSON,
  exportRecordedWebM,
  exportRescueReportAsText,
} from '../utils/exporters';
import type {
  DroneMissionPlan,
  SatelliteAnalysisResult,
  SimulatedAccuracyResult,
  StrandedCheckResult,
  TrackSpreadItem,
} from '../utils/spatialLoop';
import type {
  AgentResult,
  DetectionAgentOutput,
  FinalReportResult,
  RescuePlannerOutput,
  RescueResourcesInput,
  ZoneGeoDistance,
  ZonePriorityAssessment,
} from '../utils/rescueAgents';
import { SAMPLE_FLOOD_CAPTURE_DATE } from '../data/velacheryGeoData';

export type LoopStepKey =
  | 'satellite'
  | 'mission'
  | 'drone'
  | 'stranded'
  | 'accuracy'
  | 'rescue';

interface RescueLoopPanelsProps {
  activeStep: LoopStepKey;
  dataSource: 'sample' | 'uploaded';
  // Satellite props
  showLiveGibs: boolean;
  onToggleLiveGibs: (next: boolean) => void;
  gibsDate: string;
  onChangeGibsDate: (next: string) => void;
  gibsError: boolean;
  showFloodPolygons: boolean;
  onToggleFloodPolygons: (next: boolean) => void;
  satelliteAnalysis: SatelliteAnalysisResult;
  onRunSatelliteStep: () => void;
  // Mission props
  missionPlan: DroneMissionPlan | null;
  onBuildMissionPlan: () => void;
  // Drone Analysis & Export props
  detections: GeoreferencedDetectionRecord[];
  activeDetector: 'coco-ssd' | 'gemini' | null;
  floodPercent: number;
  inferenceMs: number | null;
  pitchDeg: number;
  selectedDetectionId: string | null;
  onSelectDetection: (id: string) => void;
  canExportPng: boolean;
  onExportPng: () => void;
  recordedVideoBlob: Blob | null;
  // Stranded Check props
  strandedResults: StrandedCheckResult[];
  showSampleRoads: boolean;
  onToggleSampleRoads: (next: boolean) => void;
  onRunStrandedCheck: () => void;
  // Accuracy props
  trackConsistency: { perTrack: TrackSpreadItem[]; meanSpreadMeters: number | null };
  simulatedAccuracy: SimulatedAccuracyResult | null;
  onRunSimulatedAccuracy: () => void;
  // Rescue Plan props
  resources: RescueResourcesInput;
  onChangeResources: (next: RescueResourcesInput) => void;
  agentTrace: {
    detection: AgentResult<DetectionAgentOutput>;
    damage: AgentResult<ZonePriorityAssessment[]>;
    geo: AgentResult<ZoneGeoDistance[]>;
    planner: AgentResult<RescuePlannerOutput>;
  } | null;
  finalReport: FinalReportResult | null;
  isGeneratingReport: boolean;
  onRunRescuePlan: () => void;
  dispatchApprovedAt: string | null;
  onApproveDispatch: () => void;
}

/**
 * RescueLoopPanels component: renders the active step's controls, outputs, and actions
 * inside the right-hand panel of /dashboard.
 */
export function RescueLoopPanels(props: RescueLoopPanelsProps) {
  const [traceExpanded, setTraceExpanded] = useState(false);

  const peopleCount = props.detections.filter((d) => d.class === 'person').length;
  const vehicleCount = props.detections.filter((d) => d.class === 'vehicle').length;
  const boatCount = props.detections.filter((d) => d.class === 'boat').length;
  const buildingCount = props.detections.filter((d) => d.class === 'building').length;

  // STEP 1: SATELLITE
  if (props.activeStep === 'satellite') {
    return (
      <section className="resq-glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Satellite className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
            <span>1. Satellite Layer &amp; Hotspots</span>
          </h2>
          <button
            type="button"
            onClick={props.onRunSatelliteStep}
            className="rounded-lg border border-[#F28A4B]/40 bg-[#F28A4B]/12 px-2.5 py-1 text-[11px] font-medium text-[#F28A4B] hover:bg-[#F28A4B]/25 transition-colors"
          >
            Recompute
          </button>
        </div>

        {/* (a) LIVE NASA GIBS WMTS */}
        <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md border border-emerald-400/35 bg-emerald-950/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              LIVE · NASA GIBS · {props.gibsDate}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={props.showLiveGibs}
              onClick={() => props.onToggleLiveGibs(!props.showLiveGibs)}
              className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border transition-colors ${
                props.showLiveGibs
                  ? 'border-[#F28A4B] bg-[#F28A4B]/35'
                  : 'border-white/20 bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  props.showLiveGibs ? 'translate-x-5 bg-[#F28A4B]' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <label className="block text-[11px] text-[#BDB5B0]">
            Imagery Date (MODIS Terra True Color)
            <input
              type="date"
              value={props.gibsDate}
              onChange={(e) => props.onChangeGibsDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/50 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
            />
          </label>
          <p className="text-[10px] text-[#BDB5B0]">~250 m resolution, clouds may obscure</p>

          {props.gibsError && (
            <p className="rounded-lg border border-[#F28A4B]/35 bg-[#F28A4B]/10 p-2 text-[11px] text-[#F5E6DA]">
              NASA GIBS tiles could not load for this date or network — showing dark base map.
            </p>
          )}
        </div>

        {/* (b) ANALYSIS SAMPLE FLOOD LAYER */}
        <div className="rounded-xl border border-[#F28A4B]/25 bg-black/35 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md border border-[#D99A54]/40 bg-[#D99A54]/12 px-2 py-0.5 text-[10px] font-semibold text-[#D99A54]">
              SAMPLE DATA · Sentinel-1 style · not live
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={props.showFloodPolygons}
              onClick={() => props.onToggleFloodPolygons(!props.showFloodPolygons)}
              className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border transition-colors ${
                props.showFloodPolygons
                  ? 'border-[#F28A4B] bg-[#F28A4B]/35'
                  : 'border-white/20 bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  props.showFloodPolygons ? 'translate-x-5 bg-[#F28A4B]' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <p className="text-[11px] text-[#BDB5B0]">
            Example capture: <span className="text-white">{SAMPLE_FLOOD_CAPTURE_DATE}</span>
          </p>

          <div className="flex items-baseline justify-between border-t border-white/10 pt-2">
            <span className="text-xs text-[#BDB5B0]">Flooded Area (Turf.js · sample)</span>
            <span className="font-mono text-lg font-bold tabular-nums resq-gradient-text">
              {props.satelliteAnalysis.totalFloodAreaSqKm.toFixed(3)} sq km
            </span>
          </div>

          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-medium text-[#E8DFD9]">
              Top 3 Flood Hotspot Centroids (sample)
            </p>
            {props.satelliteAnalysis.hotspots.map((hs) => (
              <div
                key={hs.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px]"
              >
                <span className="truncate pr-2 text-white">
                  <strong className="font-mono text-[#F28A4B]">{hs.id}</strong> · {hs.name}
                </span>
                <span className="font-mono tabular-nums text-[#D99A54] shrink-0">
                  {hs.areaSqKm.toFixed(3)} km²
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* (c) PRODUCTION INFO PANEL */}
        <div className="rounded-xl border border-white/10 bg-black/25 p-3.5 text-[11px] space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">Production SAR Pipeline</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#D99A54]">
              Future integration
            </span>
          </div>
          <p className="leading-relaxed text-[#BDB5B0]">
            Production path integrates Google Earth Engine Sentinel-1 SAR before/after change
            detection and ISRO EOS-04 SAR flood extent feeds.
          </p>
        </div>
      </section>
    );
  }

  // STEP 2: MISSION
  if (props.activeStep === 'mission') {
    return (
      <section className="resq-glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Navigation className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
            <span>2. Drone Mission Plan</span>
          </h2>
          <button
            type="button"
            onClick={props.onBuildMissionPlan}
            className="rounded-lg border border-[#F28A4B]/40 bg-[#F28A4B]/12 px-2.5 py-1 text-[11px] font-medium text-[#F28A4B] hover:bg-[#F28A4B]/25 transition-colors"
          >
            Rebuild Path
          </button>
        </div>

        {props.missionPlan ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <p className="font-mono text-base font-bold tabular-nums text-[#F28A4B]">
                  {props.missionPlan.altitudeMeters} m
                </p>
                <p className="text-[10px] text-[#BDB5B0]">Altitude AGL</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <p className="font-mono text-base font-bold tabular-nums text-white">
                  {(props.missionPlan.totalDistanceMeters / 1000).toFixed(2)} km
                </p>
                <p className="text-[10px] text-[#BDB5B0]">Total Distance</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-2.5">
                <p className="font-mono text-base font-bold tabular-nums text-[#D99A54]">
                  {props.missionPlan.estimatedFlightMinutes} min
                </p>
                <p className="text-[10px] text-[#BDB5B0]">Est. Flight</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-[#E8DFD9]">
                Nearest-Neighbour Waypoint Order (from sample hotspots)
              </p>
              {props.missionPlan.waypoints.map((wp) => (
                <div
                  key={wp.waypointId}
                  className="rounded-xl border border-white/10 bg-black/30 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#F5BE7A]">
                      {wp.waypointId} → {wp.hotspotId}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#BDB5B0]">
                      +{wp.legDistanceMeters} m
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-white">{wp.name}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#BDB5B0]">
                    {wp.lat.toFixed(5)}, {wp.lon.toFixed(5)} · {wp.altitudeMeters} m
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => exportMissionPlanAsJSON(props.missionPlan)}
              className="resq-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Mission JSON</span>
            </button>
          </>
        ) : (
          <p className="text-xs text-[#BDB5B0]">
            Click Rebuild Path or Run Auto Rescue Loop to generate nearest-neighbour waypoints.
          </p>
        )}
      </section>
    );
  }

  // STEP 3: DRONE ANALYSIS + EXPORTS (Preserves all existing metrics & exports)
  if (props.activeStep === 'drone') {
    return (
      <section className="space-y-4">
        <div className="resq-glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-white">
              <ScanSearch className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
              <span>3. Drone Analysis</span>
            </h2>
            <span className="text-[10px] font-medium uppercase tracking-wide text-[#D99A54]">
              {props.dataSource === 'sample' ? 'Sample data' : 'Uploaded data'}
            </span>
          </div>

          {props.activeDetector && (
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                  props.activeDetector === 'coco-ssd'
                    ? 'border-[#48A999]/40 bg-[#48A999]/12 text-[#48A999]'
                    : 'border-[#F28A4B]/45 bg-[#F28A4B]/15 text-[#F28A4B]'
                }`}
              >
                {props.activeDetector === 'coco-ssd'
                  ? 'On-device · COCO-SSD'
                  : 'Cloud · Gemini Vision (fallback)'}
              </span>
            </div>
          )}

          <div className="mt-3 rounded-xl border border-[#F28A4B]/25 bg-black/35 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#BDB5B0]">Flood-water cover</span>
              <span className="text-[10px] font-medium text-[#D99A54]">heuristic estimate</span>
            </div>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums resq-gradient-text">
              {props.floodPercent.toFixed(1)}%
            </p>
            <p className="mt-0.5 text-[10px] text-[#BDB5B0]">
              Source: {props.dataSource} ·{' '}
              {props.activeDetector === 'gemini' ? 'Cloud inference' : 'On-device inference'}{' '}
              {props.inferenceMs !== null ? `${props.inferenceMs} ms` : 'pending'}
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <p className="font-mono text-lg font-bold tabular-nums text-[#F28A4B]">
                {peopleCount}
              </p>
              <p className="text-[11px] text-[#BDB5B0]">People</p>
              <p className="text-[9px] text-[#BDB5B0]/70">{props.dataSource}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <p className="font-mono text-lg font-bold tabular-nums text-[#D99A54]">
                {vehicleCount}
              </p>
              <p className="text-[11px] text-[#BDB5B0]">Vehicles</p>
              <p className="text-[9px] text-[#BDB5B0]/70">{props.dataSource}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <p className="font-mono text-lg font-bold tabular-nums text-[#48A999]">
                {boatCount}
              </p>
              <p className="text-[11px] text-[#BDB5B0]">Boats</p>
              <p className="text-[9px] text-[#BDB5B0]/70">{props.dataSource}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <p className="font-mono text-lg font-bold tabular-nums text-[#C084FC]">
                {buildingCount}
              </p>
              <p className="text-[11px] text-[#BDB5B0]">Buildings</p>
              <p className="text-[9px] text-[#BDB5B0]/70">{props.dataSource}</p>
            </div>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3.5">
            <p className="mb-2 text-xs font-medium text-[#E8DFD9]">Export Detections &amp; Media</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={props.detections.length === 0}
                onClick={() => exportDetectionsAsGeoJSON(props.detections)}
                className="resq-btn-outline inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <FileJson className="h-3.5 w-3.5 text-[#F28A4B]" aria-hidden="true" />
                <span>GeoJSON</span>
              </button>
              <button
                type="button"
                disabled={props.detections.length === 0}
                onClick={() => exportDetectionsAsCSV(props.detections)}
                className="resq-btn-outline inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#D99A54]" aria-hidden="true" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                disabled={!props.canExportPng}
                onClick={props.onExportPng}
                className="resq-btn-outline inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5 text-[#F28A4B]" aria-hidden="true" />
                <span>PNG Image</span>
              </button>
              <button
                type="button"
                disabled={!props.recordedVideoBlob}
                onClick={() =>
                  props.recordedVideoBlob && exportRecordedWebM(props.recordedVideoBlob)
                }
                className="resq-btn-outline inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-40"
              >
                <Film className="h-3.5 w-3.5 text-[#D99A54]" aria-hidden="true" />
                <span>WebM Video</span>
              </button>
            </div>
          </div>
        </div>

        <div className="resq-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-semibold text-white">
              Pinned Detections ({props.detections.length})
            </h3>
            <span className="text-[10px] text-[#BDB5B0]">
              {props.pitchDeg < -80 ? 'Anchor: center' : 'Anchor: bottom'}
            </span>
          </div>
          <div className="mt-3 max-h-[240px] space-y-2 overflow-y-auto pr-1">
            {props.detections.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => props.onSelectDetection(rec.id)}
                className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors ${
                  rec.id === props.selectedDetectionId
                    ? 'border-[#F28A4B] bg-[#F28A4B]/12'
                    : 'border-white/10 bg-black/30 hover:border-[#F28A4B]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#F28A4B]">
                    {rec.id} · <span className="capitalize text-white">{rec.class}</span>
                    {rec.damage_level && (
                      <span className="ml-1.5 rounded bg-[#D99A54]/20 px-1.5 py-0.5 text-[9px] font-medium capitalize text-[#D99A54]">
                        {rec.damage_level}
                      </span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums text-[#D99A54]">
                    {Math.round(rec.confidence * 100)}%
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-[#BDB5B0]">
                  {rec.lat.toFixed(5)}, {rec.lon.toFixed(5)} · {rec.data_source}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // STEP 4: STRANDED CHECK
  if (props.activeStep === 'stranded') {
    const strandedCount = props.strandedResults.filter(
      (r) => r.status === 'possibly_stranded',
    ).length;
    const atRiskCount = props.strandedResults.filter((r) => r.status === 'at_risk').length;
    const safeCount = props.strandedResults.filter((r) => r.status === 'safe').length;

    return (
      <section className="resq-glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
            <span>4. Stranded Check (Turf.js)</span>
          </h2>
          <button
            type="button"
            onClick={props.onRunStrandedCheck}
            className="rounded-lg border border-[#F28A4B]/40 bg-[#F28A4B]/12 px-2.5 py-1 text-[11px] font-medium text-[#F28A4B] hover:bg-[#F28A4B]/25 transition-colors"
          >
            Re-check
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-2">
            <p className="font-mono text-lg font-bold tabular-nums text-red-400">
              {strandedCount}
            </p>
            <p className="text-[10px] text-red-200">Stranded</p>
          </div>
          <div className="rounded-xl border border-[#F28A4B]/35 bg-[#F28A4B]/10 p-2">
            <p className="font-mono text-lg font-bold tabular-nums text-[#F28A4B]">
              {atRiskCount}
            </p>
            <p className="text-[10px] text-[#F5E6DA]">At Risk (&le;50m)</p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-2">
            <p className="font-mono text-lg font-bold tabular-nums text-emerald-400">
              {safeCount}
            </p>
            <p className="text-[10px] text-emerald-200">Safe</p>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2">
          <div>
            <p className="text-xs font-medium text-white">Show Sample Roads</p>
            <p className="text-[10px] text-[#D99A54]">sample roads · unverified</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={props.showSampleRoads}
            onClick={() => props.onToggleSampleRoads(!props.showSampleRoads)}
            className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border transition-colors ${
              props.showSampleRoads
                ? 'border-[#F28A4B] bg-[#F28A4B]/35'
                : 'border-white/20 bg-white/10'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                props.showSampleRoads ? 'translate-x-5 bg-[#F28A4B]' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
          {props.strandedResults.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-black/25 p-4 text-center text-xs text-[#BDB5B0]">
              Run detection or Auto Rescue Loop to classify detections against flood boundaries.
            </p>
          ) : (
            props.strandedResults.map((res) => (
              <button
                key={res.detectionId}
                type="button"
                onClick={() => props.onSelectDetection(res.detectionId)}
                className="w-full rounded-xl border border-white/10 bg-black/35 p-3 text-left text-xs hover:border-[#F28A4B]/45 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-white">
                    {res.detectionId} · <span className="capitalize">{res.class}</span>
                    {res.damage_level && (
                      <span className="ml-1.5 rounded bg-[#D99A54]/20 px-1.5 py-0.5 text-[9px] font-medium capitalize text-[#D99A54]">
                        {res.damage_level}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      res.status === 'possibly_stranded'
                        ? 'bg-red-500/20 text-red-300'
                        : res.status === 'at_risk'
                          ? 'bg-[#F28A4B]/20 text-[#F28A4B]'
                          : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {res.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#BDB5B0]">{res.reason}</p>
                {res.accessPoint && (
                  <p className="mt-1.5 text-[10px] text-[#D99A54]">
                    Access: {res.accessPoint.roadName} ({res.accessPoint.distanceMeters} m) ·
                    sample roads · unverified
                  </p>
                )}
              </button>
            ))
          )}
        </div>
      </section>
    );
  }

  // STEP 5: ACCURACY
  if (props.activeStep === 'accuracy') {
    return (
      <section className="resq-glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Target className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
            <span>5. Georef Accuracy Panel</span>
          </h2>
          <button
            type="button"
            onClick={props.onRunSimulatedAccuracy}
            className="rounded-lg border border-[#F28A4B]/40 bg-[#F28A4B]/12 px-2.5 py-1 text-[11px] font-medium text-[#F28A4B] hover:bg-[#F28A4B]/25 transition-colors"
          >
            Re-run Sim
          </button>
        </div>

        {/* (a) Multi-frame consistency */}
        <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-2">
          <p className="text-xs font-semibold text-white">
            (a) Multi-Frame Video Track Consistency
          </p>
          {props.trackConsistency.perTrack.length === 0 ? (
            <p className="text-[11px] text-[#BDB5B0]">
              Requires multi-frame video tracking. Upload a drone video to measure georeferenced
              position spread across sampled frames.
            </p>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#D99A54]">
                Mean spatial spread: {props.trackConsistency.meanSpreadMeters} m
              </p>
              {props.trackConsistency.perTrack.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-[11px] text-[#E8DFD9]"
                >
                  <span className="font-mono">
                    {item.id} ({item.samples} frames)
                  </span>
                  <span className="font-mono tabular-nums text-[#F28A4B]">
                    ±{item.spreadMeters} m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* (b) Simulated noise evaluation */}
        <div className="rounded-xl border border-[#F28A4B]/25 bg-black/35 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-white">(b) Sensor Noise Evaluation</p>
              <p className="text-[10px] text-[#D99A54]">
                simulated · GPS 2 m, alt 1 m, heading 1°, pixel 3 px
              </p>
            </div>
            {props.simulatedAccuracy && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                  props.simulatedAccuracy.passed
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-red-500/20 text-red-300'
                }`}
              >
                {props.simulatedAccuracy.passed ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {props.simulatedAccuracy.passed ? 'PASS (<10m)' : 'FAIL (>10m)'}
              </span>
            )}
          </div>

          {props.simulatedAccuracy ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                <p className="font-mono text-sm font-bold tabular-nums text-white">
                  {props.simulatedAccuracy.meanErrorMeters} m
                </p>
                <p className="text-[10px] text-[#BDB5B0]">Mean (sim)</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                <p className="font-mono text-sm font-bold tabular-nums text-[#D99A54]">
                  {props.simulatedAccuracy.medianErrorMeters} m
                </p>
                <p className="text-[10px] text-[#BDB5B0]">Median (sim)</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                <p className="font-mono text-sm font-bold tabular-nums text-[#F28A4B]">
                  {props.simulatedAccuracy.maxErrorMeters} m
                </p>
                <p className="text-[10px] text-[#BDB5B0]">Max (sim)</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#BDB5B0]">Click Re-run Sim to evaluate against 10 m target.</p>
          )}
        </div>
      </section>
    );
  }

  // STEP 6: RESCUE PLAN (4 AGENTS + GEMINI REPORT + HUMAN APPROVAL)
  return (
    <section className="resq-glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
          <span>6. 4-Agent Rescue Plan</span>
        </h2>
        <button
          type="button"
          disabled={props.isGeneratingReport}
          onClick={props.onRunRescuePlan}
          className="rounded-lg border border-[#F28A4B]/40 bg-[#F28A4B]/12 px-2.5 py-1 text-[11px] font-medium text-[#F28A4B] hover:bg-[#F28A4B]/25 disabled:opacity-50 transition-colors"
        >
          {props.isGeneratingReport ? 'Planning...' : 'Regenerate'}
        </button>
      </div>

      {/* Resource Configuration */}
      <div className="grid grid-cols-3 gap-2">
        <label className="block text-[10px] text-[#BDB5B0]">
          Boats
          <input
            type="number"
            min="0"
            max="50"
            value={props.resources.boats}
            onChange={(e) =>
              props.onChangeResources({
                ...props.resources,
                boats: Math.max(0, parseInt(e.target.value, 10) || 0),
              })
            }
            className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
          />
        </label>
        <label className="block text-[10px] text-[#BDB5B0]">
          Med Teams
          <input
            type="number"
            min="0"
            max="50"
            value={props.resources.medicalTeams}
            onChange={(e) =>
              props.onChangeResources({
                ...props.resources,
                medicalTeams: Math.max(0, parseInt(e.target.value, 10) || 0),
              })
            }
            className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
          />
        </label>
        <label className="block text-[10px] text-[#BDB5B0]">
          Ambulances
          <input
            type="number"
            min="0"
            max="50"
            value={props.resources.ambulances}
            onChange={(e) =>
              props.onChangeResources({
                ...props.resources,
                ambulances: Math.max(0, parseInt(e.target.value, 10) || 0),
              })
            }
            className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
          />
        </label>
      </div>

      {props.agentTrace ? (
        <div className="space-y-3">
          {/* Priority Zone Cards & Assignments */}
          <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
            {props.agentTrace.damage.output.map((zone) => {
              const geo = props.agentTrace?.geo.output.find((g) => g.zoneId === zone.zoneId);
              const assign = props.agentTrace?.planner.output.assignments.find(
                (a) => a.zoneId === zone.zoneId,
              );
              return (
                <div
                  key={zone.zoneId}
                  className="rounded-xl border border-white/10 bg-black/35 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-white">
                      {zone.zoneId} · {zone.zoneName}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        zone.priority === 'High'
                          ? 'bg-red-500/20 text-red-300'
                          : zone.priority === 'Medium'
                            ? 'bg-[#F28A4B]/20 text-[#F28A4B]'
                            : 'bg-white/10 text-[#BDB5B0]'
                      }`}
                    >
                      {zone.priority}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#BDB5B0]">{zone.reasons.join(' · ')}</p>
                  {geo && (
                    <p className="text-[10px] text-[#D99A54]">
                      Hospital: {geo.nearestHospital.name} ({geo.nearestHospital.distanceKm} km,
                      sample) · Shelter: {geo.nearestShelter.name} ({geo.nearestShelter.distanceKm}{' '}
                      km, sample)
                    </p>
                  )}
                  {assign && (
                    <p className="text-[11px] text-[#48A999]">{assign.explanation}</p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Expandable Agent Trace Timeline */}
          <div className="rounded-xl border border-white/10 bg-black/30">
            <button
              type="button"
              onClick={() => setTraceExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-white"
            >
              <span>Agent Trace Timeline (4 Agents)</span>
              {traceExpanded ? (
                <ChevronUp className="h-4 w-4 text-[#F28A4B]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#F28A4B]" />
              )}
            </button>
            {traceExpanded && (
              <div className="space-y-2 border-t border-white/10 p-3 text-[11px]">
                {[
                  props.agentTrace.detection,
                  props.agentTrace.damage,
                  props.agentTrace.geo,
                  props.agentTrace.planner,
                ].map((ag) => (
                  <div
                    key={ag.agent}
                    className="rounded-lg border border-white/10 bg-black/40 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-[#F28A4B]">{ag.agent}</span>
                      <span className="font-mono text-[10px] text-[#D99A54]">
                        conf {(ag.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                    <p className="text-[10px] text-[#BDB5B0]">In: {ag.input_summary}</p>
                    <p className="text-[#E8DFD9]">{ag.notes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Gemini / Template Emergency Report */}
          {props.isGeneratingReport ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#F28A4B]/30 bg-black/40 p-3.5 text-xs text-[#E8DFD9]">
              <Loader2 className="h-4 w-4 animate-spin text-[#F28A4B]" />
              <span>Writing grounded emergency briefing...</span>
            </div>
          ) : (
            props.finalReport && (
              <div className="rounded-xl border border-[#F28A4B]/30 bg-black/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Sparkles className="h-3.5 w-3.5 text-[#F28A4B]" aria-hidden="true" />
                    <span>Emergency Report</span>
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-[#D99A54]">
                    {props.finalReport.source === 'gemini'
                      ? 'Gemini (grounded)'
                      : 'Template fallback'}
                  </span>
                </div>
                <pre className="max-h-[180px] overflow-y-auto whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#E8DFD9]">
                  {props.finalReport.reportText}
                </pre>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => exportRescueReportAsText(props.finalReport!.reportText)}
                    className="resq-btn-outline inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5 text-[#F28A4B]" />
                    <span>Download Report</span>
                  </button>

                  <button
                    type="button"
                    onClick={props.onApproveDispatch}
                    disabled={Boolean(props.dispatchApprovedAt)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                      props.dispatchApprovedAt
                        ? 'border border-emerald-400/40 bg-emerald-950/60 text-emerald-300'
                        : 'resq-btn-primary'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>
                      {props.dispatchApprovedAt ? 'Approved' : 'Approve for dispatch'}
                    </span>
                  </button>
                </div>
                {props.dispatchApprovedAt && (
                  <p className="text-[10px] text-emerald-300">
                    Human commander approved for dispatch at {props.dispatchApprovedAt}.
                  </p>
                )}
              </div>
            )
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={props.onRunRescuePlan}
          className="resq-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Generate 4-Agent Rescue Plan</span>
        </button>
      )}
    </section>
  );
}
