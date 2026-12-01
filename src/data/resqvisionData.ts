/**
 * src/data/resqvisionData.ts
 * Central data module for ResQVision.
 * Stores structured content for the 6-step Auto Rescue Loop, the 8 core platform features,
 * key AI capabilities, data-layer segments on the Earth ring, and illustrative demo impact metrics.
 */

export interface RescueLoopStep {
  stepNumber: string;
  id: string;
  title: string;
  shortLabel: string;
  summary: string;
  detail: string;
  inputSignal: string;
  outputAction: string;
}

export interface PlatformFeature {
  id: string;
  number: string;
  title: string;
  category: 'sensing' | 'geospatial' | 'agentic';
  categoryLabel: string;
  description: string;
  highlights: string[];
}

export interface ImpactMetric {
  id: string;
  value: string;
  label: string;
  context: string;
}

export interface EarthLayerSegment {
  label: string;
  color: string;
  description: string;
}

/**
 * Returns the 8 data layers rendered on the rotating segmented ring around Earth.
 * Each segment uses a distinct color inspired by the visual reference while representing
 * real flood-intelligence data streams.
 */
export function getEarthLayerSegments(): EarthLayerSegment[] {
  return [
    { label: 'SAR', color: '#E15A3E', description: 'Synthetic Aperture Radar penetrates storm clouds' },
    { label: 'Optical', color: '#F28A4B', description: 'High-resolution multispectral surface imagery' },
    { label: 'Drone', color: '#D99A54', description: 'Low-altitude tactical UAV live video feeds' },
    { label: 'Population', color: '#C9B349', description: 'Estimated residential & vulnerable density maps' },
    { label: 'Roads', color: '#6AA86E', description: 'Passable vs. inundated transport corridors' },
    { label: 'Shelters', color: '#399C8E', description: 'Active relief camps & remaining bed capacity' },
    { label: 'Hospitals', color: '#4576B5', description: 'Trauma centers & ambulance access routes' },
    { label: 'Risk', color: '#8F5899', description: 'Dynamic flood depth & structural hazard index' },
  ];
}

/**
 * Returns the 6 sequential stages of the ResQVision Auto Rescue Loop.
 * Displayed in the #how-it-works section on the landing page and referenced in /about.
 */
export function getAutoRescueLoopSteps(): RescueLoopStep[] {
  return [
    {
      stepNumber: '01',
      id: 'satellite-hotspots',
      title: 'Satellite Hotspots',
      shortLabel: 'Orbit Scan',
      summary: 'Detect rising water footprints through dense storm clouds using SAR and optical passes.',
      detail:
        'Orbital Synthetic Aperture Radar (SAR) scans flooded basins day or night, flagging anomalous water expansion across neighborhoods and critical roads.',
      inputSignal: 'Multi-band SAR & orbital telemetry',
      outputAction: 'Ranked flood-hotspot polygons',
    },
    {
      stepNumber: '02',
      id: 'drone-mission',
      title: 'Drone Mission',
      shortLabel: 'UAV Dispatch',
      summary: 'Task autonomous drones to inspect high-uncertainty zones and blocked river corridors.',
      detail:
        'When satellite resolution is obscured or rapid change is detected, the agent plans battery-safe flight paths for reconnaissance UAVs over priority blocks.',
      inputSignal: 'Priority hotspot coordinates & wind limits',
      outputAction: 'Targeted aerial sweep corridors',
    },
    {
      stepNumber: '03',
      id: 'detect-georeference',
      title: 'Detect & Georeference',
      shortLabel: 'Vision Lock',
      summary: 'Identify stranded people, submerged vehicles, and damaged buildings with exact GPS pins.',
      detail:
        'Onboard vision models isolate rooftops, rafts, vehicles, and people in distress, projecting pixel detections directly onto calibrated terrain coordinates.',
      inputSignal: 'Geotagged UAV & nadir video frames',
      outputAction: 'Coordinate-locked incident pins',
    },
    {
      stepNumber: '04',
      id: 'stranded-check',
      title: 'Stranded Check',
      shortLabel: 'Isolation Triage',
      summary: 'Evaluate water depth, road cutoffs, and roof isolation to determine true urgency.',
      detail:
        'Each detected group is cross-checked against elevation models and road inundation layers to confirm whether egress on foot or by road is still possible.',
      inputSignal: 'Incident pins, DEM terrain & road water depth',
      outputAction: 'Severity-scored stranded alerts',
    },
    {
      stepNumber: '05',
      id: 'self-check-accuracy',
      title: 'Self-Check Accuracy',
      shortLabel: 'Agent Audit',
      summary: 'Verify detections across multiple frames and sensor layers before triggering dispatch.',
      detail:
        'The agentic self-critique step flags low-confidence reflections or shadow artifacts for re-scan so rescue teams are never sent on false alarms.',
      inputSignal: 'Multi-frame confidence & SAR cross-check',
      outputAction: 'Verified high-confidence target list',
    },
    {
      stepNumber: '06',
      id: 'agent-rescue-plan',
      title: 'Agent Rescue Plan',
      shortLabel: 'Route & Dispatch',
      summary: 'Generate safe boat and air corridors linking stranded clusters to open shelters and hospitals.',
      detail:
        'Responder units receive clear turn-by-turn safe water or high-ground routes, balancing shelter capacity, hospital proximity, and current hazards.',
      inputSignal: 'Verified targets, boat staging & shelter capacity',
      outputAction: 'Actionable dispatch manifest & safe routes',
    },
  ];
}

