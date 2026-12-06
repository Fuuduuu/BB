import { BoardPlacementSchema, FOOTPRINTS, footprintPinIds, nextRef } from '@pcbk/domain';
import type { BoardDoc, BoardPlacement, Component, EndRef, Pin } from '@pcbk/domain';
import {
  flipComponentSides,
  isEmptyReport,
  removeBoardDrawing,
  removePins,
  validateBoardPlacementLayers,
  withSchematicWireFollow,
} from '@pcbk/domain/rules';
import {
  schematicContacts,
  schematicSymbol,
  schematicSymbolId,
  snapToSchematicGrid,
} from '@pcbk/domain/schematic';
import { CommandTargetNotFound, reject } from '@pcbk/engine';
import type { CommandSpec } from '@pcbk/engine';
import {
  AddComponentSchema,
  UpdateComponentSchema,
  AddOwnPinSchema,
  AddPinSchema,
  AlignSchema,
  ChangeFootprintSchema,
  ComponentListSchema,
  DuplicateSchema,
  PinTargetSchema,
  PlaceOnBoardSchema,
  RenamePinSchema,
  RotateSchema,
  SetLabelOffsetSchema,
  SetNcSchema,
  SetScaleSchema,
} from '../contract';
import type {
  AddComponentParams,
  UpdateComponentParams,
  AddOwnPinParams,
  AddPinParams,
  AlignParams,
  BoardInput,
  ChangeFootprintParams,
  ComponentListParams,
  DuplicateParams,
  PinTargetParams,
  PlaceOnBoardParams,
  RenamePinParams,
  RotateParams,
  SetLabelOffsetParams,
  SetNcParams,
  SetScaleParams,
} from '../contract';
import { changeBoardFootprint } from './change-board-footprint';

function component(doc: BoardDoc, id: string): Component {
  const found = doc.components.find((item) => item.id === id);
  if (!found) throw new CommandTargetNotFound(id);
  return found;
}
function pin(doc: BoardDoc, params: PinTargetParams) {
  const found = component(doc, params.id).pins.find((item) => item.id === params.pinId);
  if (!found) throw new CommandTargetNotFound(`${params.id}:${params.pinId}`);
  return found;
}

function normalizeAngle(degrees: number): number {
  const remainder = degrees % 360;
  return (remainder < 0 ? (remainder + 360) % 360 : remainder) || 0;
}

function makeBoardPlacement(input: BoardInput, pins: readonly Pick<Pin, 'id'>[]): BoardPlacement {
  const definition = FOOTPRINTS.find((entry) => entry.key === input.footprint);
  if (!definition) reject('invalid_footprint');
  const params = { ...definition.defaults, ...input.params };
  const padIds = footprintPinIds(input.footprint, params);
  if (!padIds) reject('invalid_footprint');
  if (input.footprint !== 'area') {
    const pinIds = new Set(pins.map((pin) => pin.id));
    if (pins.length !== padIds.length || !padIds.every((id) => pinIds.has(id))) {
      reject('footprint_pins_mismatch');
    }
  }
  return {
    footprint: input.footprint,
    params,
    center: input.center,
    rotationDeg: normalizeAngle(input.rotationDeg ?? 0),
    side: input.side ?? 'top',
    scaleX: 1,
    scaleY: 1,
    customPads: {},
  };
}

function placedBoard(doc: BoardDoc, id: string): BoardPlacement {
  const board = component(doc, id).board;
  if (!board) reject('component_not_placed');
  return board;
}

function hasFootprintPad(board: BoardPlacement, pinId: string): boolean {
  const padIds = footprintPinIds(board.footprint, board.params);
  return padIds?.some((padId) => (board.padMap?.[padId] ?? padId) === pinId) ?? false;
}

function withPinWireFollow(doc: BoardDoc, id: string, change: () => void) {
  withSchematicWireFollow(doc, (end) => 'pin' in end && end.pin.c === id, change);
}

