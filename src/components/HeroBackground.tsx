/**
 * src/components/HeroBackground.tsx
 * Pure CSS + SVG atmospheric background scene for the ResQVision Hero section.
 * Matches the lighting, composition, and visual language of the reference design while
 * adapting every element to flood disaster intelligence:
 * - Faint dotted world map with pulsing orange flood-hotspot dots
 * - Right-side glowing Earth inside a slowly rotating 8-segment data-layer ring
 * - Dual elliptical orbit light streaks with a travelling satellite
 * - 5 gently bobbing glass icon tiles (Drone, Affected People, Flood Zone, Rescue, Satellite)
 * - Bottom-left curved planet horizon with strong orange sunrise glow, partially submerged
 *   city skyline with water reflections, hovering scanning drone, flood-sensor tower, and rescue boat
 * - Bottom-right sweeping orange light streak
 */

import { useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
import { Waves, Users, LifeBuoy, Satellite, Plane } from 'lucide-react';
import { getEarthLayerSegments } from '../data/resqvisionData';

interface DotPoint {
  x: number;
  y: number;
  isHotspot?: boolean;
}

/**
 * Generates polar-to-cartesian coordinates for building the segmented Earth data-layer ring.
 */
function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/**
 * Builds an SVG donut-wedge path between innerRadius and outerRadius for each Earth ring layer.
 */
function buildRingWedge(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
): string {
  const p1 = polarToCartesian(cx, cy, outerRadius, endAngle);
  const p2 = polarToCartesian(cx, cy, outerRadius, startAngle);
  const p3 = polarToCartesian(cx, cy, innerRadius, startAngle);
  const p4 = polarToCartesian(cx, cy, innerRadius, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates an approximate dotted world map matrix using coarse continent bounding polygons.
 * Also marks major flood-prone regions (e.g. Mississippi, Amazon, Rhine, Niger Delta,
 * Indus/Ganges, Mekong, Yangtze) with pulsing copper-orange hotspots.
 */
function generateWorldMapDots(): DotPoint[] {
  // Coarse normalized continent masks in a 100x50 grid
  const regions: Array<[number, number, number, number]> = [
    // North America
    [10, 26, 8, 16],
    [14, 24, 16, 23],
    [18, 22, 23, 27],
    // South America
    [25, 34, 28, 36],
    [27, 33, 36, 44],
    // Europe
    [45, 56, 9, 17],
    // Africa
    [45, 58, 19, 30],
    [49, 57, 30, 39],
    // Middle East & Eurasia
    [56, 78, 9, 20],
    [62, 74, 20, 27],
    // East & Southeast Asia
    [74, 86, 14, 26],
    [77, 85, 27, 31],
    // Australia
    [80, 89, 34, 41],
  ];

  // Flood-prone coordinates on the 100x50 grid
  const hotspots = new Set([
    '21,21', // Mississippi Delta / Gulf
    '29,31', // Amazon Basin
    '49,14', // Central Europe / Rhine
    '49,25', // West Africa Niger Basin
    '67,23', // South Asia / Ganges-Brahmaputra
    '78,25', // Mekong Delta
    '81,19', // Yangtze River Basin
  ]);

  const points: DotPoint[] = [];
  const seen = new Set<string>();

  for (let gx = 8; gx <= 92; gx += 1.6) {
    for (let gy = 7; gy <= 45; gy += 1.6) {
      const rx = Math.round(gx);
      const ry = Math.round(gy);
      const inside = regions.some(
        ([minX, maxX, minY, maxY]) => gx >= minX && gx <= maxX && gy >= minY && gy <= maxY,
      );
      // Soft organic edge taper so continents do not look like rigid rectangles
      const edgeNoise = ((rx * 17 + ry * 31) % 7) > 0;
      if (inside && edgeNoise) {
        const key = `${rx},${ry}`;
        if (!seen.has(key)) {
          seen.add(key);
          points.push({
            x: gx * 14.4,
            y: gy * 16,
            isHotspot: hotspots.has(key),
          });
        }
      }
    }
  }

  return points;
}

/**
 * HeroBackground component: renders the full-bleed SVG/CSS atmospheric disaster-intelligence scene.
 */
export function HeroBackground() {
  const shouldReduceMotion = useReducedMotion();
  const worldDots = useMemo(() => generateWorldMapDots(), []);
  const earthSegments = useMemo(() => getEarthLayerSegments(), []);

  const ringCenter = 200;
  const stepAngle = 360 / earthSegments.length;
  const gapAngle = 3.5;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Ambient copper & dark-brown radial glows matching reference lighting */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 82%, rgba(242, 138, 75, 0.34) 0%, rgba(168, 72, 24, 0.16) 24%, rgba(9, 7, 7, 0) 54%), radial-gradient(circle at 77% 46%, rgba(217, 154, 84, 0.22) 0%, rgba(110, 52, 22, 0.1) 28%, rgba(9, 7, 7, 0) 56%)',
        }}
      />

      {/* Faint dotted world map with pulsing orange dots on flood-prone regions */}
      <svg
        viewBox="0 0 1440 820"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-75"
      >
        <defs>
          <radialGradient id="hotspotGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F28A4B" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#F28A4B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#F28A4B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {worldDots.map((dot, idx) =>
          dot.isHotspot ? (
            <g key={`hs-${idx}`}>
              <circle
                cx={dot.x}
                cy={dot.y}
                r="14"
                fill="url(#hotspotGlow)"
                className={shouldReduceMotion ? '' : 'animate-resq-hotspot'}
                style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
              />
              <circle cx={dot.x} cy={dot.y} r="2.6" fill="#F28A4B" />
            </g>
          ) : (
            <circle
              key={`dot-${idx}`}
              cx={dot.x}
              cy={dot.y}
              r="1.35"
              fill="#7A5A46"
              opacity="0.38"
            />
          ),
        )}
      </svg>

      {/* RIGHT: Glowing Earth inside slowly rotating 8-layer segmented ring + orbits + floating tiles */}
      <div className="absolute right-[-110px] top-[18%] sm:right-[-40px] md:right-[2%] lg:right-[4%] lg:top-[16%] h-[340px] w-[340px] sm:h-[400px] sm:w-[400px] lg:h-[430px] lg:w-[430px] opacity-40 sm:opacity-65 lg:opacity-95">
        <svg viewBox="0 0 400 400" className="h-full w-full overflow-visible">
          <defs>
            {/* Warm copper atmospheric halo behind Earth */}
            <radialGradient id="earthHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F28A4B" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#D99A54" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#090707" stopOpacity="0" />
            </radialGradient>

            {/* Earth sphere shading */}
            <radialGradient id="earthSphere" cx="38%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#493125" />
              <stop offset="58%" stopColor="#21140E" />
              <stop offset="100%" stopColor="#0C0705" />
            </radialGradient>

            {/* Orbit streak gradient */}
            <linearGradient id="orbitStreak" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F28A4B" stopOpacity="0" />
              <stop offset="38%" stopColor="#F28A4B" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#FFE1BF" stopOpacity="0.95" />
              <stop offset="75%" stopColor="#D99A54" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F28A4B" stopOpacity="0" />
            </linearGradient>

            <clipPath id="earthClip">
              <circle cx="200" cy="200" r="66" />
            </clipPath>
          </defs>

          {/* Soft ambient halo */}
          <circle cx="200" cy="200" r="170" fill="url(#earthHalo)" />

          {/* Slowly rotating 8-segment data-layer ring */}
          <g className={shouldReduceMotion ? '' : 'animate-resq-spin-slow'}>
            {earthSegments.map((seg, idx) => {
              const start = idx * stepAngle + gapAngle / 2;
              const end = (idx + 1) * stepAngle - gapAngle / 2;
              const mid = (start + end) / 2;
              const labelPos = polarToCartesian(ringCenter, ringCenter, 120, mid);

              return (
                <g key={seg.label}>
                  <path
                    d={buildRingWedge(ringCenter, ringCenter, 92, 148, start, end)}
                    fill={seg.color}
                    opacity="0.88"
                    stroke="#090707"
                    strokeWidth="1.2"
                  />
                  {/* Subtle layer name oriented tangentially inside each colored segment */}
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    fill="#FFF7EF"
                    fontSize="8.5"
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                    opacity="0.9"
                    transform={`rotate(${mid > 90 && mid < 270 ? mid + 180 : mid}, ${labelPos.x}, ${labelPos.y})`}
                    style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', letterSpacing: '0.04em' }}
                  >
                    {seg.label.toUpperCase()}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Glowing Earth globe inside the ring */}
          <circle
            cx="200"
            cy="200"
            r="68"
            fill="none"
            stroke="rgba(255, 206, 160, 0.55)"
            strokeWidth="2.2"
          />
          <circle cx="200" cy="200" r="66" fill="url(#earthSphere)" />

          {/* Stylized glowing continent silhouettes inside Earth sphere */}
          <g clipPath="url(#earthClip)" opacity="0.82">
            {/* Americas */}
            <path
              d="M150 156 C158 148, 173 152, 176 165 C179 175, 166 184, 173 196 C181 206, 189 216, 182 234 C175 247, 166 244, 164 230 C161 215, 152 204, 153 190 C154 178, 144 166, 150 156 Z"
              fill="#EAD3C1"
            />
            {/* Europe / Africa */}
            <path
              d="M196 152 C208 146, 224 150, 228 162 C222 170, 212 172, 205 178 C218 184, 232 194, 229 212 C226 229, 214 244, 206 240 C199 235, 198 214, 193 200 C189 188, 194 168, 196 152 Z"
              fill="#F3DEC9"
            />
            {/* Asia / Indo-Pacific */}
            <path
              d="M229 160 C244 156, 260 166, 258 184 C255 198, 242 202, 236 196 C230 188, 224 172, 229 160 Z"
              fill="#DFC1AA"
            />
            <circle cx="249" cy="218" r="10" fill="#DFC1AA" />
            {/* Warm rim illumination on lower-left limb */}
            <circle
              cx="178"
              cy="225"
              r="58"
              fill="none"
              stroke="rgba(242, 138, 75, 0.45)"
              strokeWidth="10"
              opacity="0.45"
            />
          </g>

          {/* Orbit light streak #1 + Travelling Satellite */}
          <g transform="rotate(-24 200 200)">
            <ellipse
              cx="200"
              cy="200"
              rx="188"
              ry="72"
              fill="none"
              stroke="url(#orbitStreak)"
              strokeWidth="1.6"
              opacity="0.85"
            />
            {/* Travelling satellite along Orbit #1 */}
            <g>
              {!shouldReduceMotion && (
                <animateMotion
                  dur="14s"
                  repeatCount="indefinite"
                  path="M 12 200 A 188 72 0 1 1 388 200 A 188 72 0 1 1 12 200"
                />
              )}
              <g transform={shouldReduceMotion ? 'translate(340, 148)' : ''}>
                {/* Satellite solar panels + body */}
                <rect x="-12" y="-3" width="7" height="6" rx="1" fill="#F28A4B" stroke="#FFE3C8" strokeWidth="0.6" />
                <rect x="5" y="-3" width="7" height="6" rx="1" fill="#F28A4B" stroke="#FFE3C8" strokeWidth="0.6" />
                <rect x="-3.5" y="-4" width="7" height="8" rx="1.5" fill="#FFF3E6" />
                <circle cx="0" cy="0" r="9" fill="rgba(242, 138, 75, 0.25)" />
              </g>
            </g>
          </g>

          {/* Orbit light streak #2 */}
          <g transform="rotate(28 200 200)">
            <ellipse
              cx="200"
              cy="200"
              rx="178"
              ry="60"
              fill="none"
              stroke="url(#orbitStreak)"
              strokeWidth="1.3"
              opacity="0.65"
            />
          </g>
        </svg>

        {/* 5 Floating glass icon tiles gently bobbing around the ring */}
        <div
          className={`hidden sm:flex flex-col items-center justify-center absolute -top-2 left-4 h-16 w-16 rounded-2xl resq-glass-card ${
            shouldReduceMotion ? '' : 'animate-resq-bob-1'
          }`}
        >
          <Users className="h-6 w-6 text-[#F5E6DA]" />
          <span className="mt-1 text-[9px] font-medium tracking-wide text-[#BDB5B0]">People</span>
        </div>

        <div
          className={`hidden sm:flex flex-col items-center justify-center absolute top-2 right-2 h-16 w-16 rounded-2xl resq-glass-card ${
            shouldReduceMotion ? '' : 'animate-resq-bob-2'
          }`}
        >
          <Satellite className="h-6 w-6 text-[#F28A4B]" />
          <span className="mt-1 text-[9px] font-medium tracking-wide text-[#BDB5B0]">Satellite</span>
        </div>

        <div
          className={`hidden sm:flex flex-col items-center justify-center absolute bottom-3 left-6 h-16 w-16 rounded-2xl resq-glass-card ${
            shouldReduceMotion ? '' : 'animate-resq-bob-3'
          }`}
        >
          <Waves className="h-6 w-6 text-[#D99A54]" />
          <span className="mt-1 text-[9px] font-medium tracking-wide text-[#BDB5B0]">Flood Zone</span>
        </div>

        <div
          className={`hidden sm:flex flex-col items-center justify-center absolute bottom-5 right-4 h-16 w-16 rounded-2xl resq-glass-card ${
            shouldReduceMotion ? '' : 'animate-resq-bob-1'
          }`}
        >
          <LifeBuoy className="h-6 w-6 text-[#F5E6DA]" />
          <span className="mt-1 text-[9px] font-medium tracking-wide text-[#BDB5B0]">Rescue</span>
        </div>

        <div
          className={`hidden lg:flex flex-col items-center justify-center absolute top-1/2 -left-10 -translate-y-1/2 h-14 w-14 rounded-2xl resq-glass-card ${
            shouldReduceMotion ? '' : 'animate-resq-bob-2'
          }`}
        >
          <Plane className="h-5 w-5 text-[#F28A4B]" />
          <span className="mt-0.5 text-[9px] font-medium tracking-wide text-[#BDB5B0]">Drone</span>
        </div>
      </div>

      {/* BOTTOM-LEFT: Curved planet horizon + sunrise glow + partially submerged city skyline + drone + sensor tower + rescue boat */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMinYMax slice"
        className="absolute bottom-0 left-0 h-[310px] sm:h-[360px] lg:h-[410px] w-full"
      >
        <defs>
          {/* Strong orange sunrise horizon glow */}
          <radialGradient id="horizonSunrise" cx="20%" cy="76%" r="48%">
            <stop offset="0%" stopColor="#FFD29D" stopOpacity="0.9" />
            <stop offset="22%" stopColor="#F28A4B" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#8C3914" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#090707" stopOpacity="0" />
          </radialGradient>

          {/* Drone scanning light cone */}
          <linearGradient id="droneScanCone" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#F28A4B" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#F28A4B" stopOpacity="0" />
          </linearGradient>

          {/* Bottom-right sweeping orange light streak */}
          <linearGradient id="bottomRightStreak" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F28A4B" stopOpacity="0" />
            <stop offset="45%" stopColor="#F28A4B" stopOpacity="0.85" />
            <stop offset="70%" stopColor="#FFE1BF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#D99A54" stopOpacity="0" />
          </linearGradient>

          {/* Floodwater surface gradient */}
          <linearGradient id="floodWater" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B1A0D" stopOpacity="0.95" />
            <stop offset="24%" stopColor="#6D3217" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#1B0D08" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#090707" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Strong orange sunrise glow behind skyline */}
        <ellipse cx="260" cy="300" rx="520" ry="230" fill="url(#horizonSunrise)" />

        {/* Curved planet horizon arc */}
        <path
          d="M -40 278 Q 280 220 820 355 L 820 420 L -40 420 Z"
          fill="#120A07"
          stroke="rgba(242, 138, 75, 0.5)"
          strokeWidth="1.5"
        />

        {/* Flood-sensor tower on the far-left elevated bank */}
        <g transform="translate(88, 178)">
          <line x1="12" y1="0" x2="6" y2="88" stroke="#2D1A12" strokeWidth="3" />
          <line x1="12" y1="0" x2="18" y2="88" stroke="#2D1A12" strokeWidth="3" />
          <line x1="7" y1="30" x2="17" y2="30" stroke="#4D2C1D" strokeWidth="2" />
          <line x1="5" y1="56" x2="19" y2="56" stroke="#4D2C1D" strokeWidth="2" />
          {/* Sensor dish + beacon */}
          <circle cx="12" cy="0" r="4.5" fill="#F28A4B" />
          <circle cx="12" cy="0" r="10" fill="rgba(242, 138, 75, 0.35)" />
        </g>

        {/* City skyline partly submerged in floodwater */}
        <g fill="#190E0A" stroke="rgba(242, 138, 75, 0.28)" strokeWidth="0.8">
          <rect x="138" y="216" width="24" height="72" rx="1" />
          <rect x="168" y="190" width="30" height="98" rx="1" />
          <rect x="206" y="168" width="28" height="120" rx="1" />
          <rect x="242" y="182" width="34" height="106" rx="1" />
          <rect x="284" y="205" width="24" height="83" rx="1" />
          <rect x="316" y="194" width="26" height="94" rx="1" />
          <rect x="350" y="220" width="22" height="68" rx="1" />
        </g>

        {/* Subtle warm lit windows on upper dry floors of submerged buildings */}
        <g fill="#F28A4B" opacity="0.65">
          <rect x="174" y="200" width="4" height="5" />
          <rect x="182" y="200" width="4" height="5" />
          <rect x="214" y="180" width="4" height="6" />
          <rect x="222" y="180" width="4" height="6" />
          <rect x="214" y="194" width="4" height="6" />
          <rect x="252" y="196" width="5" height="6" />
          <rect x="262" y="196" width="5" height="6" />
          <rect x="323" y="206" width="4" height="5" />
        </g>

        {/* Floodwater plane submerging the lower third of the city skyline */}
        <path
          d="M -20 264 Q 240 245 640 318 L 640 420 L -20 420 Z"
          fill="url(#floodWater)"
          opacity="0.92"
        />

        {/* Inverted water reflections under the skyline */}
        <g opacity="0.28" className={shouldReduceMotion ? '' : 'animate-resq-shimmer'}>
          <rect x="142" y="274" width="16" height="32" fill="#F28A4B" />
          <rect x="172" y="272" width="22" height="44" fill="#D99A54" />
          <rect x="210" y="270" width="20" height="54" fill="#F28A4B" />
          <rect x="246" y="274" width="24" height="46" fill="#D99A54" />
          <rect x="319" y="280" width="18" height="34" fill="#F28A4B" />
          {/* Water ripple highlight lines */}
          <line x1="90" y1="274" x2="310" y2="274" stroke="#F28A4B" strokeWidth="1" />
          <line x1="130" y1="286" x2="375" y2="290" stroke="#D99A54" strokeWidth="0.9" />
          <line x1="175" y1="300" x2="410" y2="305" stroke="#F28A4B" strokeWidth="0.8" />
        </g>

        {/* Hovering drone with scanning light cone over the flooded skyline */}
        <g
          transform="translate(268, 126)"
          className={shouldReduceMotion ? '' : 'animate-resq-drone'}
        >
          {/* Scanning light cone reaching down to the submerged buildings */}
          <polygon points="0,8 -42,132 42,132" fill="url(#droneScanCone)" />
          {/* Drone arms, rotors, and body */}
          <line x1="-18" y1="0" x2="18" y2="0" stroke="#F5D5B8" strokeWidth="2" />
          <ellipse cx="-18" cy="-3" rx="8" ry="1.8" fill="#F28A4B" opacity="0.85" />
          <ellipse cx="18" cy="-3" rx="8" ry="1.8" fill="#F28A4B" opacity="0.85" />
          <rect x="-8" y="-3" width="16" height="6" rx="3" fill="#2A1710" stroke="#F28A4B" strokeWidth="1.2" />
          <circle cx="0" cy="4" r="2.2" fill="#FFE0BC" />
        </g>

        {/* Small rescue boat navigating the floodwater */}
        <g transform="translate(382, 294)">
          <path d="M 0 6 L 34 6 L 28 13 L 5 13 Z" fill="#F28A4B" stroke="#FFE3C8" strokeWidth="0.8" />
          <rect x="11" y="1" width="10" height="5" rx="1.5" fill="#FFF3E6" />
          {/* Wake lines behind boat */}
          <line x1="-22" y1="12" x2="2" y2="12" stroke="#F28A4B" strokeWidth="1.1" opacity="0.7" />
          <line x1="-14" y1="16" x2="12" y2="16" stroke="#D99A54" strokeWidth="0.8" opacity="0.5" />
        </g>

        {/* Sweeping orange light streak from bottom-right */}
        <path
          d="M 880 398 Q 1160 356 1420 262"
          fill="none"
          stroke="url(#bottomRightStreak)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 960 404 Q 1200 368 1435 284"
          fill="none"
          stroke="url(#bottomRightStreak)"
          strokeWidth="8"
          opacity="0.22"
          strokeLinecap="round"
        />
      </svg>

      {/* Subtle radial readability scrim behind centered hero text */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 48% 45%, rgba(9, 7, 7, 0.56) 0%, rgba(9, 7, 7, 0.25) 42%, rgba(9, 7, 7, 0) 70%)',
        }}
      />
    </div>
  );
}