/**
 * Returns the 8 core ResQVision capabilities featured on the /features page.
 */
export function getPlatformFeatures(): PlatformFeature[] {
  return [
    {
      id: 'satellite-analysis',
      number: '01',
      title: 'Satellite Analysis',
      category: 'sensing',
      categoryLabel: 'Sensing & Vision',
      description:
        'Processes all-weather SAR and optical satellite passes to map flood boundaries even beneath heavy cyclone cloud cover.',
      highlights: [
        'Cloud-penetrating SAR flood extent extraction',
        'Pre-event vs. post-event change detection',
        'Basin-wide hotspot prioritization',
      ],
    },
    {
      id: 'drone-detection',
      number: '02',
      title: 'Drone Detection',
      category: 'sensing',
      categoryLabel: 'Sensing & Vision',
      description:
        'Coordinates low-altitude UAV sweeps over obscured urban blocks, bridges, and informal settlements for street-level clarity.',
      highlights: [
        'Automated flight grid generation over hotspots',
        'Thermal and RGB dual-stream inspection',
        'Rapid ortho-mosaic stitching in low bandwidth',
      ],
    },
    {
      id: 'object-detection',
      number: '03',
      title: 'People, Vehicle & Building Detection',
      category: 'sensing',
      categoryLabel: 'Sensing & Vision',
      description:
        'Multimodal vision models spot stranded civilians on rooftops, partially submerged vehicles, and compromised structures.',
      highlights: [
        'Small-object detection from high-altitude aerial views',
        'Distinguishes occupied rooftops from empty structures',
        'Multi-frame verification to reduce false positives',
      ],
    },
    {
      id: 'flood-damage-assessment',
      number: '04',
      title: 'Flood & Damage Assessment',
      category: 'geospatial',
      categoryLabel: 'Geospatial Intelligence',
      description:
        'Estimates inundation depth and structural impact across neighborhoods, power substations, and bridge abutments.',
      highlights: [
        'Depth estimation fused with digital elevation models',
        'Infrastructure vulnerability classification',
        'Continuous updates as flood crests shift',
      ],
    },
    {
      id: 'geospatial-mapping',
      number: '05',
      title: 'Geospatial Mapping',
      category: 'geospatial',
      categoryLabel: 'Geospatial Intelligence',
      description:
        'Unifies SAR, drone pins, population density, shelters, and hospital status into one georeferenced operational picture.',
      highlights: [
        'Eight synchronized intelligence layers',
        'Sub-meter pin projection from drone telemetry',
        'Exportable GIS layers for municipal command',
      ],
    },
    {
      id: 'smart-rescue-priority',
      number: '06',
      title: 'Smart Rescue Priority',
      category: 'agentic',
      categoryLabel: 'Agentic Dispatch',
      description:
        'Ranks stranded clusters by rising water speed, isolation severity, and proximity to vulnerable facilities like clinics.',
      highlights: [
        'Transparent urgency scoring with rationale',
        'Identifies cut-off neighborhoods automatically',
        'Dynamic re-ranking as new drone feeds arrive',
      ],
    },
    {
      id: 'safe-routes',
      number: '07',
      title: 'Safe Routes',
      category: 'geospatial',
      categoryLabel: 'Geospatial Intelligence',
      description:
        'Computes passable high-ground road corridors and shallow-draft boat paths while avoiding downed lines and fast currents.',
      highlights: [
        'Real-time road blockage & submergence filtering',
        'Staging-to-shelter round-trip routing',
        'Live hazard avoidance around washed-out bridges',
      ],
    },
    {
      id: 'agentic-ai-planning',
      number: '08',
      title: 'Agentic AI Planning',
      category: 'agentic',
      categoryLabel: 'Agentic Dispatch',
      description:
        'Executes a closed-loop Sense → Verify → Plan cycle that audits its own confidence before proposing rescue assignments.',
      highlights: [
        'Self-check accuracy step flags uncertain detections',
        'Matches boat & air assets to shelter capacity',
        'Human-in-the-loop commander approval workflow',
      ],
    },
  ];
}

/**
 * Returns the illustrative demo impact metrics displayed on the Landing and Impact pages.
 * Always clearly labeled as "Illustrative demo figures" per project requirements.
 */
export function getIllustrativeImpactMetrics(): ImpactMetric[] {
  return [
    {
      id: 'triage-speed',
      value: '3.4×',
      label: 'Faster Initial Triage',
      context: 'Simulated urban flood benchmark from satellite pass to verified target list',
    },
    {
      id: 'coverage-hour',
      value: '140 km²',
      label: 'Assessed Per Hour',
      context: 'Combined SAR basin scan and targeted UAV corridor verification',
    },
    {
      id: 'self-check',
      value: '94.2%',
      label: 'Verified Detection Precision',
      context: 'After multi-frame agent self-check filtering false water reflections',
    },
    {
      id: 'route-gain',
      value: '41%',
      label: 'Shorter Dispatch Routes',
      context: 'Avoidance of flooded intersections and washed-out bridge approaches',
    },
  ];
}
