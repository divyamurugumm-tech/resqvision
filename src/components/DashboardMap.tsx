/**
 * src/components/DashboardMap.tsx
 * Interactive Leaflet map component for ResQVision /dashboard.
 * Centered on Velachery, Chennai (12.98, 80.22) with:
 * - Dark OpenStreetMap-derived base tiles
 * - Optional LIVE NASA GIBS WMTS satellite imagery overlay with tile-error fallback
 * - Sample Sentinel-1 style flood polygons + top-3 hotspot centroids
 * - Drone mission waypoint path & numbered markers
 * - Sample road network + dashed nearest-access lines ("sample roads · unverified")
 * - Stranded-check colored detection pins (red/orange/green) with detailed popups
 * - Sample hospitals, shelters, and rescue unit assignment lines
 */

import { useEffect, useMemo, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polygon,
  Polyline,
  GeoJSON,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { FeatureCollection, LineString, Polygon as GeoPolygon } from 'geojson';
import type {
  FloodPolygonProperties,
  RoadProperties,
  SampleFacility,
} from '../data/velacheryGeoData';
import type { GeoreferencedDetectionRecord } from '../utils/exporters';
import { pixelToLatLon, type CameraIntrinsics, type DroneTelemetry } from '../utils/georef';
import type {
  DroneMissionPlan,
  SatelliteHotspot,
  StrandedCheckResult,
  StrandedStatus,
} from '../utils/spatialLoop';
import type { ZoneResourceAssignment } from '../utils/rescueAgents';

interface DashboardMapProps {
  telemetry: DroneTelemetry;
  intrinsics: CameraIntrinsics | null;
  imageSize: { width: number; height: number } | null;
  detections: GeoreferencedDetectionRecord[];
  selectedDetectionId: string | null;
  onSelectDetection: (id: string) => void;
  // Auto Rescue Loop map layers
  showLiveGibs: boolean;
  gibsDate: string;
  onGibsTileError: () => void;
  showFloodPolygons: boolean;
  floodGeoJSON: FeatureCollection<GeoPolygon, FloodPolygonProperties>;
  roadsGeoJSON: FeatureCollection<LineString, RoadProperties>;
  showSampleRoads: boolean;
  hotspots: SatelliteHotspot[];
  missionPlan: DroneMissionPlan | null;
  strandedResults: StrandedCheckResult[];
  facilities: SampleFacility[];
  assignments: ZoneResourceAssignment[];
}

/**
 * Creates a custom SVG DivIcon for the drone position marker on the Leaflet map.
 */
function createDroneIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="
        width: 28px;
        height: 28px;
        border-radius: 9999px;
        background: rgba(18, 11, 8, 0.92);
        border: 2px solid #F28A4B;
        box-shadow: 0 0 14px rgba(242, 138, 75, 0.75);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="width: 8px; height: 8px; border-radius: 9999px; background: #FFF3E6;"></div>
      </div>
    `,
  });
}

/**
 * Creates a numbered badge DivIcon for satellite hotspots and drone mission waypoints.
 */
function createBadgeIcon(label: string, bgColor: string, borderColor: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [34, 22],
    iconAnchor: [17, 11],
    html: `
      <div style="
        padding: 1px 6px;
        border-radius: 9999px;
        background: ${bgColor};
        border: 1.5px solid ${borderColor};
        color: #FFFFFF;
        font-family: 'JetBrains Mono', monospace;
        font-size: 10px;
        font-weight: 700;
        text-align: center;
        white-space: nowrap;
        box-shadow: 0 2px 10px rgba(0,0,0,0.6);
      ">${label}</div>
    `,
  });
}

/**
 * Creates a pin DivIcon colored by stranded check status (red/orange/green) when available,
 * or by object class prior to stranded classification.
 */
function createDetectionIcon(
  detClass: GeoreferencedDetectionRecord['class'],
  strandedStatus: StrandedStatus | null,
  isSelected: boolean,
): L.DivIcon {
  let pinColor = '#F28A4B';
  if (strandedStatus === 'possibly_stranded') {
    pinColor = '#EF4444'; // Red
  } else if (strandedStatus === 'at_risk') {
    pinColor = '#F28A4B'; // Orange
  } else if (strandedStatus === 'safe') {
    pinColor = '#22C55E'; // Green
  } else if (detClass === 'vehicle') {
    pinColor = '#D99A54';
  } else if (detClass === 'boat') {
    pinColor = '#48A999';
  } else if (detClass === 'building') {
    pinColor = '#C084FC';
  }

  const size = isSelected ? 22 : 16;

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: 9999px;
        background: ${pinColor};
        border: ${isSelected ? '3px solid #FFFFFF' : '2px solid #090707'};
        box-shadow: 0 0 ${isSelected ? '16px' : '10px'} ${pinColor};
      "></div>
    `,
  });
}

