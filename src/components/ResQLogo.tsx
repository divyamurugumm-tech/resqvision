/**
 * src/components/ResQLogo.tsx
 * Renders the circular multicolour segmented ring SVG logo paired with the RESQVISION wordmark.
 * Matches the segmented ring visual identity from the reference design.
 */

import { getEarthLayerSegments } from '../data/resqvisionData';

interface ResQLogoProps {
  size?: number;
  showWordmark?: boolean;
}

/**
 * Helper function that converts polar coordinates (angle + radius) into SVG x/y coordinates
 * so we can draw crisp, evenly spaced arc segments around the logo ring.
 */
function polarToCartesian(cx: number, cy: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

/**
 * Builds an SVG arc path string for a single ring wedge between startAngle and endAngle.
 */
function createRingSegmentPath(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
) {
  const outerStart = polarToCartesian(cx, cy, outerRadius, endAngle);
  const outerEnd = polarToCartesian(cx, cy, outerRadius, startAngle);
  const innerStart = polarToCartesian(cx, cy, innerRadius, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerRadius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    'M',
    outerStart.x,
    outerStart.y,
    'A',
    outerRadius,
    outerRadius,
    0,
    largeArcFlag,
    0,
    outerEnd.x,
    outerEnd.y,
    'L',
    innerEnd.x,
    innerEnd.y,
    'A',
    innerRadius,
    innerRadius,
    0,
    largeArcFlag,
    1,
    innerStart.x,
    innerStart.y,
    'Z',
  ].join(' ');
}

/**
 * ResQLogo component: renders the 8-segment multicolour ring SVG and optional wordmark.
 */
export function ResQLogo({ size = 34, showWordmark = true }: ResQLogoProps) {
  const segments = getEarthLayerSegments();
  const totalSegments = segments.length;
  const gapDegrees = 5;
  const stepDegrees = 360 / totalSegments;

  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Subtle inner glow behind the segmented ring */}
        <circle cx="20" cy="20" r="10" fill="rgba(242, 138, 75, 0.14)" />
        {segments.map((segment, index) => {
          const start = index * stepDegrees + gapDegrees / 2;
          const end = (index + 1) * stepDegrees - gapDegrees / 2;
          return (
            <path
              key={segment.label}
              d={createRingSegmentPath(20, 20, 10.5, 18.5, start, end)}
              fill={segment.color}
            />
          );
        })}
        {/* Clean dark core inside the ring */}
        <circle cx="20" cy="20" r="7.5" fill="#090707" stroke="rgba(242,138,75,0.4)" strokeWidth="0.9" />
      </svg>

      {showWordmark && (
        <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
          RESQVISION
        </span>
      )}
    </span>
  );
}
