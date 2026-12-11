import { useEngine } from '@pcbk/client';
import type { IdGen, Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { bodyOutline } from '@pcbk/domain/geometry';
import { schematicSymbol, symbolToSchematic } from '@pcbk/domain/schematic';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { ContextMenuItemSpec, Selection, UiModule } from '@pcbk/ui';
import { selectComponent } from '../contract';
import { alignToolSpec } from './AlignTool';
import { useAlignStore } from './align-store';
import { ComponentDetails } from './ComponentDetails';
import { ComponentsPanel } from './ComponentsPanel';
import { createDuplicateAction } from './duplicate';
import { useHoverStore } from './hover-store';
import { InfoBubble, type ComponentPinReading } from './InfoBubble';
import { PinCard, usePinNameFocus } from './PinCard';
import { Library } from './Library';
import { OwnPinHint } from './OwnPinHint';
import { OWN_PIN_TOOL_ID, ownPinToolSpec, useOwnPinError } from './OwnPinTool';
import { createPlaceSchematicToolSpec, createPlaceToolSpec, openPlacementAt } from './PlaceTool';
import {
  flipSide,
  PlacementSection,
  placementKeys,
  removePlacements,
  rotateClockwise,
  rotateCounterclockwise,
} from './PlacementSection';
import { componentEt, placementEt } from './i18n/et';
import { COMPONENTS_LAYERS, createComponentsLayers } from './layers';
import { ALIGN_LAYER, AlignHint } from './layers/AlignLayer';
import type { ComponentPadStyle } from './layers/ComponentsLayer';
import { HOVER_LAYER } from './layers/HoverLayer';
import { usePlaceStore } from './place-store';
import { isPlacedOnSchematic } from './placement';
import {
  closeComponentRecognition,
  openComponentRecognition,
  RecognitionBubble,
} from './RecognitionBubble';
import './components.css';

function firstSelectedPin(snapshot: Snapshot, selection: Selection) {
  const item = selection.items.find(({ kind }) => kind === 'pin');
  const componentId = item?.componentId;
  if (!item || !componentId) return undefined;
  const component = selectComponent(snapshot, componentId);
  const pin = component?.pins.find(({ id }) => id === item.id);
  return pin ? { item, componentId, pin } : undefined;
}

const contextMenu: ContextMenuItemSpec[] = [
  {
    id: 'components.rotateClockwise',
    appliesTo: ['component'],
    order: 10,
    label: () => placementEt.section.rotateClockwise,
    shortcut: { key: 'R' },
    run: rotateClockwise,
  },
  {
    id: 'components.rotateCounterclockwise',
    appliesTo: ['component'],
    order: 20,
    label: () => placementEt.section.rotateCounterclockwise,
    shortcut: { key: 'R', shift: true },
    run: rotateCounterclockwise,
  },
  {
    id: 'components.flipSide',
    appliesTo: ['component'],
    order: 30,
    label: () => placementEt.section.flip,
    shortcut: { key: 'F' },
    run: flipSide,
  },
  {
    id: 'components.removeFromBoard',
    appliesTo: ['component'],
    order: 40,
    label: () => placementEt.section.remove,
    run: removePlacements,
  },
  {
    id: 'components.renamePin',
    appliesTo: ['pin'],
    order: 20,
    label: () => componentEt.renamePin,
    run: (api, selection) => {
      const target = firstSelectedPin(api.snapshot(), selection);
      if (!target) return false;
      const { item, pin } = target;
      const current = useSessionStore.getState().selection.items;
      if (current[0] !== item || current.some(({ kind }) => kind !== 'pin')) {
        api.select({ items: [item] });
      }
      useViewStore.getState().openSelected();
      usePinNameFocus.setState({ requestedUid: pin.uid });
      return true;
    },
  },
  {
    id: 'components.toggleNc',
    appliesTo: ['pin'],
    order: 30,
    label: (snapshot, selection) =>
      firstSelectedPin(snapshot, selection)?.pin.nc ? componentEt.clearNc : componentEt.markNc,
    run: (api, selection) => {
      const target = firstSelectedPin(api.snapshot(), selection);
      if (!target) return false;
      const { componentId, pin } = target;
      return api.execute('components.setNc', { id: componentId, pinId: pin.id, nc: !pin.nc }).ok;
    },
  },
  {
    id: 'components.placeHere',
    appliesTo: ['empty'],
    order: 10,
    label: () => placementEt.addHere,
    run: openPlacementAt,
  },
];

export type { ComponentPadStyle } from './layers/ComponentsLayer';
export { openComponentOwnPin } from './OwnPinTool';
export { openComponentLibrary } from './PlaceTool';
export { openComponentRecognition };

function ProjectLibrary({ ids }: { ids: IdGen }) {
  const engine = useEngine();
  return (
    <Library ids={ids} onOpenRecognition={() => openComponentRecognition(engine.snapshot())} />
  );
}

export function createComponentsUi(
  ids: IdGen,
  { padStyle, pinReading }: { padStyle?: ComponentPadStyle; pinReading?: ComponentPinReading } = {},
): UiModule {
  const duplicate = createDuplicateAction(ids);
  const layers = padStyle ? createComponentsLayers(padStyle) : COMPONENTS_LAYERS;
  return {
    id: 'components',
    title: componentEt.title,
    canvasLayers: [...layers, HOVER_LAYER, ALIGN_LAYER],
    canvasHuds: [
      {
        id: 'components.infoBubble',
        render: ({ snapshot }) => (
          <InfoBubble snapshot={snapshot} space="board" pinReading={pinReading} />
        ),
      },
    ],
    schematicHuds: [
      {
        id: 'components.infoBubble',
        render: ({ snapshot }) => (
          <InfoBubble snapshot={snapshot} space="schematic" pinReading={pinReading} />
        ),
      },
    ],
    tools: [createPlaceToolSpec(ids), alignToolSpec(), ownPinToolSpec(ids)],
    schematicTools: [createPlaceSchematicToolSpec(ids)],
    keys: [
      ...placementKeys,
      {
        id: 'components.duplicate',
        title: placementEt.duplicate,
        key: 'D',
        primary: true,
        run: duplicate,
      },
    ],
    contextMenu: [
      ...contextMenu,
      {
        id: 'components.duplicate',
        appliesTo: ['component'],
        order: 35,
        label: () => placementEt.duplicate,
        shortcut: { key: 'D', primary: true },
        run: duplicate,
      },
    ],
    bottomBar: [
      { id: 'components.align', render: () => <AlignHint /> },
      { id: OWN_PIN_TOOL_ID, render: () => <OwnPinHint /> },
      {
        id: 'components.recognition',
        render: () => <RecognitionBubble />,
      },
    ],
    onSessionReset: () => {
      closeComponentRecognition();
      usePlaceStore.getState().reset();
      useAlignStore.getState().reset();
      useHoverStore.getState().setComponentId(null);
      useOwnPinError.getState().setError(null);
      usePinNameFocus.setState({ requestedUid: null });
    },
    navigatorTabs: [
      {
        id: 'library',
        title: placementEt.tabs.library,
        order: 0,
        render: () => <ProjectLibrary ids={ids} />,
      },
      {
        id: 'components',
        title: placementEt.tabs.components,
        order: 1,
        summary: (snapshot) => {
          const schematic = useViewStore.getState().activeView === 'schematic';
          return placementEt.summary(
            snapshot.doc.components.filter((component) =>
              schematic ? isPlacedOnSchematic(component) : component.board,
            ).length,
            (schematic ? snapshot.derived.unplacedSchematic : snapshot.derived.unplacedBoard)
              .length,
            schematic,
          );
        },
        render: () => <ComponentsPanel ids={ids} />,
      },
    ],
    selectionKinds: [
      {
        kind: 'component',
        label: (snapshot, item) => selectComponent(snapshot, item.id)?.ref ?? null,
        exists: (snapshot, item) => selectComponent(snapshot, item.id) !== undefined,
        moveRef: (snapshot, item) =>
          selectComponent(snapshot, item.id)?.board ? { kind: 'component', id: item.id } : null,
        inFrame: ({ doc }, { min, max }) => {
          const inside = ({ x, y }: Vec2) => min.x <= x && x <= max.x && min.y <= y && y <= max.y;
          return doc.components.flatMap(({ id, board }) => {
            if (!board) return [];
            const outline = bodyOutline(board, doc.scale.pxPerMm);
            const fits = outline.length ? outline.every(inside) : inside(board.center);
            return fits ? [{ kind: 'component', id }] : [];
          });
        },
        schematicMoveRef: (snapshot, item) =>
          selectComponent(snapshot, item.id)?.schematic ? { kind: 'component', id: item.id } : null,
        schematicInFrame: ({ doc }, { min, max }) =>
          doc.components.flatMap((component) => {
            const placement = component.schematic;
            const symbol = placement && schematicSymbol(component);
            if (!placement || !symbol) return [];
            const { min: a, max: b } = symbol.bounds;
            const corners = [a, { x: a.x, y: b.y }, b, { x: b.x, y: a.y }];
            const fits = corners.every((corner) => {
              const { x, y } = symbolToSchematic(placement, corner);
              return min.x <= x && x <= max.x && min.y <= y && y <= max.y;
            });
            return fits ? [{ kind: 'component', id: component.id }] : [];
          }),
        deleteId: (snapshot, item) => selectComponent(snapshot, item.id)?.id ?? null,
      },
      {
        kind: 'pin',
        label: (snapshot, item) => {
          if (!item.componentId) return null;
          const component = selectComponent(snapshot, item.componentId);
          const pin = component?.pins.find(({ id }) => id === item.id);
          return component && pin ? `${component.ref}.${pin.name || pin.id}` : null;
        },
        exists: (snapshot, item) => {
          if (!item.componentId) return false;
          return (
            selectComponent(snapshot, item.componentId)?.pins.some(({ id }) => id === item.id) ??
            false
          );
        },
      },
    ],
    contextSections: [
      {
        id: 'component',
        order: 0,
        appliesTo: ['component', 'pin'],
        render: ({ selection }) => {
          const [item] = selection.items;
          if (item?.kind === 'pin' && item.componentId) {
            return <PinCard componentId={item.componentId} pinId={item.id} />;
          }
          return item?.kind === 'component' ? (
            <ComponentDetails key={item.id} id={item.id} ids={ids} />
          ) : null;
        },
      },
      {
        id: 'component-placement',
        order: 20,
        appliesTo: ['component'],
        render: ({ selection }) => {
          const [item] = selection.items;
          return item ? <PlacementSection key={item.id} id={item.id} ids={ids} /> : null;
        },
      },
    ],
  };
}
