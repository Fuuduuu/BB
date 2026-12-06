export const guideTools = ['multimeter', 'labSupply', 'solderStation', 'hotAir', 'scope'] as const;
export type GuideTool = (typeof guideTools)[number];

const toolsKey = 'pcbk.guide.tools';
const meterHelpKey = 'pcbk.guide.meterHelp';

export function readGuideTools(): { tools: GuideTool[]; saved: boolean } {
  try {
    const raw = globalThis.localStorage?.getItem(toolsKey);
    if (raw != null) {
      const tools: unknown = JSON.parse(raw);
      if (Array.isArray(tools)) {
        return { tools: guideTools.filter((id) => tools.includes(id)), saved: true };
      }
    }
  } catch {
    // Missing storage or invalid JSON uses the initial selection.
  }
  return { tools: ['multimeter'], saved: false };
}

export function readMeterHelp(): boolean {
  try {
    return globalThis.localStorage?.getItem(meterHelpKey) !== 'off';
  } catch {
    return true;
  }
}

function savePreference(key: string, value: string) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Keep the user's choice in the active guide when storage is unavailable.
  }
}

export function saveGuideTools(tools: readonly GuideTool[]) {
  savePreference(toolsKey, JSON.stringify(tools));
}

export function saveMeterHelp(enabled: boolean) {
  savePreference(meterHelpKey, enabled ? 'on' : 'off');
}
