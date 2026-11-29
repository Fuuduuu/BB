import { useSessionStore } from '@pcbk/ui';
import { connectionsEt } from './i18n/et';
import { useWireStore, WIRE_TOOL_ID } from './wire-store';

export function WireOverlay() {
  const preview = useWireStore((state) => state.preview);
  if (!preview) return null;
  const { points, target, zoom } = preview;
  return (
    <g data-wire-preview="" pointerEvents="none" aria-hidden="true">
      <polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {target && (
        <circle
          cx={target.x}
          cy={target.y}
          r={4 / zoom}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </g>
  );
}

export function WireHint() {
  const active = useSessionStore((state) => state.toolId === WIRE_TOOL_ID);
  const failed = useWireStore((state) => state.failed);
  return active && failed ? <span role="status">{connectionsEt.wireFailed}</span> : null;
}
