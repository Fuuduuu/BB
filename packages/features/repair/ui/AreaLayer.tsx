import type { DamageArea } from '@pcbk/domain';
import { SceneText, screenToSceneVector, useSceneTransform, useSessionStore } from '@pcbk/ui';
import type { HitShape, LayerSpec } from '@pcbk/ui';
import { AREA_TOOL_ID, type AreaDraft } from './AreaTool';

function areaBounds(area: AreaDraft, pxPerMm: number): Extract<HitShape, { type: 'rect' }> {
  const half = { x: (area.w * pxPerMm) / 2, y: (area.h * pxPerMm) / 2 };
  return {
    type: 'rect',
    at: { x: area.x * pxPerMm + half.x, y: area.y * pxPerMm + half.y },
    half,
    angleDeg: 0,
    ...(area.shape === 'ellipse' && { corner: 'ellipse' }),
  };
}

function AreaMark({
  area,
  pxPerMm,
  zoom,
  selected,
}: {
  area: AreaDraft & Partial<Pick<DamageArea, 'id' | 'text'>>;
  pxPerMm: number;
  zoom: number;
  selected?: boolean;
}) {
  const { at, half } = areaBounds(area, pxPerMm);
  const up = screenToSceneVector(useSceneTransform(), { x: 0, y: -1 });
  const style = {
    fill: 'none',
    stroke: 'var(--danger)',
    strokeWidth: selected ? 3 : 2,
    strokeDasharray: '6 4',
    vectorEffect: 'non-scaling-stroke',
    'data-area': area.id,
    'data-area-preview': area.id ? undefined : '',
  };
  return (
    <>
      {area.shape === 'rect' ? (
        <rect
          x={at.x - half.x}
          y={at.y - half.y}
          width={2 * half.x}
          height={2 * half.y}
          {...style}
        />
      ) : (
        <ellipse cx={at.x} cy={at.y} rx={half.x} ry={half.y} {...style} />
      )}
      {area.text && (
        <SceneText
          x={at.x + up.x * half.x}
          y={at.y + up.y * half.y}
          dy={-4 / zoom}
          fontSize={12 / zoom}
          textAnchor="middle"
          fill="var(--danger)"
          stroke="var(--halo)"
          strokeWidth={3 / zoom}
          paintOrder="stroke"
        >
          {area.text}
        </SceneText>
      )}
    </>
  );
}

function AreaLayer({ snapshot, preview, zoom }: Parameters<LayerSpec['render']>[0]) {
  const selection = useSessionStore((state) => state.selection);
  const { areas, scale } = snapshot.doc;
  const draft = preview?.owner === AREA_TOOL_ID ? (preview.data as AreaDraft) : undefined;
  return (
    <g data-layer="repair.areas" pointerEvents="none">
      {areas.map((area) => (
        <AreaMark
          key={area.id}
          area={area}
          pxPerMm={scale.pxPerMm}
          zoom={zoom}
          selected={selection.items.some((item) => item.kind === 'area' && item.id === area.id)}
        />
      ))}
      {draft && <AreaMark area={draft} pxPerMm={scale.pxPerMm} zoom={zoom} />}
    </g>
  );
}

export const areaLayer: LayerSpec = {
  id: 'repair.areas',
  z: 10,
  previewOwners: [AREA_TOOL_ID],
  render: (props) => <AreaLayer {...props} />,
  hits: ({ doc }) =>
    doc.areas.map((area) => ({
      kind: 'area',
      id: area.id,
      priority: -1,
      shape: areaBounds(area, doc.scale.pxPerMm),
    })),
};
