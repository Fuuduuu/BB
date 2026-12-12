import { FOOTPRINTS, footprintGeometry } from '@pcbk/domain';
import type { BoardDoc, BoardPlacement, Component } from '@pcbk/domain';
import {
  removePins,
  validateBoardPlacementLayers,
  withSchematicWireFollow,
} from '@pcbk/domain/rules';
import type { RuleReport } from '@pcbk/domain/rules';
import { reject } from '@pcbk/engine';
import type { ChangeFootprintParams } from '../contract';

function compatiblePadMap(padMap: Record<string, string>, footprintIds: ReadonlySet<string>) {
  const links = new Map(
    Object.entries(padMap).filter(
      ([padId, pinId]) => footprintIds.has(padId) && footprintIds.has(pinId),
    ),
  );
  return Object.fromEntries(
    [...links].filter(([padId, pinId]) => {
      // Other pads keep their own IDs, so a remap is valid only in a closed cycle.
      const visited = new Set([padId]);
      let next: string | undefined = pinId;
      while (next !== undefined && !visited.has(next)) {
        visited.add(next);
        next = links.get(next);
      }
      return next === padId;
    }),
  );
}

function isPowerPointType(type: string | number | undefined) {
  return type === 'power_plus' || type === 'power_minus' || type === 'power_other';
}

export function changeBoardFootprint(
  doc: BoardDoc,
  target: Component,
  board: BoardPlacement,
  params: ChangeFootprintParams,
): RuleReport | undefined {
  const definition = FOOTPRINTS.find((entry) => entry.key === params.footprint);
  if (!definition) reject('invalid_footprint');
  const footprintParams = { ...definition.defaults, ...params.params };
  const geometry = footprintGeometry(params.footprint, footprintParams);
  if (!geometry) reject('invalid_footprint');
  if (params.footprint === 'area') {
    board.footprint = params.footprint;
    board.params = footprintParams;
    return;
  }

  const oldPowerMark =
    target.kind === 'wire_point' &&
    board.footprint === 'point' &&
    params.footprint === 'point' &&
    board.params.type !== footprintParams.type &&
    isPowerPointType(board.params.type) &&
    isPowerPointType(footprintParams.type)
      ? footprintGeometry(board.footprint, board.params)?.pads.find(({ id }) => id === '1')?.name
      : undefined;
  const footprintIds = new Set(geometry.pads.map(({ id }) => id));
  const removedIds = new Set(
    target.pins
      .filter(({ id }) => !footprintIds.has(id) && !Object.hasOwn(board.customPads, id))
      .map(({ id }) => id),
  );
  let report: RuleReport | undefined;
  withSchematicWireFollow(
    doc,
    (end) => 'pin' in end && end.pin.c === target.id && !removedIds.has(end.pin.p),
    () => {
      report = removePins(doc, target.id, [...removedIds]);
      const existing = new Map(target.pins.map((pin) => [pin.id, pin]));
      const ownPins = target.pins.filter(({ id }) => !footprintIds.has(id));
      const footprintPins = geometry.pads.map(({ id, name }) => {
        const retained = existing.get(id);
        if (retained) {
          if (
            id === '1' &&
            oldPowerMark !== undefined &&
            retained.name === oldPowerMark &&
            name !== undefined
          ) {
            return { ...retained, name };
          }
          return retained;
        }
        if (!Object.hasOwn(params.newPinUids, id)) reject('missing_pin_uid');
        return {
          id,
          uid: params.newPinUids[id]!,
          nc: false,
          ...(name === undefined ? {} : { name }),
        };
      });
      target.pins = [...footprintPins, ...ownPins];
      board.footprint = params.footprint;
      board.params = footprintParams;
      if (board.padMap) {
        const retained = compatiblePadMap(board.padMap, footprintIds);
        if (Object.keys(retained).length > 0) board.padMap = retained;
        else delete board.padMap;
      }
      for (const id of Object.keys(board.customPads)) {
        if (footprintIds.has(id) || !existing.has(id)) delete board.customPads[id];
      }
      validateBoardPlacementLayers(doc, target.id);
    },
  );
  return report;
}
