import type { EngineError } from '@pcbk/contracts';

export const measurementListText = {
  tab: 'Mõõtmised',
  empty: 'Vali jalg ja sisesta väärtus. Esimene mõõtmine on tavaliselt toitesisend GND suhtes.',
  removedContact: 'kontakt kustutatud',
  beforeRepair: 'Enne remonti',
  measureAgain: 'Mõõda uuesti',
  remove: 'Kustuta mõõtmine',
  removeLabel: (value: string, pair: string) => `Kustuta mõõtmine ${value} ${pair}`,
  overload: 'OL',
  unavailable: '—',
  filters: {
    all: 'Kõik',
    verdict: 'Hinnang',
    component: 'Komponent',
    suspects: 'Kahtlased',
    none: 'Hinnanguta',
    empty: 'Filtrile vastavaid mõõtmisi pole.',
    count: (shown: number, total: number) => `${shown} / ${total} mõõtmist`,
  },
  modes: { resistance: 'Takistus', diode: 'Diood', continuity: 'Läbivus' },
  beepResult: { yes: 'piiksub', no: 'ei piiksu' },
  verdicts: { ok: 'OK', low: 'Madal', high: 'Kõrge', short: 'Lühise kahtlus' },
  hints: {
    probes_swapped: 'Sondid võivad olla vahetuses.',
    ground_drop: 'Maa-radade vahel on pingelang. Kontrolli maarada.',
  },
} as const;

export const measureEt = {
  title: 'Mõõda',
  list: { title: measurementListText.tab },
  summary(count: number, suspects = 0) {
    if (count === 0) return null;
    const total = `${count} ${count === 1 ? 'mõõtmine' : 'mõõtmist'}`;
    return suspects ? `${total} · ${suspects} ${suspects === 1 ? 'kahtlane' : 'kahtlast'}` : total;
  },
  redProbe: 'Punane sond',
  blackProbe: 'Must sond',
  ground: 'Maandus',
  otherGroundPin: 'Teine jalg',
  probeMark: {
    red: (pin: string) => `PUNANE · ${pin}`,
    black: (pin: string) => `MUST · ${pin}`,
  },
  pickBlack: 'Vali musta sondi jalg',
  pickingBlack: 'Klõpsa plaadil musta sondi jalal',
  pickingBlackSchematic: 'Klõpsa skeemil musta sondi jalal',
  boardReading: (value: string, refLabel: string, powerLabel: string) =>
    `Plaadil: ${value} · must ${refLabel} · toide ${powerLabel.toLowerCase()}`,
  lastSaved: 'Viimati salvestatud',
  pinMeasurements: 'Mõõtmised',
  pinMeasurementsEmpty: 'Selle jalaga mõõtmisi pole.',
  unset: 'määramata',
  missingContact: '—',
  pickRef: 'Vali jalg',
  clearRef: 'Tühjenda',
  power: 'Toide',
  powerLabels: { unknown: 'Teadmata', on: 'Sees', off: 'Väljas' },
  mode: 'Režiim',
  modes: { voltage: 'Pinge', ...measurementListText.modes },
  beeps: 'Piiksub',
  noBeep: 'Ei piiksu',
  beepKeys: (yes: string, no: string) => `${yes} piiksub · ${no} ei piiksu`,
  needRef: 'Vali vastaspunkt',
  readingHints: { voltage: 'nt 4,98', resistance: 'nt 4k7', diode: 'nt 0,62' },
  save: 'Salvesta',
  pinKeys: (next: string, previous: string) => `${next} järgmine jalg · ${previous} eelmine`,
  nextPin: 'Järgmine jalg',
  previousPin: 'Eelmine jalg',
  switchPower: 'Vaheta toiteolekut',
  clearDraft: 'Tühjenda mustand',
  shortcutScope: {
    block: 'Mõõda-plokis',
    value: 'Väärtuse väljal',
    continuity: 'Läbivusrežiimis',
    beepButton: 'Läbivusrežiimis, kui fookus on nupul „Piiksub“',
  },
  emptyReading: {
    voltage: 'Sisesta pinge, nt 4,98.',
    resistance: 'Sisesta takistus, nt 4k7.',
    diode: 'Sisesta dioodi pinge, nt 0,62.',
  },
  invalidReading: {
    voltage: 'Ei saa aru. Sisesta pinge voltides, nt 4,98 või 3m3.',
    resistance: 'Ei saa aru. Sisesta takistus oomides, nt 4k7 või OL.',
    diode: 'Ei saa aru. Sisesta dioodi pinge voltides, nt 0,62 või OL.',
  },
  missingAt: 'Mõõtmiskoha jalg on kustutatud. Vali uus jalg.',
  missingRef: 'Vastaspunkti jalg on kustutatud. Vali uus või tühjenda.',
  errors: {
    readOnly: 'Projekt on kirjutuskaitstud.',
    missing: 'Mõõtmist või jalga ei leitud.',
    invalid: 'Kontrolli mõõtmise andmeid.',
    sameProbe: 'Vali vastaspunktiks teine jalg.',
    failed: 'Mõõtmist ei saanud muuta. Proovi uuesti.',
  },
} as const;

export const toleranceText = {
  summary: (pct: string, minV: string) => `Tolerants: ${pct} % · vähemalt ${minV} V`,
  edit: 'Muuda',
  cancel: 'Loobu',
  percent: 'Protsent',
  minimum: 'Vähemalt',
  invalidPercent: 'Sisesta protsent 0–100, nt 10.',
  invalidMinimum: 'Sisesta pinge 0–10 V, nt 0,1.',
} as const;

export const beepEt = {
  tool: 'Piiks',
  hintStart: 'Klõpsa jalal, kus on must sond',
  hintNext: 'Klõpsa jalal, mida punane sond puudutab · Shift+klõps: uus must sond · Esc lõpetab',
  connect: 'Piiksub ja ühenda',
  measureOnly: 'Ainult mõõtmine',
  noBeep: 'Ei piiksu',
  throughComponent: (refs: readonly string[]) =>
    `Piiksub läbi komponendi ${refs.join(', ')}. Ühendan ikkagi?`,
  roleMerge: (roles: readonly string[]) =>
    `Ühendamine liidaks võrgud ${roles.join(' ja ')}. Ühendan ikkagi?`,
  connectAnyway: 'Ühenda ikkagi',
  keepApart: 'Jäta ühendamata',
  measureAgain: 'Mõõda uuesti',
  measureWithBeep: 'Mõõda piiksuga',
} as const;

export function commandError(error: EngineError): string {
  switch (error.code) {
    case 'internal':
      return 'Sisemine viga, muudatust ei tehtud. Salvesta diagnostika ja anna veast teada.';
    case 'validation':
      if (error.issues.some(({ message }) => message === 'same_probe_twice')) {
        return measureEt.errors.sameProbe;
      }
      return measureEt.errors.invalid;
    case 'not_found':
      return measureEt.errors.missing;
    case 'read_only':
      return measureEt.errors.readOnly;
    default:
      return measureEt.errors.failed;
  }
}
