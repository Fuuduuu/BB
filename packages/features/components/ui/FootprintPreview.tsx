import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentKind, Vec2 } from '@pcbk/domain';
import {
  bodyLocalMarks,
  bodyLocalOutline,
  footprintBodyMarks,
  footprintBodyShape,
  footprintGeometry,
  type BodyMark,
  type FootprintGeom,
  type PadGeom,
} from '@pcbk/domain/footprints';
import { COMPONENT_LIBRARY } from '../contract';
import { placementEt } from './i18n/et';
import { libraryMark } from './library-marks';
import { markPath } from './mark-path';

const outlineStyle = { vectorEffect: 'non-scaling-stroke' } as const;
const padStyle = {
  ...outlineStyle,
  fill: 'var(--pad)',
  stroke: 'var(--pad-edge)',
  strokeWidth: 0.8,
};
const numberStyle = { fontFamily: 'var(--f-mono)', fontWeight: 500, textAnchor: 'middle' } as const;

function pinNumber({ w, h, x, y, through }: PadGeom) {
  const size = 0.55 * Math.min(w, h);
  return { size, x, y: through ? y + h / 2 + size * 0.75 : y };
}

function previewViewBox(
  geometry: FootprintGeom,
  marks: BodyMark[],
  minSpan: number,
  numbers: boolean,
) {
  const { pads, body } = geometry;
  const bounds = pads.flatMap((pad) => {
    const { x, y, w, h } = pad;
    const points = [
      { x: x - w / 2, y: y - h / 2 },
      { x: x + w / 2, y: y + h / 2 },
    ];
    if (numbers && pad.through) {
      const label = pinNumber(pad);
      points.push({ x, y: label.y + label.size / 2 });
    }
    return points;
  });
  if (body.w > 0 && body.h > 0) {
    bounds.push({ x: -body.w / 2, y: -body.h / 2 }, { x: body.w / 2, y: body.h / 2 });
  }
  for (const { lines } of marks) for (const line of lines) bounds.push(...line);
  if (!bounds.length) bounds.push({ x: 0, y: 0 });

  const minX = Math.min(...bounds.map(({ x }) => x));
  const maxX = Math.max(...bounds.map(({ x }) => x));
  const minY = Math.min(...bounds.map(({ y }) => y));
  const maxY = Math.max(...bounds.map(({ y }) => y));
  const contentWidth = maxX - minX;
  const contentHeight = maxY - minY;
  const width = Math.max(minSpan, contentWidth + 2 * Math.max(contentWidth * 0.1, 0.5));
  const height = Math.max(minSpan, contentHeight + 2 * Math.max(contentHeight * 0.1, 0.5));
  return {
    width,
    height,
    value: `${(minX + maxX - width) / 2} ${(minY + maxY - height) / 2} ${width} ${height}`,
  };
}

function previewPad(footprint: string, pad: PadGeom) {
  const { id, x, y, w, h, through, shape } = pad;
  const short = Math.min(w, h);
  const square = through && id === '1' && footprint !== 'point';
  const radius = square ? short * 0.06 : through && shape === 'oval' ? short / 2 : short / 4;
  return (
    <Fragment key={id}>
      {shape === 'circle' && !square ? (
        <circle data-pad={id} cx={x} cy={y} r={w / 2} {...padStyle} />
      ) : (
        <rect
          data-pad={id}
          x={x - w / 2}
          y={y - h / 2}
          width={w}
          height={h}
          rx={radius}
          {...padStyle}
        />
      )}
      {through && (
        <circle
          data-drill={id}
          cx={x}
          cy={y}
          r={short * 0.2}
          fill="var(--drill)"
          {...outlineStyle}
        />
      )}
    </Fragment>
  );
}

function chamfer(outline: readonly Readonly<Vec2>[], pin1: Vec2, cut: number) {
  const distance = ({ x, y }: Vec2) => (x - pin1.x) ** 2 + (y - pin1.y) ** 2;
  const corner = outline.reduce(
    (nearest, point, index) => (distance(point) < distance(outline[nearest]!) ? index : nearest),
    0,
  );
  const toward = (from: Vec2, to: Vec2) => ({
    x: from.x + Math.sign(to.x - from.x) * cut,
    y: from.y + Math.sign(to.y - from.y) * cut,
  });
  return outline.flatMap((point, index) =>
    corner === index
      ? [
          toward(point, outline.at(index - 1)!),
          toward(point, outline[(index + 1) % outline.length]!),
        ]
      : [point],
  );
}

function previewBody(footprint: string, body: FootprintGeom['body']) {
  if (body.w <= 0 || body.h <= 0) return null;
  const spec = footprintBodyShape(footprint);
  const style = {
    ...outlineStyle,
    'data-body': '',
    fill: 'var(--body)',
    fillOpacity: 0.07,
    stroke: 'var(--body)',
    strokeWidth: 1.3,
    strokeLinejoin: 'round' as const,
  };
  if (spec.shape === 'rect' && !body.pin1) {
    return <rect x={-body.w / 2} y={-body.h / 2} width={body.w} height={body.h} {...style} />;
  }
  const outline = bodyLocalOutline(body, spec);
  const points =
    spec.shape === 'rect' && body.pin1
      ? chamfer(outline, body.pin1, Math.min(body.w, body.h) * 0.1)
      : outline;
  return (
    <polygon
      data-body-shape={spec.shape}
      points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
      {...style}
    />
  );
}

