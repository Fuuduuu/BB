import { useMemo } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import { createHitIndex } from './hit-index';
import type { SceneTransform } from './stage';
import type { LayerSpec } from './tools';

export function useCanvasHitIndex(
  layers: readonly LayerSpec[],
  snapshot: Snapshot,
  lodZoom: number,
  sceneTransform: SceneTransform,
) {
  return useMemo(() => {
    const collectHits = (sources: readonly LayerSpec[]) =>
      sources.flatMap((layer) => layer.hits?.(snapshot, lodZoom, sceneTransform) ?? []);
    const indexedHits = collectHits(layers.filter((layer) => !layer.hitsOnQuery));
    const liveLayers = layers.filter((layer) => layer.hitsOnQuery);
    return {
      index: createHitIndex(
        indexedHits,
        undefined,
        liveLayers.length ? () => collectHits(liveLayers) : undefined,
      ),
      obstacles: layers.flatMap(
        (layer) => layer.obstacles?.(snapshot, lodZoom, sceneTransform) ?? [],
      ),
    };
  }, [layers, snapshot.rev, snapshot.sessionId, lodZoom, sceneTransform]);
}