const add: CommandSpec<AddComponentParams> = {
  id: 'components.add',
  title: 'components.add',
  params: AddComponentSchema,
  run(doc, params) {
    const { schematic } = params;
    const symbol = schematic && schematicSymbolId(params.kind);
    if (symbol === null) reject('no_symbol');
    const board = params.board ? makeBoardPlacement(params.board, params.pins) : undefined;
    doc.components.push({
      id: params.id,
      kind: params.kind,
      ref: params.ref ?? nextRef(doc, params.kind),
      marking: params.marking ?? '',
      value: params.value ?? '',
      identified: false,
      dnp: false,
      note: '',
      pins: params.pins.map((item) => ({ ...item, nc: false })),
      ...(board ? { board } : {}),
      ...(schematic && symbol
        ? { schematic: { ...schematic, symbol, at: snapToSchematicGrid(schematic.at) } }
        : {}),
    });
  },
};
const update: CommandSpec<UpdateComponentParams> = {
  id: 'components.update',
  title: 'components.update',
  params: UpdateComponentSchema,
  alsoWrites: ['connections'],
  run(doc, params) {
    const target = component(doc, params.id);
    const { kind } = params;
    const placement = target.schematic;
    if (kind !== undefined && kind !== target.kind) {
      if (placement) {
        const symbol = schematicSymbolId(kind);
        if (symbol === null) reject('no_symbol');
        withPinWireFollow(doc, target.id, () => {
          target.kind = kind;
          placement.symbol = symbol;
          if (placement.pinMap) {
            const contacts = schematicContacts(kind);
            if (
              contacts.length === 0 ||
              Object.keys(placement.pinMap).length !== contacts.length ||
              schematicSymbol(target)?.id !== symbol
            ) {
              delete placement.pinMap;
            }
          }
        });
      } else {
        target.kind = kind;
      }
    }
    if (params.ref !== undefined) target.ref = params.ref;
    if (params.marking !== undefined) target.marking = params.marking;
    if (params.value !== undefined) target.value = params.value;
    if (params.note !== undefined) target.note = params.note;
    if (params.dnp !== undefined) target.dnp = params.dnp;
    if (params.identified !== undefined) target.identified = params.identified;
  },
};
const addPin: CommandSpec<AddPinParams> = {
  id: 'components.addPin',
  title: 'components.addPin',
  params: AddPinSchema,
  alsoWrites: ['connections'],
  run(doc, params) {
    const target = component(doc, params.id);
    if (target.board && target.board.footprint !== 'area') reject('pin_needs_pad');
    withPinWireFollow(doc, target.id, () => target.pins.push({ ...params.pin, nc: false }));
  },
};
const addOwnPin: CommandSpec<AddOwnPinParams> = {
  id: 'components.addOwnPin',
  title: 'components.addOwnPin',
  params: AddOwnPinSchema,
  alsoWrites: ['connections'],
  run(doc, { id, pin, local, sizeMm }) {
    const target = component(doc, id);
    const board = target.board;
    if (!board) reject('component_not_placed');
    if (target.pins.some((item) => item.id === pin.id) || hasFootprintPad(board, pin.id))
      reject('duplicate_pin');
    withPinWireFollow(doc, id, () => target.pins.push({ ...pin, nc: false }));
    board.customPads = {
      ...board.customPads,
      [pin.id]: { local, sizeMm, shape: 'circle', through: false },
    };
  },
};
const renamePin: CommandSpec<RenamePinParams> = {
  id: 'components.renamePin',
  title: 'components.renamePin',
  params: RenamePinSchema,
  alsoWrites: ['connections'],
  run(doc, params) {
    const target = pin(doc, params);
    withPinWireFollow(doc, params.id, () => {
      if (params.name === null) delete target.name;
      else target.name = params.name;
    });
  },
};
const setNc: CommandSpec<SetNcParams> = {
  id: 'components.setNc',
  title: 'components.setNc',
  params: SetNcSchema,
  run(doc, params) {
    pin(doc, params).nc = params.nc;
  },
};
const removePin: CommandSpec<PinTargetParams> = {
  id: 'components.removePin',
  title: 'components.removePin',
  params: PinTargetSchema,
  alsoWrites: ['connections', 'junctions', 'netLabels'],
  run(doc, { id, pinId }, ctx) {
    const target = component(doc, id);
    if (!target.pins.some((item) => item.id === pinId))
      throw new CommandTargetNotFound(`${id}:${pinId}`);
    const board = target.board;
    if (board && hasFootprintPad(board, pinId)) reject('footprint_pin_locked');
    withPinWireFollow(doc, id, () => {
      const report = removePins(doc, id, [pinId]);
      if (!isEmptyReport(report)) ctx.emit({ type: 'rules.report', payload: report });
    });
  },
};
const placeOnBoard: CommandSpec<PlaceOnBoardParams> = {
  id: 'components.placeOnBoard',
  title: 'components.placeOnBoard',
  params: PlaceOnBoardSchema,
  run(doc, params) {
    const target = component(doc, params.id);
    if (target.board) reject('already_placed');
    target.board = makeBoardPlacement(params.board, target.pins);
    validateBoardPlacementLayers(doc, target.id);
  },
};
const removeFromBoard: CommandSpec<ComponentListParams> = {
  id: 'components.removeFromBoard',
  title: 'components.removeFromBoard',
  params: ComponentListSchema,
  alsoWrites: ['connections'],
  run(doc, { ids }) {
    const targets = [...new Set(ids)].map((id) => component(doc, id)).filter(({ board }) => board);
    const removed = new Set(targets.map(({ id }) => id));
    for (const target of targets) delete target.board;
    for (const connection of doc.connections) {
      if ([connection.a, connection.b].some((end) => 'pin' in end && removed.has(end.pin.c))) {
        delete connection.board;
      }
    }
  },
};
const changeFootprint: CommandSpec<ChangeFootprintParams> = {
  id: 'components.changeFootprint',
  title: 'components.changeFootprint',
  params: ChangeFootprintSchema,
  alsoWrites: ['connections', 'junctions', 'netLabels'],
  run(doc, params, ctx) {
    const target = component(doc, params.id);
    const board = placedBoard(doc, params.id);
    const pads = params.footprint === 'area' ? footprintPinIds(board.footprint, board.params) : [];
    const logicalPins = pads?.map((pad) => board.padMap?.[pad] ?? pad);
    const lostPads = new Set(logicalPins?.filter((pin) => !Object.hasOwn(board.customPads, pin)));
    const report = changeBoardFootprint(doc, target, board, params);
    if (lostPads.size) {
      const losesPad = (end: EndRef) =>
        'pin' in end && end.pin.c === target.id && lostPads.has(end.pin.p);
      const drawn = doc.connections.filter(
        ({ a, b, board: drawing }) => drawing?.kind === 'trace' && (losesPad(a) || losesPad(b)),
      );
      removeBoardDrawing(
        doc,
        drawn.map(({ id }) => id),
      );
    }
    if (report && !isEmptyReport(report)) ctx.emit({ type: 'rules.report', payload: report });
  },
};
const rotate: CommandSpec<RotateParams> = {
  id: 'components.rotate',
  title: 'components.rotate',
  params: RotateSchema,
  run(doc, { ids, deltaDeg }) {
    const delta = deltaDeg % 360;
    for (const id of new Set(ids)) {
      const board = placedBoard(doc, id);
      board.rotationDeg = normalizeAngle((board.rotationDeg % 360) + delta);
    }
  },
};
const flipSide: CommandSpec<ComponentListParams> = {
  id: 'components.flipSide',
  title: 'components.flipSide',
  params: ComponentListSchema,
  alsoWrites: ['connections', 'junctions'],
  run(doc, { ids }) {
    flipComponentSides(doc, ids);
  },
};
const duplicate: CommandSpec<DuplicateParams> = {
  id: 'components.duplicate',
  title: 'components.duplicate',
  params: DuplicateSchema,
  run(doc, { items }) {
    const shift = 2 * doc.scale.pxPerMm;
    for (const { sourceId, id, pinUids } of items) {
      const source = component(doc, sourceId);
      const pins = source.pins.map((pin) => {
        if (!Object.hasOwn(pinUids, pin.id)) reject('missing_pin_uid');
        return { ...pin, uid: pinUids[pin.id]! };
      });
      const board = source.board ? BoardPlacementSchema.parse(source.board) : undefined;
      if (board) {
        board.center.x += shift;
        board.center.y += shift;
      }
      doc.components.push({
        id,
        ref: nextRef(doc, source.kind),
        kind: source.kind,
        marking: source.marking,
        value: source.value,
        identified: source.identified,
        dnp: false,
        note: '',
        pins,
        ...(board ? { board } : {}),
      });
    }
  },
};
const setScale: CommandSpec<SetScaleParams> = {
  id: 'components.setScale',
  title: 'components.setScale',
  params: SetScaleSchema,
  run(doc, params) {
    const board = placedBoard(doc, params.id);
    board.scaleX = params.scaleX;
    board.scaleY = params.scaleY;
  },
};
const align: CommandSpec<AlignParams> = {
  id: 'components.align',
  title: 'components.align',
  params: AlignSchema,
  run(doc, params) {
    const board = placedBoard(doc, params.id);
    board.center = params.center;
    board.rotationDeg = normalizeAngle(params.rotationDeg);
    board.scaleX = params.scaleX;
    board.scaleY = params.scaleY;
  },
};
const setLabelOffset: CommandSpec<SetLabelOffsetParams> = {
  id: 'components.setLabelOffset',
  title: 'components.setLabelOffset',
  params: SetLabelOffsetSchema,
  run(doc, params) {
    const board = placedBoard(doc, params.id);
    if (params.offset === null) delete board.labelOffset;
    else board.labelOffset = params.offset;
  },
};

export const commands = [
  add,
  update,
  addPin,
  addOwnPin,
  renamePin,
  setNc,
  removePin,
  placeOnBoard,
  changeFootprint,
  removeFromBoard,
  rotate,
  flipSide,
  duplicate,
  setScale,
  align,
  setLabelOffset,
];
