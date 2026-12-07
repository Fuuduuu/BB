import { useState } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import {
  Button,
  screenToSceneVector,
  useMarkLabelPlacement,
  useSceneTransform,
  useSessionStore,
  useViewStore,
} from '@pcbk/ui';
import { probePosition, type ProbeView } from './beep-probe-position';
import type { ProbePad } from './beep-store';
import { resolveContact } from './contacts';
import type { GroundCandidate } from './ground-candidates';
import { measureEt as text } from './i18n/et';
import { useMeasureStore } from './measure-store';
import { PICK_REF_TOOL_ID } from './PickRefTool';

function label(contact: NonNullable<ReturnType<typeof resolveContact>>): string {
  return `${contact.component.ref}.${contact.pin.id}`;
}

function GroundRow({
  ground: { label, recommended, alternatives },
  onChoose,
}: {
  ground: GroundCandidate;
  onChoose(pin: MeasuredPin): void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="pcbk-measure-actions" role="group" aria-label={label}>
      <Button onClick={() => onChoose(recommended.pin)}>
        {label} · {recommended.label}
      </Button>
      {alternatives.length > 0 && (
        <Button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {text.otherGroundPin}
        </Button>
      )}
      {expanded &&
        alternatives.map((option) => (
          <Button
            key={option.pin.uid}
            onClick={() => {
              onChoose(option.pin);
              setExpanded(false);
            }}
          >
            {option.label}
          </Button>
        ))}
    </div>
  );
}

export function ProbeRows({
  snapshot,
  at,
  blackProbe,
  suggestions,
  grounds,
}: {
  snapshot: Snapshot;
  at: MeasuredPin;
  blackProbe: MeasuredPin | null;
  suggestions: MeasuredPin[];
  grounds: readonly GroundCandidate[];
}) {
  const picking = useSessionStore((state) => state.toolId === PICK_REF_TOOL_ID);
  const isSchematic = useViewStore((state) => state.activeView === 'schematic');
  const setBlackProbe = useMeasureStore((state) => state.setBlackProbe);
  const atContact = resolveContact(snapshot, at);
  const refContact = blackProbe && resolveContact(snapshot, blackProbe);
  const pickingHint = isSchematic ? text.pickingBlackSchematic : text.pickingBlack;
  return (
    <div className="pcbk-probe-rows">
      <div className="pcbk-probe-row" role="group" aria-label={text.redProbe}>
        <div className="pcbk-probe-label">
          <span className="pcbk-probe-dot pcbk-probe-dot--red" aria-hidden="true" />
          <span>
            {text.redProbe} ·{' '}
            <span className="bb-mono">{atContact ? label(atContact) : text.missingContact}</span>
          </span>
        </div>
        {atContact?.pin.name && <span className="bb-field__hint">{atContact.pin.name}</span>}
      </div>
      <div
        className="pcbk-probe-row"
        role="group"
        aria-label={text.blackProbe}
        data-picking={picking}
      >
        <div className="pcbk-probe-label">
          <span className="pcbk-probe-dot pcbk-probe-dot--black" aria-hidden="true" />
          <span>
            {text.blackProbe} ·{' '}
            <span className="bb-mono">
              {picking
                ? pickingHint
                : refContact
                  ? label(refContact)
                  : blackProbe
                    ? text.missingContact
                    : text.unset}
            </span>
          </span>
        </div>
        {!picking && refContact?.pin.name && (
          <span className="bb-field__hint">{refContact.pin.name}</span>
        )}
        <div className="pcbk-measure-actions">
          <Button onClick={() => useSessionStore.getState().setToolId(PICK_REF_TOOL_ID)}>
            {text.pickBlack}
          </Button>
          <Button disabled={!blackProbe} onClick={() => setBlackProbe(null)}>
            {text.clearRef}
          </Button>
          {suggestions.map((suggestion) => {
            const contact = resolveContact(snapshot, suggestion);
            return contact ? (
              <Button key={suggestion.uid} onClick={() => setBlackProbe(suggestion)}>
                {label(contact)}
              </Button>
            ) : null;
          })}
        </div>
        {grounds.map((ground) => (
          <GroundRow key={ground.key} ground={ground} onChoose={setBlackProbe} />
        ))}
      </div>
    </div>
  );
}

