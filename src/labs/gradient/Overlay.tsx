import { VIEW, linePath, type Overlay as OverlayData, type Segment } from './geometry';

interface Props {
  overlay: OverlayData;
  /** Draw the two partial-derivative components and the direction u (full lab), or only the gradient (preview). */
  detailed: boolean;
}

/** A line with a light halo underneath, so it stays readable over any contour color. */
function Arrow({ segment, lineClass, headClass, halo = 6.5 }: { segment: Segment; lineClass: string; headClass: string; halo?: number }) {
  const d = linePath(segment.from, segment.to);
  return (
    <g>
      <path className="lab-gradient-halo" d={d} style={{ strokeWidth: halo }} />
      <path className={`lab-gradient-line ${lineClass}`} d={d} />
      {segment.head && <polygon className={headClass} points={segment.head} />}
    </g>
  );
}

/**
 * Arrows drawn over the ContourPlot: same viewBox and box, so a point of the plot and of the overlay coincide.
 * It is decoration for the plot (which carries the text alternative), hence aria-hidden.
 */
export default function Overlay({ overlay, detailed }: Props) {
  return (
    <svg className="lab-gradient-overlay" viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true" focusable="false" data-testid="lab-gradient-overlay">
      {overlay.tangent && (
        <path className="lab-gradient-line lab-gradient-tangent" d={linePath(overlay.tangent.from, overlay.tangent.to)} />
      )}
      {detailed && overlay.partialX && <Arrow segment={overlay.partialX} lineClass="lab-gradient-px" headClass="lab-gradient-px-head" halo={5} />}
      {detailed && overlay.partialY && <Arrow segment={overlay.partialY} lineClass="lab-gradient-py" headClass="lab-gradient-py-head" halo={6} />}
      {detailed && overlay.direction && <Arrow segment={overlay.direction} lineClass="lab-gradient-dir" headClass="lab-gradient-dir-head" halo={6} />}
      {overlay.gradient && <Arrow segment={overlay.gradient} lineClass="lab-gradient-grad" headClass="lab-gradient-grad-head" halo={7.5} />}
      {overlay.rightAngle && <path className="lab-gradient-line lab-gradient-square" d={overlay.rightAngle} />}
    </svg>
  );
}