function previewMarks(footprint: string, geometry: FootprintGeom) {
  const specs = footprintBodyMarks(footprint);
  const marks = bodyLocalMarks(geometry, footprintBodyShape(footprint), specs);
  const plus = specs.find((spec) => spec.kind === 'plus');
  const anode = plus && geometry.pads.find(({ name }) => name === plus.pin);
  if (!anode) return marks;

  const axis = Math.abs(anode.x) >= Math.abs(anode.y) ? 'x' : 'y';
  const side = Math.sign(anode[axis]);
  const bodyEdge = (axis === 'x' ? geometry.body.w : geometry.body.h) / 2;
  return marks.map((mark) => {
    if (mark.kind !== 'plus') return mark;
    const nearest = Math.min(...mark.lines.flat().map((point) => point[axis] * side));
    const offset = side * (bodyEdge + 0.25 - nearest);
    const lines = mark.lines.map((line) =>
      line.map((point) => ({ ...point, [axis]: point[axis] + offset })),
    );
    return { ...mark, lines };
  });
}

function previewType(footprint: string, body: FootprintGeom['body'], kind?: ComponentKind) {
  const mark = libraryMark(kind, footprint, body);
  if (!mark) return null;
  const style = {
    ...outlineStyle,
    fill: 'none',
    stroke: 'var(--body)',
    strokeWidth: 1.2,
    strokeLinecap: 'round' as const,
  };
  switch (mark.kind) {
    case 'text':
      return (
        <text
          data-library-mark=""
          x={0}
          y={0}
          fontSize={mark.size}
          fill="var(--body)"
          dominantBaseline="central"
          {...numberStyle}
        >
          {mark.text}
        </text>
      );
    case 'plates':
      return (
        <g data-library-mark="">
          <line x1={-mark.gap} x2={-mark.gap} y1={-mark.height} y2={mark.height} {...style} />
          <line x1={mark.gap} x2={mark.gap} y1={-mark.height} y2={mark.height} {...style} />
        </g>
      );
    case 'path':
      return (
        <g data-library-mark="">
          <path d={mark.d} {...style} />
        </g>
      );
  }
}

function drawing(
  footprint: string,
  geometry: FootprintGeom,
  marks: BodyMark[],
  kind?: ComponentKind,
) {
  const { body, pads } = geometry;
  return (
    <>
      {pads.map((pad) => previewPad(footprint, pad))}
      {previewBody(footprint, body)}
      {marks.map((mark, index) => (
        <path
          {...outlineStyle}
          key={`${mark.kind}:${index}`}
          data-mark={mark.kind}
          d={markPath(mark)}
          fill={mark.filled ? 'var(--body)' : 'none'}
          fillOpacity={mark.filled ? 0.35 : undefined}
          stroke={mark.filled ? undefined : 'var(--body)'}
          strokeWidth={mark.filled ? undefined : 1.2}
          strokeLinecap={mark.filled ? undefined : 'round'}
        />
      ))}
      {body.w > 0 && body.h > 0 && body.pin1 && (
        <circle
          {...outlineStyle}
          data-pin1="true"
          cx={body.pin1.x}
          cy={body.pin1.y}
          r={0.25}
          fill="var(--body)"
        />
      )}
      {previewType(footprint, body, kind)}
    </>
  );
}

function silhouette(footprint: string, geometry: FootprintGeom, kind: ComponentKind) {
  const marks = previewMarks(footprint, geometry);
  return (
    <svg
      width={44}
      height={30}
      viewBox={previewViewBox(geometry, marks, 2.6, false).value}
      aria-hidden="true"
      data-silhouette=""
    >
      {drawing(footprint, geometry, marks, kind)}
    </svg>
  );
}

const silhouettes = new Map(
  COMPONENT_LIBRARY.map(({ id, footprint, params, kind }) => {
    const geometry = footprintGeometry(footprint, params);
    return [id, geometry ? silhouette(footprint, geometry, kind) : null] as const;
  }),
);

export function FootprintSilhouette({ entryId }: { entryId: string }) {
  return silhouettes.get(entryId) ?? null;
}

function previewNumbers(pads: PadGeom[], scale: number) {
  return pads.map((pad) => {
    const { size, x, y } = pinNumber(pad);
    if (size * scale < 7) return null;
    return (
      <text
        key={pad.id}
        data-pad-number={pad.id}
        x={x}
        y={y}
        fontSize={size}
        dominantBaseline="central"
        fill={pad.through ? 'var(--ink-2)' : 'var(--pad-ink)'}
        {...numberStyle}
      >
        {pad.id}
      </text>
    );
  });
}

export function FootprintPreview({
  name,
  footprint,
  geometry,
  kind,
}: {
  name: string;
  footprint: string;
  geometry: FootprintGeom | undefined;
  kind?: ComponentKind;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, []);

  if (!geometry) {
    return (
      <div className="pcbk-library__preview" ref={host}>
        <span>{placementEt.library.previewInvalid}</span>
      </div>
    );
  }

  const marks = previewMarks(footprint, geometry);
  const viewBox = previewViewBox(geometry, marks, 3.6, true);
  const scale = Math.min(size.width / viewBox.width, size.height / viewBox.height);
  return (
    <div className="pcbk-library__preview" ref={host}>
      <svg
        width={280}
        height={168}
        viewBox={viewBox.value}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={placementEt.library.preview(name, geometry.pads.length)}
      >
        {drawing(footprint, geometry, marks, kind)}
        {previewNumbers(geometry.pads, scale)}
      </svg>
    </div>
  );
}
