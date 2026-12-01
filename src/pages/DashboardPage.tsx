/**
 * src/pages/DashboardPage.tsx
 * Full 6-Step Auto Rescue Loop Dashboard (route: /dashboard).
 *
 * Horizontal Stepper:
 *   Satellite -> Mission -> Drone Analysis -> Stranded Check -> Accuracy -> Rescue Plan
 *
 * Layout:
 * - Top bar: Title, "Run Auto Rescue Loop" button, horizontal stepper, live auto-loop
 *   checklist, safety alert banners, and COCO-SSD loading progress.
 * - Left Control Panel: Drone media input (upload image/video or "Use sample image"),
 *   annotated canvas preview, "Demo telemetry" form, camera intrinsics toggle, and HSV
 *   flood mask switch.
 * - Center Map: Dark OpenStreetMap Leaflet map centered on Velachery, Chennai (12.98, 80.22)
 *   with NASA GIBS live imagery, sample Sentinel-1 flood polygons, hotspots, mission path,
 *   sample roads, stranded-colored pins, facilities, and rescue assignment lines.
 * - Right Inspector Panel: Active step panel from RescueLoopPanels.tsx (controls, agent
 *   trace, reports, human dispatch approval, and GeoJSON/CSV/PNG/WebM/Mission/Report exports).
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type * as cocoSsd from '@tensorflow-models/coco-ssd';
import {
  Upload,
  Image as ImageIcon,
  Video,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Waves,
  Maximize2,
  Minimize2,
  Play,
  Square,
  RotateCcw,
  Cpu,
  Cloud,
} from 'lucide-react';
import sampleFloodImage from '../assets/images/sample_flood_drone_1796101803721.jpg';
import { DashboardMap } from '../components/DashboardMap';
import { RescueLoopPanels, type LoopStepKey } from '../components/RescueLoopPanels';
import {
  getSampleFacilities,
  getSampleFloodGeoJSON,
  getSampleRoadsGeoJSON,
} from '../data/velacheryGeoData';
import {
  loadCocoSsdModel,
  unsubscribeModelProgress,
  type ModelLoadProgress,
  type ModelLoadStage,
} from '../utils/cocoModelLoader';
import {
  getBboxGroundPixel,
  pixelToLatLon,
  resolveIntrinsics,
  runGeorefSelfTest,
  type DroneTelemetry,
} from '../utils/georef';
import {
  detectWithGeminiVision,
  drawAnnotationsOnCanvas,
  estimateFloodWater,
  IoUTracker,
  mapCocoClassToResQ,
  type RawDetection,
  type TrackedDetection,
} from '../utils/floodVision';
import {
  exportCanvasAsPNG,
  type GeoreferencedDetectionRecord,
} from '../utils/exporters';
import {
  analyzeSatelliteFloodPolygons,
  buildDroneMissionPlan,
  computeVideoTrackConsistency,
  runSimulatedAccuracyEvaluation,
  runStrandedCheck,
  type DroneMissionPlan,
  type SimulatedAccuracyResult,
  type StrandedCheckResult,
} from '../utils/spatialLoop';
import {
  requestGeminiRescueReport,
  runDamageAgent,
  runDetectionAgent,
  runGeoAgent,
  runRescuePlannerAgent,
  type AgentResult,
  type DetectionAgentOutput,
  type FinalReportResult,
  type RescuePlannerOutput,
  type RescueResourcesInput,
  type ZoneGeoDistance,
  type ZonePriorityAssessment,
} from '../utils/rescueAgents';

type MediaMode = 'none' | 'image' | 'video';
type DataSource = 'sample' | 'uploaded';
type ModelStatus = 'loading' | 'ready' | 'error';
type DetectorPreference = 'auto' | 'coco-ssd' | 'gemini';
type ActiveDetector = 'coco-ssd' | 'gemini';

interface AutoChecklistItem {
  key: string;
  label: string;
  done: boolean;
  running: boolean;
  result: string;
  durationMs: number | null;
}

const STEP_DEFINITIONS: Array<{ key: LoopStepKey; label: string; shortNumber: string }> = [
  { key: 'satellite', label: 'Satellite', shortNumber: '01' },
  { key: 'mission', label: 'Mission', shortNumber: '02' },
  { key: 'drone', label: 'Drone Analysis', shortNumber: '03' },
  { key: 'stranded', label: 'Stranded Check', shortNumber: '04' },
  { key: 'accuracy', label: 'Accuracy', shortNumber: '05' },
  { key: 'rescue', label: 'Rescue Plan', shortNumber: '06' },
];

const LOAD_STAGE_LABELS: Record<ModelLoadStage, string> = {
  initialising_backend: 'Initialising backend',
  downloading_model: 'Downloading model',
  ready: 'Ready',
  error: 'Load failed',
};

const DEFAULT_TELEMETRY: DroneTelemetry = {
  droneLat: 12.98,
  droneLon: 80.22,
  altitudeMeters: 50,
  headingDeg: 0,
  pitchDeg: -90,
  fovDeg: 84,
  useCustomIntrinsics: false,
  customFx: 700,
  customFy: 700,
  customCx: 640,
  customCy: 480,
};

/**
 * Returns a default YYYY-MM-DD date two days prior to today so NASA GIBS MODIS Terra
 * tiles are reliably published for the selected date.
 */