const probeColors = {
  red: { ring: '#ff5a4a', outline: '#0d0f0e', badge: '#d4372a', border: 'none' },
  black: { ring: '#0d0f0e', outline: '#f4f3ed', badge: '#0d0f0e', border: '#f4f3ed' },
} as const;

function ProbeRing({
  position,
  color,
  uid,
  view,
  zoom,
}: {
  position: NonNullable<ReturnType<typeof probePosition>>;
  color: keyof typeof probeColors;
  uid: string;
  view: ProbeView;
  zoom: number;
}) {
  const { at, radius, ref } = position;
  const { ring, outline, badge, border } = probeColors[color];
  const label = text.probeMark[color](ref);
  const sceneTransform = useSceneTransform();
  const markerRadius = radius + (color === 'red' ? 3 : 6) / zoom;
  const x = screenToSceneVector(sceneTransform, { x: 1, y: 0 });
  const y = screenToSceneVector(sceneTransform, { x: 0, y: 1 });
  const badgeWidth = Array.from(label).length * 7.25 + 12;
  const badgeStroke = border === 'none' ? 0 : 1;
  const markerEdge = markerRadius + 2.5 / zoom;
  const placement = useMarkLabelPlacement(
    view === 'board'
      ? {
          key: `${color}:${uid}`,
          kind: color,
          anchor: { center: at, half: { x: markerEdge, y: markerEdge } },
          shape: 'circle',
          sizePx: { x: badgeWidth + badgeStroke, y: 19 + badgeStroke },
          zoom,
        }
      : null,
  );
  const origin = placement?.at ?? at;
  const labelOffset = screenToSceneVector(
    sceneTransform,
    placement
      ? { x: badgeStroke / (2 * zoom), y: (13 + badgeStroke / 2) / zoom }
      : { x: markerRadius + 5 / zoom, y: (color === 'red' ? -5 : 12) / zoom },
  );
  const labelTransform = `matrix(${x.x} ${x.y} ${y.x} ${y.y} ${origin.x + labelOffset.x} ${origin.y + labelOffset.y})`;
  const circle = {
    cx: at.x,
    cy: at.y,
    r: markerRadius,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke',
  };
  return (
    <g data-probe-mark={color} pointerEvents="none">
      <circle {...circle} stroke={outline} strokeWidth={5} />
      <circle {...circle} stroke={ring} strokeWidth={3} />
      {placement?.leader && (
        <line
          data-marker-leader={color}
          x1={placement.leader.from.x}
          y1={placement.leader.from.y}
          x2={placement.leader.to.x}
          y2={placement.leader.to.y}
          stroke={ring}
          strokeWidth={1}
          strokeDasharray={placement.leader.dash}
          vectorEffect="non-scaling-stroke"
        />
      )}
      <g transform={labelTransform}>
        <rect
          data-marker-label={color}
          x={0}
          y={-13 / zoom}
          width={badgeWidth / zoom}
          height={19 / zoom}
          rx={3 / zoom}
          fill={badge}
          stroke={border}
          strokeWidth={1 / zoom}
        />
        <text x={6 / zoom} y={0} fill="#ffffff" fontSize={12 / zoom} fontFamily="monospace">
          {label}
        </text>
      </g>
    </g>
  );
}

export function ProbeMarks({
  snapshot,
  at,
  reference,
  atPad = null,
  refPad = null,
  view,
  zoom,
}: {
  snapshot: Snapshot;
  at: MeasuredPin | null;
  reference: MeasuredPin | null;
  atPad?: ProbePad | null;
  refPad?: ProbePad | null;
  view: ProbeView;
  zoom: number;
}) {
  const black = probePosition(snapshot, reference, refPad, view);
  const red = probePosition(snapshot, at, atPad, view);
  return (
    <>
      {black && reference && (
        <ProbeRing position={black} color="black" uid={reference.uid} view={view} zoom={zoom} />
      )}
      {red && at && <ProbeRing position={red} color="red" uid={at.uid} view={view} zoom={zoom} />}
    </>
  );
}