/**
 * Syncs Leaflet viewport smoothly with drone telemetry updates or user-selected detections.
 */
function MapViewportSync({
  droneLat,
  droneLon,
  selectedDetection,
}: {
  droneLat: number;
  droneLon: number;
  selectedDetection: GeoreferencedDetectionRecord | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!selectedDetection && Number.isFinite(droneLat) && Number.isFinite(droneLon)) {
      map.setView([droneLat, droneLon], map.getZoom(), { animate: true });
    }
  }, [droneLat, droneLon, selectedDetection, map]);

  useEffect(() => {
    if (selectedDetection) {
      map.setView([selectedDetection.lat, selectedDetection.lon], Math.max(map.getZoom(), 17), {
        animate: true,
      });
    }
  }, [selectedDetection, map]);

  return null;
}

/**
 * Individual detection marker that opens its popup when selected from the results list.
 */
function DetectionPin({
  record,
  strandedInfo,
  isSelected,
  onSelect,
}: {
  record: GeoreferencedDetectionRecord;
  strandedInfo: StrandedCheckResult | null;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const markerRef = useRef<L.Marker | null>(null);
  const icon = useMemo(
    () => createDetectionIcon(record.class, strandedInfo?.status ?? null, isSelected),
    [record.class, strandedInfo?.status, isSelected],
  );

  useEffect(() => {
    if (isSelected && markerRef.current) {
      markerRef.current.openPopup();
    }
  }, [isSelected]);

  return (
    <Marker
      ref={markerRef}
      position={[record.lat, record.lon]}
      icon={icon}
      eventHandlers={{
        click: () => onSelect(record.id),
      }}
    >
      <Popup>
        <div className="min-w-[220px] space-y-1.5 text-xs">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-mono font-semibold text-[#F28A4B]">{record.id}</span>
            <span className="capitalize font-semibold text-white">{record.class}</span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5 text-[11px]">
            <span className="text-[#BDB5B0]">Confidence</span>
            <span className="font-mono text-right text-white">
              {(record.confidence * 100).toFixed(1)}%
            </span>
            <span className="text-[#BDB5B0]">Latitude</span>
            <span className="font-mono text-right text-white">{record.lat.toFixed(6)}</span>
            <span className="text-[#BDB5B0]">Longitude</span>
            <span className="font-mono text-right text-white">{record.lon.toFixed(6)}</span>
            <span className="text-[#BDB5B0]">Data Source</span>
            <span className="font-mono text-right text-[#D99A54]">{record.data_source}</span>
            {record.damage_level && (
              <>
                <span className="text-[#BDB5B0]">Damage Level</span>
                <span className="font-mono text-right capitalize text-[#F28A4B]">
                  {record.damage_level}
                </span>
              </>
            )}
          </div>
          {strandedInfo && (
            <div className="border-t border-white/10 pt-1.5 text-[11px]">
              <p className="font-semibold capitalize text-white">
                Status:{' '}
                <span
                  className={
                    strandedInfo.status === 'possibly_stranded'
                      ? 'text-red-400'
                      : strandedInfo.status === 'at_risk'
                        ? 'text-[#F28A4B]'
                        : 'text-emerald-400'
                  }
                >
                  {strandedInfo.status.replace('_', ' ')}
                </span>
              </p>
              <p className="mt-0.5 text-[10px] leading-snug text-[#BDB5B0]">
                {strandedInfo.reason}
              </p>
            </div>
          )}
          <p className="border-t border-white/10 pt-1 text-[10px] text-[#BDB5B0]">
            Timestamp: {record.timestamp}
          </p>
        </div>
      </Popup>
    </Marker>
  );
}

/**
 * DashboardMap component: renders the dark OpenStreetMap Leaflet map + all Auto Rescue Loop layers.
 */
export function DashboardMap({
  telemetry,
  intrinsics,
  imageSize,
  detections,
  selectedDetectionId,
  onSelectDetection,
  showLiveGibs,
  gibsDate,
  onGibsTileError,
  showFloodPolygons,
  floodGeoJSON,
  roadsGeoJSON,
  showSampleRoads,
  hotspots,
  missionPlan,
  strandedResults,
  facilities,
  assignments,
}: DashboardMapProps) {
  const droneIcon = useMemo(() => createDroneIcon(), []);
  const selectedDetection =
    detections.find((d) => d.id === selectedDetectionId) ?? null;

  const strandedById = useMemo(() => {
    const map = new Map<string, StrandedCheckResult>();
    for (const item of strandedResults) {
      map.set(item.detectionId, item);
    }
    return map;
  }, [strandedResults]);

  const footprintPolygon = useMemo(() => {
    if (!intrinsics || !imageSize) {
      return null;
    }
    const corners: Array<[number, number]> = [
      [0, 0],
      [imageSize.width, 0],
      [imageSize.width, imageSize.height],
      [0, imageSize.height],
    ];
    const projected: Array<[number, number]> = [];
    for (const [u, v] of corners) {
      const pt = pixelToLatLon(u, v, intrinsics, telemetry);
      if (!pt || Math.abs(pt.northMeters) > 2000 || Math.abs(pt.eastMeters) > 2000) {
        return null;
      }
      projected.push([pt.lat, pt.lon]);
    }
    return projected;
  }, [intrinsics, imageSize, telemetry]);

  const gibsTileUrl = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;

  return (
    <div className="resq-leaflet-container relative h-full min-h-[460px] w-full overflow-hidden rounded-2xl border border-[#F28A4B]/25 bg-[#0B0807]">
      <MapContainer
        center={[telemetry.droneLat, telemetry.droneLon]}
        zoom={15}
        scrollWheelZoom
        className="h-full min-h-[460px] w-full z-0"
      >
        {/* Base Dark OpenStreetMap layer */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          maxZoom={20}
        />

        {/* Optional LIVE NASA GIBS WMTS Satellite Imagery Layer */}
        {showLiveGibs && (
          <TileLayer
            key={`gibs-${gibsDate}`}
            attribution="NASA GIBS MODIS Terra"
            url={gibsTileUrl}
            maxNativeZoom={9}
            maxZoom={20}
            opacity={0.72}
            eventHandlers={{
              tileerror: () => onGibsTileError(),
            }}
          />
        )}

        <MapViewportSync
          droneLat={telemetry.droneLat}
          droneLon={telemetry.droneLon}
          selectedDetection={selectedDetection}
        />

        {/* Sample Sentinel-1 SAR style flood polygons */}
        {showFloodPolygons && (
          <GeoJSON
            key="sample-flood-polygons"
            data={floodGeoJSON}
            style={(feature) => {
              const sev = (feature?.properties as FloodPolygonProperties | undefined)?.severity;
              return {
                color: sev === 'High' ? '#EF4444' : '#F28A4B',
                weight: 1.5,
                fillColor: sev === 'High' ? '#DC2626' : '#F28A4B',
                fillOpacity: 0.24,
              };
            }}
            onEachFeature={(feature, layer) => {
              const props = feature.properties as FloodPolygonProperties;
              layer.bindPopup(
                `<div style="font-size:11px;min-width:190px;">
                  <div style="font-weight:700;color:#F28A4B;">${props.id} · ${props.name}</div>
                  <div style="color:#BDB5B0;margin-top:4px;">Severity: <strong style="color:#fff;">${props.severity}</strong></div>
                  <div style="color:#D99A54;margin-top:2px;">${props.source}</div>
                  <div style="color:#BDB5B0;margin-top:2px;">Capture: ${props.captureDate}</div>
                </div>`,
              );
            }}
          />
        )}

        {/* Bundled sample road network ("sample roads · unverified") */}
        {showSampleRoads && (
          <GeoJSON
            key="sample-roads-layer"
            data={roadsGeoJSON}
            style={{
              color: '#94A3B8',
              weight: 2,
              opacity: 0.65,
              dashArray: '4 4',
            }}
            onEachFeature={(feature, layer) => {
              const props = feature.properties as RoadProperties;
              layer.bindPopup(
                `<div style="font-size:11px;">
                  <div style="font-weight:700;color:#fff;">${props.name}</div>
                  <div style="color:#D99A54;">${props.label}</div>
                </div>`,
              );
            }}
          />
        )}

        {/* Satellite Hotspot Centroids (Top 3 largest polygons) */}
        {hotspots.map((hs) => (
          <Marker
            key={hs.id}
            position={[hs.lat, hs.lon]}
            icon={createBadgeIcon(hs.id, 'rgba(130, 35, 18, 0.92)', '#F28A4B')}
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <p className="font-mono font-bold text-[#F28A4B]">
                  {hs.id} · Satellite Hotspot
                </p>
                <p className="font-semibold text-white">{hs.name}</p>
                <p className="text-[11px] text-[#BDB5B0]">
                  Area: {hs.areaSqKm.toFixed(3)} sq km (sample)
                </p>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Drone Mission Waypoint Path + Numbered Waypoints */}
        {missionPlan && missionPlan.pathCoordinates.length > 1 && (
          <>
            <Polyline
              positions={missionPlan.pathCoordinates}
              pathOptions={{
                color: '#F5BE7A',
                weight: 2.5,
                dashArray: '7 5',
                opacity: 0.9,
              }}
            />
            {missionPlan.waypoints.map((wp) => (
              <Marker
                key={wp.waypointId}
                position={[wp.lat, wp.lon]}
                icon={createBadgeIcon(wp.waypointId, 'rgba(26, 17, 11, 0.95)', '#F5BE7A')}
              >
                <Popup>
                  <div className="space-y-1 text-xs">
                    <p className="font-mono font-bold text-[#F5BE7A]">
                      {wp.waypointId} ({wp.hotspotId})
                    </p>
                    <p className="text-white">{wp.name}</p>
                    <p className="text-[11px] text-[#BDB5B0]">
                      Alt: {wp.altitudeMeters} m · Leg: {wp.legDistanceMeters} m
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </>
        )}

        {/* Dashed nearest unflooded road access lines for stranded / at-risk detections */}
        {strandedResults.map((item) => {
          const det = detections.find((d) => d.id === item.detectionId);
          if (!det || !item.accessPoint) {
            return null;
          }
          return (
            <Polyline
              key={`access-${item.detectionId}`}
              positions={[
                [det.lat, det.lon],
                [item.accessPoint.lat, item.accessPoint.lon],
              ]}
              pathOptions={{
                color: item.status === 'possibly_stranded' ? '#EF4444' : '#F28A4B',
                weight: 2,
                dashArray: '5 5',
                opacity: 0.9,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-white">
                    Access Route for {item.detectionId}
                  </p>
                  <p className="text-[11px] text-[#BDB5B0]">
                    Nearest unflooded point: {item.accessPoint.roadName} (
                    {item.accessPoint.distanceMeters} m)
                  </p>
                  <p className="text-[10px] font-medium text-[#D99A54]">
                    sample roads · unverified
                  </p>
                </div>
              </Popup>
            </Polyline>
          );
        })}

        {/* Sample Hospitals & Shelters */}
        {facilities.map((fac) => (
          <Marker
            key={fac.id}
            position={[fac.lat, fac.lon]}
            icon={createBadgeIcon(
              fac.type === 'hospital' ? 'H' : 'S',
              fac.type === 'hospital' ? 'rgba(30, 64, 175, 0.9)' : 'rgba(22, 101, 52, 0.9)',
              '#FFFFFF',
            )}
          >
            <Popup>
              <div className="text-xs space-y-1">
                <p className="font-semibold text-white">{fac.name}</p>
                <p className="capitalize text-[11px] text-[#BDB5B0]">
                  Type: {fac.type} · <span className="text-[#D99A54]">{fac.sourceLabel}</span>
                </p>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Rescue Planner Assignment Corridors */}
        {assignments
          .filter((a) => a.assignedBoats + a.assignedMedicalTeams + a.assignedAmbulances > 0)
          .map((a) => (
            <Polyline
              key={`assign-${a.zoneId}`}
              positions={[
                [a.stagingLat, a.stagingLon],
                [a.targetLat, a.targetLon],
              ]}
              pathOptions={{
                color: '#48A999',
                weight: 3,
                opacity: 0.85,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-[#48A999]">
                    Rescue Assignment → {a.zoneId}
                  </p>
                  <p className="text-[11px] text-white">
                    Boats: {a.assignedBoats} · Med: {a.assignedMedicalTeams} · Amb:{' '}
                    {a.assignedAmbulances}
                  </p>
                  <p className="text-[10px] text-[#BDB5B0]">{a.explanation}</p>
                </div>
              </Popup>
            </Polyline>
          ))}

        {/* Projected camera ground footprint */}
        {footprintPolygon && (
          <Polygon
            positions={footprintPolygon}
            pathOptions={{
              color: '#F28A4B',
              weight: 1.5,
              dashArray: '6 4',
              fillColor: '#F28A4B',
              fillOpacity: 0.08,
            }}
          />
        )}

        {/* Drone telemetry position marker */}
        <Marker position={[telemetry.droneLat, telemetry.droneLon]} icon={droneIcon}>
          <Popup>
            <div className="space-y-1 text-xs">
              <p className="font-display font-semibold text-[#F28A4B]">
                Drone Telemetry Origin
              </p>
              <p className="text-[11px] text-[#BDB5B0]">
                Demo telemetry · Velachery, Chennai
              </p>
              <p className="font-mono text-[11px] text-white">
                {telemetry.droneLat.toFixed(5)}, {telemetry.droneLon.toFixed(5)} · Alt{' '}
                {telemetry.altitudeMeters}m
              </p>
            </div>
          </Popup>
        </Marker>

        {/* Georeferenced detection pins colored by Stranded Check */}
        {detections.map((record) => (
          <DetectionPin
            key={record.id}
            record={record}
            strandedInfo={strandedById.get(record.id) ?? null}
            isSelected={record.id === selectedDetectionId}
            onSelect={onSelectDetection}
          />
        ))}
      </MapContainer>

      {/* Map legend overlay */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-xl border border-[#F28A4B]/25 bg-[#090707]/88 px-3 py-1.5 text-[11px] text-[#E8DFD9] backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
          Possibly Stranded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F28A4B]" />
          At Risk (&le;50m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
          Safe
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-red-600/60 border border-red-400" />
          Sample Flood
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[#F5BE7A]" />
          Mission
        </span>
      </div>
    </div>
  );
}