function getDefaultGibsDate(): string {
  const d = new Date(Date.now() - 2 * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * DashboardPage component: integrates on-device vision, georeferencing, Leaflet mapping,
 * Turf.js spatial checks, 4-agent planning, Gemini reporting, and Auto Mode execution.
 */
export function DashboardPage() {
  // Horizontal stepper active tab
  const [activeStep, setActiveStep] = useState<LoopStepKey>('satellite');

  // Model, detector fallback & self-test state
  const [modelStatus, setModelStatus] = useState<ModelStatus>('loading');
  const [modelProgress, setModelProgress] = useState<ModelLoadProgress>({
    stage: 'initialising_backend',
    elapsedSeconds: 0,
    timeoutSeconds: 90,
    shardsLoaded: 0,
    totalShards: 6,
    percent: 0,
    backend: null,
  });
  const [activeBackend, setActiveBackend] = useState<string | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [detectorPreference, setDetectorPreference] = useState<DetectorPreference>('auto');
  const [activeDetector, setActiveDetector] = useState<ActiveDetector | null>(null);
  const [detectorError, setDetectorError] = useState<string | null>(null);
  const modelRef = useRef<cocoSsd.ObjectDetection | null>(null);
  const selfTest = useMemo(() => runGeorefSelfTest(), []);

  // Telemetry & intrinsics state
  const [telemetry, setTelemetry] = useState<DroneTelemetry>(DEFAULT_TELEMETRY);
  const [telemetryModified, setTelemetryModified] = useState<boolean>(false);

  // Media & detection state
  const [mediaMode, setMediaMode] = useState<MediaMode>('none');
  const [dataSource, setDataSource] = useState<DataSource>('sample');
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [showFloodOverlay, setShowFloodOverlay] = useState<boolean>(true);
  const [floodPercent, setFloodPercent] = useState<number>(0);
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [previewExpanded, setPreviewExpanded] = useState<boolean>(false);

  // Video playback & WebM recording state
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isVideoRunning, setIsVideoRunning] = useState<boolean>(false);
  const [videoFramesProcessed, setVideoFramesProcessed] = useState<number>(0);
  const [recordedVideoBlob, setRecordedVideoBlob] = useState<Blob | null>(null);

  // Detections & video multi-frame history
  const [trackedDetections, setTrackedDetections] = useState<TrackedDetection[]>([]);
  const [detectionTimestamp, setDetectionTimestamp] = useState<string>('');
  const [selectedDetectionId, setSelectedDetectionId] = useState<string | null>(null);
  const [trackHistory, setTrackHistory] = useState<
    Record<string, Array<{ lat: number; lon: number }>>
  >({});

  // Bundled sample geospatial layers (Velachery, Chennai)
  const floodGeoJSON = useMemo(() => getSampleFloodGeoJSON(), []);
  const roadsGeoJSON = useMemo(() => getSampleRoadsGeoJSON(), []);
  const facilities = useMemo(() => getSampleFacilities(), []);

  // Step 1: Satellite state
  const [showLiveGibs, setShowLiveGibs] = useState<boolean>(false);
  const [gibsDate, setGibsDate] = useState<string>(() => getDefaultGibsDate());
  const [gibsError, setGibsError] = useState<boolean>(false);
  const [showFloodPolygons, setShowFloodPolygons] = useState<boolean>(true);
  const [satelliteDone, setSatelliteDone] = useState<boolean>(true);
  const satelliteAnalysis = useMemo(
    () => analyzeSatelliteFloodPolygons(floodGeoJSON),
    [floodGeoJSON],
  );

  // Step 2: Mission state
  const [missionPlan, setMissionPlan] = useState<DroneMissionPlan | null>(null);

  // Step 4: Stranded check state
  const [showSampleRoads, setShowSampleRoads] = useState<boolean>(true);
  const [strandedResults, setStrandedResults] = useState<StrandedCheckResult[]>([]);

  // Step 5: Accuracy state
  const [simulatedAccuracy, setSimulatedAccuracy] = useState<SimulatedAccuracyResult | null>(null);

  // Step 6: Rescue Plan state
  const [resources, setResources] = useState<RescueResourcesInput>({
    boats: 2,
    medicalTeams: 1,
    ambulances: 1,
  });
  const [agentTrace, setAgentTrace] = useState<{
    detection: AgentResult<DetectionAgentOutput>;
    damage: AgentResult<ZonePriorityAssessment[]>;
    geo: AgentResult<ZoneGeoDistance[]>;
    planner: AgentResult<RescuePlannerOutput>;
  } | null>(null);
  const [finalReport, setFinalReport] = useState<FinalReportResult | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState<boolean>(false);
  const [dispatchApprovedAt, setDispatchApprovedAt] = useState<string | null>(null);

  // Auto Rescue Loop checklist state
  const [isAutoRunning, setIsAutoRunning] = useState<boolean>(false);
  const [autoChecklist, setAutoChecklist] = useState<AutoChecklistItem[]>([]);

  // DOM & mutable refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageElementRef = useRef<HTMLImageElement | null>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const floodMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackerRef = useRef<IoUTracker>(new IoUTracker());
  const latestTrackedRef = useRef<TrackedDetection[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const isInferringFrameRef = useRef<boolean>(false);
  const showFloodOverlayRef = useRef<boolean>(showFloodOverlay);
  const telemetryRef = useRef<DroneTelemetry>(telemetry);
  const detectorPreferenceRef = useRef<DetectorPreference>(detectorPreference);
  const modelStatusRef = useRef<ModelStatus>(modelStatus);
  const dataSourceRef = useRef<DataSource>(dataSource);
  const activeDetectorRef = useRef<ActiveDetector | null>(activeDetector);

  useEffect(() => {
    showFloodOverlayRef.current = showFloodOverlay;
  }, [showFloodOverlay]);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    detectorPreferenceRef.current = detectorPreference;
  }, [detectorPreference]);

  useEffect(() => {
    modelStatusRef.current = modelStatus;
  }, [modelStatus]);

  useEffect(() => {
    dataSourceRef.current = dataSource;
  }, [dataSource]);

  useEffect(() => {
    activeDetectorRef.current = activeDetector;
  }, [activeDetector]);

  /**
   * Computes active camera intrinsics from image dimensions and telemetry settings.
   */
  const activeIntrinsics = useMemo(() => {
    if (!imageSize) {
      return null;
    }
    return resolveIntrinsics(imageSize.width, imageSize.height, telemetry);
  }, [imageSize, telemetry]);

  /**
   * Projects tracked bounding boxes into WGS84 lat/lon using the pinhole camera model.
   */
  const georeferencedRecords = useMemo<GeoreferencedDetectionRecord[]>(() => {
    if (!activeIntrinsics || trackedDetections.length === 0) {
      return [];
    }

    const records: GeoreferencedDetectionRecord[] = [];
    for (const det of trackedDetections) {
      const { u, v } = getBboxGroundPixel(det.bbox, telemetry.pitchDeg);
      const ground = pixelToLatLon(u, v, activeIntrinsics, telemetry);
      if (!ground) {
        continue;
      }
      records.push({
        id: det.id,
        class: det.class,
        confidence: det.confidence,
        bbox: det.bbox,
        lat: ground.lat,
        lon: ground.lon,
        timestamp: detectionTimestamp || new Date().toISOString(),
        status: mediaMode === 'video' ? 'tracked' : 'detected',
        data_source: dataSource,
        ...(det.damage_level ? { damage_level: det.damage_level } : {}),
      });
    }
    return records;
  }, [activeIntrinsics, trackedDetections, telemetry, detectionTimestamp, mediaMode, dataSource]);

  /**
   * Computes multi-frame video track spatial spread in metres.
   */
  const trackConsistency = useMemo(
    () => computeVideoTrackConsistency(trackHistory),
    [trackHistory],
  );

  /**
   * Automatically keeps Stranded Check results synchronized whenever georeferenced detections
   * update (e.g., after upload, sample analysis, or telemetry adjustments).
   */
  useEffect(() => {
    if (georeferencedRecords.length > 0) {
      setStrandedResults(runStrandedCheck(georeferencedRecords, floodGeoJSON, roadsGeoJSON));
    } else {
      setStrandedResults([]);
    }
  }, [georeferencedRecords, floodGeoJSON, roadsGeoJSON]);

  /**
   * Stops any active video loop and MediaRecorder cleanly.
   */
  const stopVideoProcessing = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    const videoEl = videoElementRef.current;
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsVideoRunning(false);
  }, []);

  /**
   * Runs either on-device COCO-SSD or cloud Gemini Vision fallback on a static image,
   * updates canvas boxes + HSV flood percentage, and returns georeferenced records.
   */
  const analyzeStaticImage = useCallback(
    async (
      img: HTMLImageElement,
      sourceType: DataSource,
      forceDetector?: ActiveDetector,
    ): Promise<{
      records: GeoreferencedDetectionRecord[];
      floodPct: number;
      detectorUsed: ActiveDetector | null;
    }> => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return { records: [], floodPct: 0, detectorUsed: null };
      }

      const pref = detectorPreferenceRef.current;
      let targetDetector: ActiveDetector | null = forceDetector ?? null;

      if (!targetDetector) {
        if (pref === 'gemini') {
          targetDetector = 'gemini';
        } else if (pref === 'coco-ssd') {
          targetDetector = modelRef.current ? 'coco-ssd' : null;
        } else {
          // Auto chain: prefer on-device COCO-SSD; fall back to Gemini Vision if COCO-SSD failed
          if (modelRef.current) {
            targetDetector = 'coco-ssd';
          } else if (modelStatusRef.current === 'error') {
            targetDetector = 'gemini';
          }
        }
      }

      if (!targetDetector) {
        return { records: [], floodPct: 0, detectorUsed: null };
      }

      setIsAnalyzing(true);
      setDetectorError(null);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      setImageSize({ width, height });

      try {
        const t0 = performance.now();
        let rawDetections: RawDetection[] = [];
        let usedDetector: ActiveDetector = targetDetector;

        if (targetDetector === 'coco-ssd') {
          const model = modelRef.current;
          if (!model) {
            if (pref === 'auto') {
              usedDetector = 'gemini';
              rawDetections = await detectWithGeminiVision(img, width, height);
            } else {
              throw new Error('COCO-SSD model is not loaded yet. Click Retry Model Load or switch to Gemini Vision.');
            }
          } else {
            try {
              const predictions = await model.detect(img, 30, 0.28);
              for (const pred of predictions) {
                const mappedClass = mapCocoClassToResQ(pred.class);
                if (!mappedClass) continue;
                rawDetections.push({
                  class: mappedClass,
                  rawClass: pred.class,
                  confidence: pred.score,
                  bbox: pred.bbox as [number, number, number, number],
                });
              }
            } catch (cocoErr) {
              if (pref === 'auto') {
                console.warn(
                  '[ResQVision] COCO-SSD inference failed, falling back to Gemini Vision:',
                  cocoErr,
                );
                usedDetector = 'gemini';
                rawDetections = await detectWithGeminiVision(img, width, height);
              } else {
                throw cocoErr;
              }
            }
          }
        } else {
          usedDetector = 'gemini';
          rawDetections = await detectWithGeminiVision(img, width, height);
        }

        const elapsedMs = Math.round(performance.now() - t0);

        const tracked: TrackedDetection[] = rawDetections.map((det, idx) => ({
          ...det,
          id: `DET-${String(idx + 1).padStart(2, '0')}`,
        }));

        const floodEstimate = estimateFloodWater(img, width, height);
        floodMaskCanvasRef.current = floodEstimate.maskCanvas;
        latestTrackedRef.current = tracked;

        const nowIso = new Date().toISOString();
        setActiveDetector(usedDetector);
        setFloodPercent(floodEstimate.floodPercent);
        setInferenceMs(elapsedMs);
        setTrackedDetections(tracked);
        setDetectionTimestamp(nowIso);
        setDataSource(sourceType);
        setSelectedDetectionId(tracked[0]?.id ?? null);
        setTrackHistory({});

        drawAnnotationsOnCanvas(canvas, img, tracked, {
          showFloodOverlay: showFloodOverlayRef.current,
          floodMaskCanvas: floodEstimate.maskCanvas,
          width,
          height,
        });

        // Compute immediate georeferenced records for Auto Rescue Loop chaining
        const curTelemetry = telemetryRef.current;
        const intrinsics = resolveIntrinsics(width, height, curTelemetry);
        const records: GeoreferencedDetectionRecord[] = [];
        for (const det of tracked) {
          const { u, v } = getBboxGroundPixel(det.bbox, curTelemetry.pitchDeg);
          const ground = pixelToLatLon(u, v, intrinsics, curTelemetry);
          if (ground) {
            records.push({
              id: det.id,
              class: det.class,
              confidence: det.confidence,
              bbox: det.bbox,
              lat: ground.lat,
              lon: ground.lon,
              timestamp: nowIso,
              status: 'detected',
              data_source: sourceType,
              ...(det.damage_level ? { damage_level: det.damage_level } : {}),
            });
          }
        }

        return { records, floodPct: floodEstimate.floodPercent, detectorUsed: usedDetector };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Object detection failed.';
        console.error('[ResQVision] Detection pipeline error:', err);
        setDetectorError(message);
        return { records: [], floodPct: 0, detectorUsed: null };
      } finally {
        setIsAnalyzing(false);
      }
    },
    [],
  );

  /**
   * Loads the bundled aerial flood sample image and runs detection immediately if a detector
   * is available (COCO-SSD ready, Gemini selected, or Auto fallback after COCO-SSD error).
   */
  const handleUseSampleImage = useCallback(() => {
    stopVideoProcessing();
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
    setRecordedVideoBlob(null);
    setMediaMode('image');
    setDataSource('sample');

    const img = new Image();
    img.onload = () => {
      imageElementRef.current = img;
      const canRunNow =
        detectorPreferenceRef.current === 'gemini' ||
        Boolean(modelRef.current) ||
        (detectorPreferenceRef.current === 'auto' && modelStatusRef.current === 'error');

      if (canRunNow) {
        void analyzeStaticImage(img, 'sample');
      } else {
        setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
        if (canvasRef.current) {
          drawAnnotationsOnCanvas(canvasRef.current, img, [], {
            showFloodOverlay: false,
            floodMaskCanvas: null,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        }
      }
    };
    img.src = sampleFloodImage;
  }, [analyzeStaticImage, stopVideoProcessing, videoUrl]);

  const handleModelProgress = useCallback((progress: ModelLoadProgress) => {
    setModelProgress(progress);
  }, []);

  /**
   * Initialises TensorFlow.js backend (WebGL -> CPU fallback) and downloads COCO-SSD
   * from the explicit modelUrl with a 90-second timeout. On failure in Auto mode,
   * automatically triggers Gemini Vision fallback on the loaded image.
   */
  const startModelLoad = useCallback(
    async (forceRetry = false): Promise<cocoSsd.ObjectDetection | null> => {
      setModelStatus('loading');
      modelStatusRef.current = 'loading';
      setModelError(null);
      setModelProgress((prev) => ({
        ...prev,
        stage: 'initialising_backend',
        elapsedSeconds: 0,
        shardsLoaded: 0,
        percent: 5,
      }));

      try {
        const { model, backend } = await loadCocoSsdModel(handleModelProgress, forceRetry);
        modelRef.current = model;
        setActiveBackend(backend);
        setModelStatus('ready');
        modelStatusRef.current = 'ready';

        if (detectorPreferenceRef.current !== 'gemini') {
          if (imageElementRef.current) {
            void analyzeStaticImage(
              imageElementRef.current,
              dataSourceRef.current,
              'coco-ssd',
            );
          } else {
            handleUseSampleImage();
          }
        }
        return model;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unknown error while loading TensorFlow.js COCO-SSD model.';
        console.error('[ResQVision] Dashboard model load failed:', err);
        setModelStatus('error');
        modelStatusRef.current = 'error';
        setModelError(message);

        // Automatic fallback to Gemini Vision when COCO-SSD fails/times out in Auto mode
        if (detectorPreferenceRef.current === 'auto' && imageElementRef.current) {
          void analyzeStaticImage(imageElementRef.current, dataSourceRef.current, 'gemini');
        }
        return null;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handleModelProgress],
  );

  useEffect(() => {
    if (!imageElementRef.current && mediaMode === 'none') {
      handleUseSampleImage();
    }
    void startModelLoad(false);

    // Run an initial simulated accuracy check on load
    setSimulatedAccuracy(runSimulatedAccuracyEvaluation(null, null, DEFAULT_TELEMETRY));

    return () => {
      unsubscribeModelProgress(handleModelProgress);
      stopVideoProcessing();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Switches between Auto fallback, On-device COCO-SSD, and Cloud Gemini Vision so both
   * detectors can be demonstrated live.
   */
  const handleSelectDetectorPreference = useCallback(
    (pref: DetectorPreference) => {
      setDetectorPreference(pref);
      detectorPreferenceRef.current = pref;
      setDetectorError(null);

      if (mediaMode === 'image' && imageElementRef.current) {
        if (pref === 'gemini') {
          void analyzeStaticImage(imageElementRef.current, dataSource, 'gemini');
        } else if (pref === 'coco-ssd') {
          if (modelRef.current) {
            void analyzeStaticImage(imageElementRef.current, dataSource, 'coco-ssd');
          } else if (modelStatus === 'error') {
            void startModelLoad(true);
          }
        } else {
          // Auto
          if (modelRef.current) {
            void analyzeStaticImage(imageElementRef.current, dataSource, 'coco-ssd');
          } else if (modelStatus === 'error') {
            void analyzeStaticImage(imageElementRef.current, dataSource, 'gemini');
          }
        }
      }
    },
    [analyzeStaticImage, dataSource, mediaMode, modelStatus, startModelLoad],
  );

  /**
   * Redraws canvas when flood overlay toggle changes in image mode.
   */
  useEffect(() => {
    if (mediaMode === 'image' && imageElementRef.current && canvasRef.current && imageSize) {
      drawAnnotationsOnCanvas(canvasRef.current, imageElementRef.current, latestTrackedRef.current, {
        showFloodOverlay,
        floodMaskCanvas: floodMaskCanvasRef.current,
        width: imageSize.width,
        height: imageSize.height,
      });
    }
  }, [showFloodOverlay, mediaMode, imageSize]);

  /**
   * Plays an uploaded video, runs COCO-SSD (every 5th frame) or Gemini Vision fallback
   * (every 20th frame) with IoU tracking + track position recording, and captures the
   * annotated canvas as a downloadable WebM video.
   */
  const startVideoAnalysisAndRecording = useCallback(async () => {
    const videoEl = videoElementRef.current;
    const canvas = canvasRef.current;
    const model = modelRef.current;
    const useGeminiForVideo =
      detectorPreferenceRef.current === 'gemini' ||
      (!model && detectorPreferenceRef.current === 'auto' && modelStatusRef.current === 'error');

    if (!videoEl || !canvas || (!model && !useGeminiForVideo)) {
      return;
    }

    stopVideoProcessing();
    trackerRef.current.reset();
    latestTrackedRef.current = [];
    floodMaskCanvasRef.current = null;
    recordedChunksRef.current = [];
    setRecordedVideoBlob(null);
    setVideoFramesProcessed(0);
    setTrackedDetections([]);
    setTrackHistory({});
    setDetectorError(null);

    const width = videoEl.videoWidth || 640;
    const height = videoEl.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    setImageSize({ width, height });

    if (typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined') {
      const stream = canvas.captureStream(25);
      const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm';

      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          recordedChunksRef.current.push(evt.data);
        }
      };
      recorder.onstop = () => {
        if (recordedChunksRef.current.length > 0) {
          setRecordedVideoBlob(new Blob(recordedChunksRef.current, { type: 'video/webm' }));
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
    }

    videoEl.currentTime = 0;
    try {
      await videoEl.play();
    } catch {
      // Autoplay guard fallback
    }
    setIsVideoRunning(true);

    let frameIndex = 0;
    const sampleEveryN = useGeminiForVideo ? 20 : 5;

    const processLoop = () => {
      if (!videoEl || videoEl.paused || videoEl.ended) {
        if (videoEl?.ended) {
          stopVideoProcessing();
        }
        return;
      }

      drawAnnotationsOnCanvas(canvas, videoEl, latestTrackedRef.current, {
        showFloodOverlay: showFloodOverlayRef.current,
        floodMaskCanvas: floodMaskCanvasRef.current,
        width,
        height,
      });

      if (frameIndex % sampleEveryN === 0 && !isInferringFrameRef.current) {
        isInferringFrameRef.current = true;
        const t0 = performance.now();

        const runFrameInference = async (): Promise<{
          raw: RawDetection[];
          used: ActiveDetector;
        }> => {
          if (!useGeminiForVideo && model) {
            const predictions = await model.detect(videoEl, 30, 0.28);
            const raw: RawDetection[] = [];
            for (const pred of predictions) {
              const mappedClass = mapCocoClassToResQ(pred.class);
              if (!mappedClass) continue;
              raw.push({
                class: mappedClass,
                rawClass: pred.class,
                confidence: pred.score,
                bbox: pred.bbox as [number, number, number, number],
              });
            }
            return { raw, used: 'coco-ssd' };
          }
          const raw = await detectWithGeminiVision(videoEl, width, height);
          return { raw, used: 'gemini' };
        };

        void runFrameInference()
          .then(({ raw, used }) => {
            const elapsedMs = Math.round(performance.now() - t0);
            const tracked = trackerRef.current.update(raw);
            const floodEstimate = estimateFloodWater(videoEl, width, height);

            latestTrackedRef.current = tracked;
            floodMaskCanvasRef.current = floodEstimate.maskCanvas;

            // Record georeferenced coordinates per tracked ID for multi-frame consistency
            const curTelemetry = telemetryRef.current;
            const intrinsics = resolveIntrinsics(width, height, curTelemetry);
            setTrackHistory((prev) => {
              const next = { ...prev };
              for (const det of tracked) {
                const { u, v } = getBboxGroundPixel(det.bbox, curTelemetry.pitchDeg);
                const g = pixelToLatLon(u, v, intrinsics, curTelemetry);
                if (g) {
                  next[det.id] = [...(next[det.id] ?? []), { lat: g.lat, lon: g.lon }];
                }
              }
              return next;
            });

            setActiveDetector(used);
            setTrackedDetections(tracked);
            setFloodPercent(floodEstimate.floodPercent);
            setInferenceMs(elapsedMs);
            setDetectionTimestamp(new Date().toISOString());
            setVideoFramesProcessed((prev) => prev + 1);
          })
          .catch((err) => {
            console.warn('[ResQVision] Video frame inference error:', err);
          })
          .finally(() => {
            isInferringFrameRef.current = false;
          });
      }

      frameIndex += 1;
      rafIdRef.current = requestAnimationFrame(processLoop);
    };

    rafIdRef.current = requestAnimationFrame(processLoop);
  }, [stopVideoProcessing]);

  /**
   * Handles image or video upload and automatically starts analysis for uploaded images.
   */
  function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    stopVideoProcessing();
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
    setRecordedVideoBlob(null);
    setDataSource('uploaded');
    setDispatchApprovedAt(null);

    const objectUrl = URL.createObjectURL(file);

    if (file.type.startsWith('video/')) {
      setMediaMode('video');
      setVideoUrl(objectUrl);
      setTrackedDetections([]);
      setSelectedDetectionId(null);
    } else {
      setMediaMode('image');
      const img = new Image();
      img.onload = () => {
        imageElementRef.current = img;
        URL.revokeObjectURL(objectUrl);
        const canRunNow =
          detectorPreferenceRef.current === 'gemini' ||
          Boolean(modelRef.current) ||
          (detectorPreferenceRef.current === 'auto' && modelStatusRef.current === 'error');
        if (canRunNow) {
          void analyzeStaticImage(img, 'uploaded');
        }
      };
      img.src = objectUrl;
    }

    event.target.value = '';
  }

  /**
   * Updates a telemetry field and marks telemetry as user-customized when coords/altitude change.
   */
  function updateTelemetryField<K extends keyof DroneTelemetry>(key: K, value: DroneTelemetry[K]) {
    setTelemetryModified(true);
    setTelemetry((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  /**
   * Evaluates automatic safety warning banners from current state.
   */
  const safetyWarnings = useMemo(() => {
    const warnings: string[] = [];
    const strandedPeopleCount = strandedResults.filter(
      (r) => r.class === 'person' && r.status === 'possibly_stranded',
    ).length;

    if (strandedPeopleCount > 0) {
      warnings.push(
        `CRITICAL: ${strandedPeopleCount} possibly-stranded person(s) detected inside mapped flood zone — verify before dispatch.`,
      );
    }
    if ((simulatedAccuracy && simulatedAccuracy.meanErrorMeters > 10) || !selfTest.passed) {
      warnings.push('Location unreliable, verify manually (mean error exceeds 10 m target).');
    }
    const lowConfCount = georeferencedRecords.filter((r) => r.confidence < 0.5).length;
    if (lowConfCount > 0) {
      warnings.push(
        `Low confidence, human review needed (${lowConfCount} detection(s) below 50% confidence).`,
      );
    }
    if (!telemetryModified) {
      warnings.push('Using demo telemetry (Velachery, Chennai 12.98, 80.22 · 50 m AGL).');
    }
    return warnings;
  }, [strandedResults, simulatedAccuracy, selfTest.passed, georeferencedRecords, telemetryModified]);

  const hasStrandedPerson = useMemo(
    () =>
      strandedResults.some((r) => r.class === 'person' && r.status === 'possibly_stranded'),
    [strandedResults],
  );

  /**
   * Executes the 4-agent pipeline and requests the grounded Gemini emergency report
   * (with automatic template fallback).
   */
  const executeFourAgentRescuePlan = useCallback(
    async (
      records: GeoreferencedDetectionRecord[],
      floodPct: number,
      stranded: StrandedCheckResult[],
      simResult: SimulatedAccuracyResult | null,
    ) => {
      setIsGeneratingReport(true);
      setDispatchApprovedAt(null);

      try {
        const detectorLabel =
          activeDetectorRef.current === 'gemini'
            ? 'Cloud · Gemini Vision (fallback)'
            : 'On-device · COCO-SSD';
        const detectionAgent = runDetectionAgent(records, floodPct, dataSource, detectorLabel);
        const damageAgent = runDamageAgent(floodGeoJSON, satelliteAnalysis, stranded);
        const geoAgent = runGeoAgent(damageAgent.output, facilities, stranded);
        const plannerAgent = runRescuePlannerAgent(damageAgent.output, geoAgent.output, resources);

        setAgentTrace({
          detection: detectionAgent,
          damage: damageAgent,
          geo: geoAgent,
          planner: plannerAgent,
        });

        const currentWarnings: string[] = [];
        if (stranded.some((r) => r.class === 'person' && r.status === 'possibly_stranded')) {
          currentWarnings.push('Possibly-stranded person(s) detected inside flood zone.');
        }
        if (simResult && simResult.meanErrorMeters > 10) {
          currentWarnings.push('Location unreliable, verify manually.');
        }
        if (records.some((r) => r.confidence < 0.5)) {
          currentWarnings.push('Low confidence, human review needed.');
        }
        if (!telemetryModified) {
          currentWarnings.push('Using demo telemetry.');
        }

        const reportResult = await requestGeminiRescueReport({
          detectionAgent,
          damageAgent,
          geoAgent,
          plannerAgent,
          safetyWarnings: currentWarnings,
        });
        setFinalReport(reportResult);
      } finally {
        setIsGeneratingReport(false);
      }
    },
    [dataSource, facilities, floodGeoJSON, resources, satelliteAnalysis, telemetryModified],
  );

  /**
   * Auto Mode: runs every step of the Auto Rescue Loop sequentially and records live
   * checklist status + execution timings. Supports both COCO-SSD and Gemini Vision fallback.
   */
  const runAutoRescueLoop = useCallback(async () => {
    if (isAutoRunning) {
      return;
    }

    setIsAutoRunning(true);
    setDispatchApprovedAt(null);

    const initialList: AutoChecklistItem[] = [
      { key: 'sat', label: '1. Satellite Flood Map & Hotspots', done: false, running: true, result: '', durationMs: null },
      { key: 'mis', label: '2. Drone Mission Waypoints', done: false, running: false, result: '', durationMs: null },
      { key: 'det', label: '3. Detection & Georeferencing', done: false, running: false, result: '', durationMs: null },
      { key: 'str', label: '4. Turf.js Stranded Check', done: false, running: false, result: '', durationMs: null },
      { key: 'acc', label: '5. Accuracy Evaluation', done: false, running: false, result: '', durationMs: null },
      { key: 'pln', label: '6. 4-Agent Rescue Plan & Gemini Report', done: false, running: false, result: '', durationMs: null },
    ];
    setAutoChecklist(initialList);

    const updateChecklist = (
      key: string,
      patch: Partial<AutoChecklistItem>,
    ) => {
      setAutoChecklist((prev) =>
        prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
      );
    };

    try {
      // Step 1: Satellite hotspots
      setActiveStep('satellite');
      const tSat = performance.now();
      const satRes = analyzeSatelliteFloodPolygons(floodGeoJSON);
      setSatelliteDone(true);
      updateChecklist('sat', {
        done: true,
        running: false,
        result: `${satRes.totalFloodAreaSqKm} km² · ${satRes.hotspots.length} hotspots`,
        durationMs: Math.max(1, Math.round(performance.now() - tSat)),
      });

      // Step 2: Mission waypoints
      setActiveStep('mission');
      updateChecklist('mis', { running: true });
      const tMis = performance.now();
      const mission = buildDroneMissionPlan(
        telemetry.droneLat,
        telemetry.droneLon,
        satRes.hotspots,
        50,
      );
      setMissionPlan(mission);
      updateChecklist('mis', {
        done: true,
        running: false,
        result: `${mission.waypoints.length} WPs · ${(mission.totalDistanceMeters / 1000).toFixed(2)} km`,
        durationMs: Math.max(1, Math.round(performance.now() - tMis)),
      });

      // Step 3: Drone Detection + Georeferencing (COCO-SSD -> Gemini Vision fallback)
      setActiveStep('drone');
      updateChecklist('det', { running: true });
      const tDet = performance.now();
      if (!modelRef.current && detectorPreferenceRef.current !== 'gemini') {
        await startModelLoad(false);
      }

      let activeRecords = georeferencedRecords;
      let activeFloodPct = floodPercent;
      let usedDetectorLabel =
        activeDetectorRef.current === 'gemini' ? 'Gemini Vision' : 'COCO-SSD';

      if (mediaMode !== 'video' && imageElementRef.current) {
        const res = await analyzeStaticImage(imageElementRef.current, dataSource);
        activeRecords = res.records;
        activeFloodPct = res.floodPct;
        if (res.detectorUsed) {
          usedDetectorLabel = res.detectorUsed === 'gemini' ? 'Gemini Vision' : 'COCO-SSD';
        }
      }

      updateChecklist('det', {
        done: true,
        running: false,
        result: `${activeRecords.length} pins (${usedDetectorLabel}) · ${activeFloodPct.toFixed(1)}% water`,
        durationMs: Math.max(1, Math.round(performance.now() - tDet)),
      });

      // Step 4: Stranded Check
      setActiveStep('stranded');
      updateChecklist('str', { running: true });
      const tStr = performance.now();
      const stranded = runStrandedCheck(activeRecords, floodGeoJSON, roadsGeoJSON);
      setStrandedResults(stranded);
      const strandedPeople = stranded.filter(
        (r) => r.class === 'person' && r.status === 'possibly_stranded',
      ).length;
      const atRisk = stranded.filter((r) => r.status === 'at_risk').length;
      updateChecklist('str', {
        done: true,
        running: false,
        result: `${strandedPeople} stranded person(s), ${atRisk} at risk`,
        durationMs: Math.max(1, Math.round(performance.now() - tStr)),
      });

      // Step 5: Accuracy Evaluation
      setActiveStep('accuracy');
      updateChecklist('acc', { running: true });
      const tAcc = performance.now();
      const simAcc = runSimulatedAccuracyEvaluation(activeIntrinsics, imageSize, telemetry);
      setSimulatedAccuracy(simAcc);
      updateChecklist('acc', {
        done: true,
        running: false,
        result: `mean ${simAcc.meanErrorMeters} m (${simAcc.passed ? 'PASS' : 'FAIL'}, sim)`,
        durationMs: Math.max(1, Math.round(performance.now() - tAcc)),
      });

      // Step 6: 4 Agents + Gemini Report
      setActiveStep('rescue');
      updateChecklist('pln', { running: true });
      const tPln = performance.now();
      await executeFourAgentRescuePlan(activeRecords, activeFloodPct, stranded, simAcc);
      updateChecklist('pln', {
        done: true,
        running: false,
        result: '4 agents + briefing ready (verify before dispatch)',
        durationMs: Math.max(1, Math.round(performance.now() - tPln)),
      });
    } finally {
      setIsAutoRunning(false);
    }
  }, [
    isAutoRunning,
    floodGeoJSON,
    telemetry,
    startModelLoad,
    georeferencedRecords,
    floodPercent,
    mediaMode,
    dataSource,
    analyzeStaticImage,
    roadsGeoJSON,
    activeIntrinsics,
    imageSize,
    executeFourAgentRescuePlan,
  ]);

  /**
   * Computes whether each horizontal stepper stage has been completed for visual ticks.
   */
  const stepCompletion = useMemo<Record<LoopStepKey, boolean>>(
    () => ({
      satellite: satelliteDone,
      mission: Boolean(missionPlan),
      drone: georeferencedRecords.length > 0 || inferenceMs !== null,
      stranded: strandedResults.length > 0,
      accuracy: Boolean(simulatedAccuracy),
      rescue: Boolean(agentTrace && finalReport),
    }),
    [
      satelliteDone,
      missionPlan,
      georeferencedRecords.length,
      inferenceMs,
      strandedResults.length,
      simulatedAccuracy,
      agentTrace,
      finalReport,
    ],
  );

  return (
    <div className="resq-radial-canvas min-h-screen">
      <div className="mx-auto max-w-[1640px] px-4 py-5 sm:px-6 lg:px-8">
        {/* TOP HEADER + AUTO MODE CTA */}
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              ResQVision <span className="resq-gradient-text">Auto Rescue Loop</span>
            </h1>
            <p className="mt-0.5 text-xs text-[#BDB5B0]">
              Velachery, Chennai (12.98, 80.22) · Satellite → Drone → Stranded Check → 4-Agent
              Rescue Plan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Georef self-test status */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F28A4B]/30 bg-[#140D0A]/85 px-3 py-1.5 text-xs text-[#F5E6DA]">
              {selfTest.passed ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#48A999]" aria-hidden="true" />
                  <span>✓ Georef ({selfTest.maxErrorMeters.toFixed(3)} m)</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                  <span>Georef failed</span>
                </>
              )}
            </div>

            {/* Active detector badge */}
            {activeDetector && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  activeDetector === 'coco-ssd'
                    ? 'border-[#48A999]/40 bg-[#48A999]/12 text-[#48A999]'
                    : 'border-[#F28A4B]/50 bg-[#F28A4B]/15 text-[#F28A4B]'
                }`}
              >
                {activeDetector === 'coco-ssd' ? (
                  <>
                    <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>On-device · COCO-SSD</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cloud · Gemini Vision (fallback)</span>
                  </>
                )}
              </div>
            )}

            {/* Model load status progress (with 90s timeout + download progress) */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-[#140D0A]/85 px-3 py-1.5 text-xs text-[#E8DFD9]">
              {modelStatus === 'loading' && (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F28A4B]" aria-hidden="true" />
                  <span>
                    <strong
                      className={
                        modelProgress.stage === 'initialising_backend'
                          ? 'text-[#F28A4B]'
                          : 'text-[#48A999]'
                      }
                    >
                      Initialising backend
                    </strong>
                    {' → '}
                    <strong
                      className={
                        modelProgress.stage === 'downloading_model'
                          ? 'text-[#F28A4B]'
                          : 'text-[#BDB5B0]'
                      }
                    >
                      Downloading model ({modelProgress.percent}% · {modelProgress.shardsLoaded}/
                      {modelProgress.totalShards} · {modelProgress.elapsedSeconds}s/
                      {modelProgress.timeoutSeconds}s)
                    </strong>
                    {' → Ready'}
                  </span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-[#F28A4B] to-[#D99A54] transition-all"
                      style={{ width: `${modelProgress.percent}%` }}
                    />
                  </span>
                </>
              )}
              {modelStatus === 'ready' && (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#F28A4B]" aria-hidden="true" />
                  <span>
                    Initialising backend → Downloading model →{' '}
                    <strong className="text-white">Ready</strong> · runs fully on-device
                    {activeBackend ? ` (${activeBackend}` : ''}
                    {inferenceMs !== null && activeDetector === 'coco-ssd'
                      ? `, ${inferenceMs} ms)`
                      : activeBackend
                        ? ')'
                        : ''}
                  </span>
                </>
              )}
              {modelStatus === 'error' && (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                  <span className="text-red-200">{LOAD_STAGE_LABELS[modelProgress.stage]}</span>
                  <button
                    type="button"
                    onClick={() => void startModelLoad(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F28A4B]/50 bg-[#F28A4B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#F28A4B]/30"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Retry Model Load</span>
                  </button>
                </>
              )}
            </div>

            {/* Prominent Auto Mode Button */}
            <button
              type="button"
              onClick={() => void runAutoRescueLoop()}
              disabled={isAutoRunning}
              className="resq-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold whitespace-nowrap disabled:opacity-60 sm:text-sm"
            >
              {isAutoRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Running Loop...</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>▶ Run Auto Rescue Loop</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* SAFETY ALERT BANNERS */}
        <div className="mb-4 space-y-2">
          {hasStrandedPerson && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-xl border border-red-500/60 bg-red-950/65 px-4 py-2.5 text-xs font-medium text-red-100"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>
                RED ALERT: Possibly-stranded person(s) detected inside mapped flood polygon —
                prioritize verification before dispatch.
              </span>
            </div>
          )}

          {safetyWarnings.filter((w) => !w.startsWith('CRITICAL:')).length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-[#F28A4B]/35 bg-[#1B100A]/85 px-4 py-2 text-[11px] text-[#F5E6DA]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F28A4B]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Safety Checks:
              </span>
              {safetyWarnings
                .filter((w) => !w.startsWith('CRITICAL:'))
                .map((warning) => (
                  <span key={warning} className="text-[#E8DFD9]">
                    · {warning}
                  </span>
                ))}
            </div>
          )}

          {modelStatus === 'error' && modelError && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border border-[#F28A4B]/45 bg-[#1E100A]/90 px-4 py-3 text-xs text-[#F5E6DA] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <p className="font-mono text-red-200">COCO-SSD unavailable: {modelError}</p>
                {activeDetector === 'gemini' && (
                  <p className="text-[11px] text-[#D99A54]">
                    Fallback active: Cloud · Gemini Vision (fallback) populated detections,
                    buildings, and map pins automatically.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void startModelLoad(true)}
                className="resq-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry Model Load</span>
              </button>
            </div>
          )}

          {detectorError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-950/45 px-4 py-2.5 text-xs text-red-100"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>Detector notice: {detectorError}</span>
            </div>
          )}
        </div>

        {/* HORIZONTAL 6-STEP STEPPER */}
        <nav
          aria-label="Auto Rescue Loop steps"
          className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-[#F28A4B]/20 bg-[#110A08]/85 p-2 sm:grid-cols-3 lg:grid-cols-6"
        >
          {STEP_DEFINITIONS.map((step, index) => {
            const isActive = activeStep === step.key;
            const isDone = stepCompletion[step.key];
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => setActiveStep(step.key)}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#F28A4B]/25 to-[#D99A54]/20 border border-[#F28A4B]/65 text-white'
                    : 'border border-transparent text-[#BDB5B0] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <span className="font-mono text-[10px] text-[#D99A54]">{step.shortNumber}</span>
                  <span className="truncate font-medium">{step.label}</span>
                </span>
                <span className="shrink-0 text-[11px]">
                  {isDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#48A999]" aria-hidden="true" />
                  ) : index < 5 ? (
                    <span className="text-[#BDB5B0]/50">→</span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </nav>

        {/* LIVE AUTO MODE CHECKLIST (visible once Auto Mode has started) */}
        {autoChecklist.length > 0 && (
          <div className="mb-4 grid grid-cols-1 gap-2 rounded-2xl border border-[#F28A4B]/20 bg-[#120B08]/85 p-3 sm:grid-cols-2 lg:grid-cols-6">
            {autoChecklist.map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-medium text-white">{item.label}</span>
                  {item.running ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#F28A4B]" />
                  ) : item.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#48A999]" />
                  ) : null}
                </div>
                <p className="mt-1 truncate text-[10px] text-[#D99A54]">
                  {item.done
                    ? `${item.result}${item.durationMs !== null ? ` (${item.durationMs} ms)` : ''}`
                    : item.running
                      ? 'Running...'
                      : 'Queued'}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* 3-COLUMN WORKSPACE: LEFT CONTROLS | CENTER MAP | RIGHT ACTIVE STEP PANEL */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* LEFT CONTROL PANEL */}
          <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
            {/* Drone Input & Preview */}
            <section className="resq-glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white">Drone Input</h2>
                <span className="rounded-md border border-[#F28A4B]/30 bg-[#F28A4B]/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#F28A4B]">
                  {dataSource === 'sample' ? 'Sample image' : 'Uploaded media'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="resq-btn-outline inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5 text-[#F28A4B]" aria-hidden="true" />
                  <span>Upload Media</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleUseSampleImage}
                  className="resq-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold whitespace-nowrap"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Use sample image</span>
                </button>
              </div>

              {mediaMode === 'video' && videoUrl && (
                <video
                  ref={videoElementRef}
                  src={videoUrl}
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={() => {
                    if (videoElementRef.current && canvasRef.current) {
                      const v = videoElementRef.current;
                      canvasRef.current.width = v.videoWidth;
                      canvasRef.current.height = v.videoHeight;
                      setImageSize({ width: v.videoWidth, height: v.videoHeight });
                      if (
                        modelRef.current ||
                        detectorPreferenceRef.current === 'gemini' ||
                        (detectorPreferenceRef.current === 'auto' &&
                          modelStatusRef.current === 'error')
                      ) {
                        void startVideoAnalysisAndRecording();
                      }
                    }
                  }}
                  className="hidden"
                />
              )}

              {/* Detector Engine Selector (Manual toggle for COCO-SSD vs Gemini Vision) */}
              <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-2.5">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-medium text-[#E8DFD9]">Object Detector</span>
                  {activeDetector && (
                    <span
                      className={`font-semibold ${
                        activeDetector === 'coco-ssd' ? 'text-[#48A999]' : 'text-[#F28A4B]'
                      }`}
                    >
                      {activeDetector === 'coco-ssd'
                        ? 'On-device · COCO-SSD'
                        : 'Cloud · Gemini Vision (fallback)'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#F28A4B]/20 bg-black/45 p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSelectDetectorPreference('auto')}
                    className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                      detectorPreference === 'auto'
                        ? 'bg-[#F28A4B] text-[#140B06]'
                        : 'text-[#BDB5B0] hover:text-white'
                    }`}
                  >
                    Auto Chain
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDetectorPreference('coco-ssd')}
                    className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                      detectorPreference === 'coco-ssd'
                        ? 'bg-[#48A999] text-[#091412]'
                        : 'text-[#BDB5B0] hover:text-white'
                    }`}
                  >
                    COCO-SSD
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDetectorPreference('gemini')}
                    className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                      detectorPreference === 'gemini'
                        ? 'bg-[#D99A54] text-[#140B06]'
                        : 'text-[#BDB5B0] hover:text-white'
                    }`}
                  >
                    Gemini Vision
                  </button>
                </div>
                {modelStatus === 'error' && (
                  <button
                    type="button"
                    onClick={() => void startModelLoad(true)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#F28A4B]/40 bg-[#F28A4B]/12 px-2.5 py-1 text-[10px] font-semibold text-[#F28A4B] hover:bg-[#F28A4B]/25 transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Retry Model Load</span>
                  </button>
                )}
              </div>

              {/* Annotated Canvas Preview */}
              <div className="mt-3.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#BDB5B0]">
                  <span className="inline-flex items-center gap-1.5">
                    {mediaMode === 'video' ? (
                      <Video className="h-3.5 w-3.5 text-[#F28A4B]" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5 text-[#F28A4B]" />
                    )}
                    <span>
                      {mediaMode === 'video'
                        ? `Video (${videoFramesProcessed} frames)`
                        : 'Annotated preview'}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setPreviewExpanded((prev) => !prev)}
                    aria-label={previewExpanded ? 'Collapse preview' : 'Expand preview'}
                    className="text-[#D99A54] hover:text-white transition-colors"
                  >
                    {previewExpanded ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div
                  className={`relative overflow-hidden rounded-xl border border-[#F28A4B]/25 bg-black/60 ${
                    previewExpanded
                      ? 'fixed inset-4 z-[600] flex items-center justify-center bg-black/90 p-6'
                      : ''
                  }`}
                >
                  {previewExpanded && (
                    <button
                      type="button"
                      onClick={() => setPreviewExpanded(false)}
                      className="resq-btn-outline absolute right-5 top-5 z-10 rounded-full px-4 py-1.5 text-xs font-medium"
                    >
                      Close Preview
                    </button>
                  )}

                  <canvas
                    ref={canvasRef}
                    className={
                      previewExpanded
                        ? 'max-h-full max-w-full rounded-xl object-contain'
                        : 'block h-auto w-full rounded-xl'
                    }
                  />

                  {isAnalyzing && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-xs">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#F28A4B]/40 bg-[#140D0A]/90 px-3 py-1.5 text-xs text-white">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F28A4B]" />
                        Detecting...
                      </span>
                    </div>
                  )}
                </div>

                {mediaMode === 'video' && (
                  <div className="mt-2 flex items-center gap-2">
                    {!isVideoRunning ? (
                      <button
                        type="button"
                        onClick={() => void startVideoAnalysisAndRecording()}
                        disabled={
                          modelStatus !== 'ready' &&
                          detectorPreference !== 'gemini' &&
                          !(detectorPreference === 'auto' && modelStatus === 'error')
                        }
                        className="resq-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Analyze &amp; Record WebM</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopVideoProcessing}
                        className="resq-btn-outline inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                      >
                        <Square className="h-3.5 w-3.5 fill-current text-[#F28A4B]" />
                        <span>Stop &amp; Save WebM</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Waves className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-medium text-white">HSV Flood Overlay</p>
                      <p className="text-[10px] text-[#BDB5B0]">heuristic estimate</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showFloodOverlay}
                    onClick={() => setShowFloodOverlay((prev) => !prev)}
                    className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border transition-colors ${
                      showFloodOverlay
                        ? 'border-[#F28A4B] bg-[#F28A4B]/35'
                        : 'border-white/20 bg-white/10'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        showFloodOverlay ? 'translate-x-5 bg-[#F28A4B]' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </section>

            {/* Telemetry Form */}
            <section className="resq-glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white">
                  Telemetry &amp; Optics
                </h2>
                <span className="rounded-md border border-[#D99A54]/40 bg-[#D99A54]/12 px-2 py-0.5 text-[10px] font-medium text-[#D99A54]">
                  {telemetryModified ? 'Custom telemetry' : 'Demo telemetry'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <label className="block text-[11px] text-[#BDB5B0]">
                  Drone Lat
                  <input
                    type="number"
                    step="0.0001"
                    value={telemetry.droneLat}
                    onChange={(e) =>
                      updateTelemetryField('droneLat', parseFloat(e.target.value) || 0)
                    }
                    className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
                  />
                </label>

                <label className="block text-[11px] text-[#BDB5B0]">
                  Drone Lon
                  <input
                    type="number"
                    step="0.0001"
                    value={telemetry.droneLon}
                    onChange={(e) =>
                      updateTelemetryField('droneLon', parseFloat(e.target.value) || 0)
                    }
                    className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
                  />
                </label>

                <label className="block text-[11px] text-[#BDB5B0]">
                  Altitude AGL (m)
                  <input
                    type="number"
                    min="5"
                    max="1000"
                    step="1"
                    value={telemetry.altitudeMeters}
                    onChange={(e) =>
                      updateTelemetryField(
                        'altitudeMeters',
                        Math.max(1, parseFloat(e.target.value) || 50),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
                  />
                </label>

                <label className="block text-[11px] text-[#BDB5B0]">
                  Heading (deg N)
                  <input
                    type="number"
                    min="0"
                    max="360"
                    step="1"
                    value={telemetry.headingDeg}
                    onChange={(e) =>
                      updateTelemetryField('headingDeg', parseFloat(e.target.value) || 0)
                    }
                    className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
                  />
                </label>

                <label className="col-span-2 block text-[11px] text-[#BDB5B0]">
                  Gimbal Pitch (deg · -90 = straight down)
                  <input
                    type="number"
                    min="-90"
                    max="-5"
                    step="1"
                    value={telemetry.pitchDeg}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      updateTelemetryField(
                        'pitchDeg',
                        Number.isFinite(val) ? Math.min(-5, Math.max(-90, val)) : -90,
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
                  />
                </label>
              </div>

              <div className="mt-3.5 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[#E8DFD9]">Camera Intrinsics</span>
                  <div className="inline-flex rounded-lg border border-[#F28A4B]/25 bg-black/40 p-0.5">
                    <button
                      type="button"
                      onClick={() => updateTelemetryField('useCustomIntrinsics', false)}
                      className={`rounded-md px-2.5 py-1 text-[10px] font-medium transition-colors ${
                        !telemetry.useCustomIntrinsics
                          ? 'bg-[#F28A4B] text-[#140B06]'
                          : 'text-[#BDB5B0] hover:text-white'
                      }`}
                    >
                      FOV
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTelemetryField('useCustomIntrinsics', true)}
                      className={`rounded-md px-2.5 py-1 text-[10px] font-medium transition-colors ${
                        telemetry.useCustomIntrinsics
                          ? 'bg-[#F28A4B] text-[#140B06]'
                          : 'text-[#BDB5B0] hover:text-white'
                      }`}
                    >
                      fx/fy/cx/cy
                    </button>
                  </div>
                </div>

                {!telemetry.useCustomIntrinsics ? (
                  <label className="mt-2 block text-[11px] text-[#BDB5B0]">
                    Horizontal FOV (deg)
                    <input
                      type="number"
                      min="15"
                      max="150"
                      step="1"
                      value={telemetry.fovDeg}
                      onChange={(e) =>
                        updateTelemetryField(
                          'fovDeg',
                          Math.min(150, Math.max(15, parseFloat(e.target.value) || 84)),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#F28A4B] focus:outline-none"
                    />
                  </label>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="block text-[11px] text-[#BDB5B0]">
                      fx
                      <input
                        type="number"
                        value={telemetry.customFx}
                        onChange={(e) =>
                          updateTelemetryField('customFx', parseFloat(e.target.value) || 700)
                        }
                        className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block text-[11px] text-[#BDB5B0]">
                      fy
                      <input
                        type="number"
                        value={telemetry.customFy}
                        onChange={(e) =>
                          updateTelemetryField('customFy', parseFloat(e.target.value) || 700)
                        }
                        className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block text-[11px] text-[#BDB5B0]">
                      cx
                      <input
                        type="number"
                        value={telemetry.customCx}
                        onChange={(e) =>
                          updateTelemetryField('customCx', parseFloat(e.target.value) || 0)
                        }
                        className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block text-[11px] text-[#BDB5B0]">
                      cy
                      <input
                        type="number"
                        value={telemetry.customCy}
                        onChange={(e) =>
                          updateTelemetryField('customCy', parseFloat(e.target.value) || 0)
                        }
                        className="mt-1 w-full rounded-lg border border-[#F28A4B]/25 bg-black/45 px-2 py-1 font-mono text-xs text-white"
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>
          </aside>

          {/* CENTER MAP */}
          <section className="lg:col-span-5 xl:col-span-5 lg:h-[760px]">
            <DashboardMap
              telemetry={telemetry}
              intrinsics={activeIntrinsics}
              imageSize={imageSize}
              detections={georeferencedRecords}
              selectedDetectionId={selectedDetectionId}
              onSelectDetection={(id) => setSelectedDetectionId(id)}
              showLiveGibs={showLiveGibs}
              gibsDate={gibsDate}
              onGibsTileError={() => setGibsError(true)}
              showFloodPolygons={showFloodPolygons}
              floodGeoJSON={floodGeoJSON}
              roadsGeoJSON={roadsGeoJSON}
              showSampleRoads={showSampleRoads}
              hotspots={satelliteAnalysis.hotspots}
              missionPlan={missionPlan}
              strandedResults={strandedResults}
              facilities={facilities}
              assignments={agentTrace?.planner.output.assignments ?? []}
            />
          </section>

          {/* RIGHT ACTIVE STEP RESULTS PANEL */}
          <aside className="lg:col-span-3 xl:col-span-4">
            <RescueLoopPanels
              activeStep={activeStep}
              dataSource={dataSource}
              showLiveGibs={showLiveGibs}
              onToggleLiveGibs={(next) => {
                setGibsError(false);
                setShowLiveGibs(next);
              }}
              gibsDate={gibsDate}
              onChangeGibsDate={(next) => {
                setGibsError(false);
                setGibsDate(next);
              }}
              gibsError={gibsError}
              showFloodPolygons={showFloodPolygons}
              onToggleFloodPolygons={setShowFloodPolygons}
              satelliteAnalysis={satelliteAnalysis}
              onRunSatelliteStep={() => setSatelliteDone(true)}
              missionPlan={missionPlan}
              onBuildMissionPlan={() =>
                setMissionPlan(
                  buildDroneMissionPlan(
                    telemetry.droneLat,
                    telemetry.droneLon,
                    satelliteAnalysis.hotspots,
                    50,
                  ),
                )
              }
              detections={georeferencedRecords}
              activeDetector={activeDetector}
              floodPercent={floodPercent}
              inferenceMs={inferenceMs}
              pitchDeg={telemetry.pitchDeg}
              selectedDetectionId={selectedDetectionId}
              onSelectDetection={(id) => setSelectedDetectionId(id)}
              canExportPng={Boolean(canvasRef.current && imageSize)}
              onExportPng={() => canvasRef.current && exportCanvasAsPNG(canvasRef.current)}
              recordedVideoBlob={recordedVideoBlob}
              strandedResults={strandedResults}
              showSampleRoads={showSampleRoads}
              onToggleSampleRoads={setShowSampleRoads}
              onRunStrandedCheck={() =>
                setStrandedResults(
                  runStrandedCheck(georeferencedRecords, floodGeoJSON, roadsGeoJSON),
                )
              }
              trackConsistency={trackConsistency}
              simulatedAccuracy={simulatedAccuracy}
              onRunSimulatedAccuracy={() =>
                setSimulatedAccuracy(
                  runSimulatedAccuracyEvaluation(activeIntrinsics, imageSize, telemetry),
                )
              }
              resources={resources}
              onChangeResources={setResources}
              agentTrace={agentTrace}
              finalReport={finalReport}
              isGeneratingReport={isGeneratingReport}
              onRunRescuePlan={() =>
                void executeFourAgentRescuePlan(
                  georeferencedRecords,
                  floodPercent,
                  strandedResults,
                  simulatedAccuracy,
                )
              }
              dispatchApprovedAt={dispatchApprovedAt}
              onApproveDispatch={() => setDispatchApprovedAt(new Date().toLocaleTimeString())}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
