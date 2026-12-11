import type { ComponentKind } from '@pcbk/domain';

export const infoBubbleEt = {
  marking: 'Märgistus',
  footprint: 'Korpus',
  pin: 'Jalg',
  name: 'Nimi',
  reading: 'Näit',
  nc: 'NC',
  morePins: (n: number) => `+ veel ${n} jalga`,
} as const;

export const componentEt = {
  title: 'Komponendid',
  add: 'Lisa komponent',
  addTitle: 'Lisa komponent',
  type: 'Tüüp',
  pinCount: 'Jalgade arv',
  ref: 'Tähis',
  marking: 'Korpuse märgistus',
  value: 'Väärtus või mudel',
  note: 'Märkused',
  identified: 'Tuvastatud',
  dnp: 'DNP',
  pins: 'Jalad',
  pinId: 'Jalg',
  pinName: 'Nimi',
  nc: 'NC',
  backToComponent: '← Komponent',
  addPin: 'Lisa jalg',
  remove: 'Eemalda',
  noPins: 'Jalgu pole veel lisatud.',
  empty: 'Lisa esimene komponent, et alustada plaadi kirjeldamist.',
  unplaced: 'Plaadile paigutamata',
  select: (ref: string) => `Vali ${ref}`,
  removePin: (id: string) => `Eemalda jalg ${id}`,
  namePin: (id: string) => `Jala ${id} nimi`,
  renamePin: 'Nimeta jalg',
  markNc: 'Märgi NC-ks',
  clearNc: 'Eemalda NC-märge',
  ncPin: (id: string) => `Jalg ${id}: kinnitatud ühendamata`,
  invalid: 'Kontrolli sisestatud väärtust.',
  layerMismatch:
    'Vaskraja kiht ei sobi komponendi padjandiga. Vali sobiv korpus või paiguta komponent teisele poolele.',
  duplicateRef: 'See tähis on juba kasutusel.',
  kindNeedsSchematicRemoval: 'Sellel tüübil pole skeemisümbolit. Eemalda esmalt skeemipaigutus.',
  missing: 'Komponenti või jalga ei leitud (võib-olla kustutati).',
  readOnly: 'Projekt on kirjutuskaitstud.',
  failed: 'Muudatust ei saanud teha. Proovi uuesti.',
  valueHint: 'nt väärtus või mudeli nimi',
  resistorHint: 'nt 10 kΩ',
  markingHint: 'nt 103 või A7W',
  pinCountInvalid: 'Sisesta sobiv täisarv.',
  kinds: {
    resistor: 'Takisti',
    capacitor: 'Kondensaator',
    capacitor_polarized: 'Polaarne kondensaator',
    inductor: 'Induktiivpool',
    diode: 'Diood',
    led: 'LED',
    zener: 'Stabilitron',
    npn: 'NPN-transistor',
    pnp: 'PNP-transistor',
    nmos: 'N-kanali MOSFET',
    pmos: 'P-kanali MOSFET',
    regulator: 'Regulaator',
    ic: 'Integraallülitus',
    connector: 'Pistik',
    crystal: 'Kvarts',
    switch: 'Lüliti',
    fuse: 'Kaitse',
    testpoint: 'Mõõtepunkt',
    via: 'Läbiviik',
    pad: 'Padjand',
    wire_point: 'Juhtmepunkt',
    hole: 'Auk',
    other: 'Muu',
  } satisfies Record<ComponentKind, string>,
} as const;

export const placementEt = {
  addHere: 'Lisa komponent siia',
  duplicate: 'Dubleeri',
  placeHere: 'Paiguta siia',
  cancelHere: 'Loobu',
  tabs: {
    library: 'Teek',
    components: 'Komponendid',
  },
  filter: {
    label: 'Filter',
    placed: 'Plaadil',
    schematic: 'Skeemil',
    unplaced: 'Paigutamata',
  },
  summary: (placed: number, unplaced: number, schematic = false): string | null =>
    [
      placed > 0 ? `${placed} ${schematic ? 'skeemil' : 'plaadil'}` : '',
      unplaced > 0 ? `${unplaced} paigutamata` : '',
    ]
      .filter(Boolean)
      .join(' · ') || null,
  library: {
    names: {
      r_smd: 'Takisti SMD',
      c_smd: 'Keraamiline kondensaator SMD',
      l_smd: 'Induktiivsus SMD',
      f_smd: 'Kaitse SMD',
      c_tant: 'Tantaal SMD',
      c_elsmd: 'Elektrolüüt SMD',
      r_tht: 'Takisti THT',
      c_disc: 'Keraamiline kondensaator THT',
      c_el: 'Elektrolüüt THT',
      d_smd: 'Diood SMD',
      d_tht: 'Diood THT',
      led_smd: 'LED SMD',
      led_tht: 'LED THT',
      sot23: 'SOT-23',
      sot223: 'SOT-223',
      dpak: 'DPAK',
      to92: 'TO-92',
      soic: 'SOIC',
      to220: 'TO-220',
      tssop: 'TSSOP / MSOP',
      dip: 'DIP',
      qfp: 'QFP',
      qfn: 'QFN',
      hdr1: 'Pinnirida 1×N',
      hdr2: 'Pinnirida 2×N',
      jst: 'JST pistik',
      term: 'Kruviklemm',
      usbc: 'USB-C',
      musb: 'Micro-USB',
      dcjack: 'Toitepesa DC',
      power_point: 'Toitepunkt',
      xtal: 'Kvarts HC-49',
      xtal_smd: 'Kvarts SMD',
      btn: 'Nupp 6×6',
      pot: 'Trimmer',
      custom: 'Kohandatud',
      unknown: 'Tundmatu komponent',
      tp: 'Testpunkt',
      via: 'Via',
      pad: 'Kontaktpadi',
      wire: 'Juhtme jootekoht',
      hole: 'Kinnitusava',
    },
    categories: {
      pass: 'Passiivsed',
      semi: 'Pooljuhid',
      ic: 'Mikroskeemid',
      conn: 'Konnektorid',
      misc: 'Muud',
      point: 'Punktid plaadil',
    },
    unknownSubtitle: 'Kohandatud korpus',
    dimensions: { pitch: 'samm', row: 'rida', body: 'keha', pins: 'jalga', exposedPad: 'EP' },
    preview: (name: string, pins: number) =>
      `Pealtvaade: ${name}${pins > 0 ? `, ${pins} ${pins === 1 ? 'jalg' : 'jalga'}` : ''}`,
    previewInvalid: 'Kontrolli parameetreid',
    search: 'Otsi korpust',
    emptyBefore: 'Sellist korpust ei leitud. Proovi ',
    custom: 'tundmatut komponenti',
    emptyAfter: ': sellele saad ise jalad lisada.',
  },
  footprints: {
    chip: 'SMD',
    chip_led: 'LED SMD',
    chip_tant: 'Tantaal SMD',
    chip_diode: 'Diood SMD',
    el_smd: 'Elektrolüüt SMD',
    axial: 'Aksiaalne THT',
    disc: 'Keraamiline kondensaator THT',
    radial: 'Elektrolüüt THT',
    led_tht: 'LED THT',
    sot23: 'SOT-23',
    sot223: 'SOT-223',
    dpak: 'DPAK',
    to92: 'TO-92',
    soic: 'SOIC',
    sop: 'TSSOP / MSOP',
    dip: 'DIP',
    qfp: 'QFP',
    qfn: 'QFN',
    to220: 'TO-220',
    header1: 'Pinnirida 1×N',
    header2: 'Pinnirida 2×N',
    jst: 'JST pistik',
    terminal: 'Kruviklemm',
    usb_c: 'USB-C',
    micro_usb: 'Micro-USB',
    dc_jack: 'Toitepesa DC',
    xtal: 'Kvarts HC-49',
    xtal_smd: 'Kvarts SMD',
    button: 'Nupp 6×6',
    trimmer: 'Trimmer',
    custom: 'Kohandatud',
    point: 'Punkt plaadil',
    area: 'Kohandatud korpus',
  },
  params: {
    size: 'Suurus',
    case: 'Korpus',
    pins: 'Jalgu',
    pairs: 'Paare',
    pitch: 'Samm',
    pitchMm: 'Samm (mm)',
    pinSpacingMm: 'Jalgade 1–2 vahe (mm)',
    layout: 'Jalgade paigutus',
    layouts: {
      two_rows: '2 rida',
      one_row: '1 rida',
      four_sides: '4 külge',
      empty: 'tühi',
    },
    diameter: 'Läbimõõt',
    row: 'Ridade vahe',
    autoBody: 'Kere (mm, 0 = auto)',
    ep: 'Keskpadi',
    series: 'Seeria',
    shape: 'Kuju',
    mark: 'Märk',
    powerMarks: {
      power_plus: '+',
      power_minus: '−',
      power_other: 'muu',
    },
    sizeMm: 'Suurus (mm)',
    hole: 'Ava',
    width: 'Laius (mm)',
    height: 'Kõrgus (mm)',
    length: 'Pikkus (mm)',
    body: 'Kere laius',
    positive: 'Sisesta nullist suurem arv.',
    range: (min: number, max: number, step: number) =>
      `Sisesta arv ${min.toLocaleString('et')} kuni ${max.toLocaleString('et')}, sammuga ${step.toLocaleString('et')}.`,
  },
  tool: 'Paiguta',
  stopPlacing: 'Lõpeta paigutamine',
  stopPlacingTitle: 'Lõpeta paigutamine · Esc',
  placed: {
    emptyBefore: 'Plaadil pole veel midagi. Ava ',
    emptyAfter: ' ja paiguta esimene komponent plaadile.',
  },
  unplaced: {
    empty: 'Kõik komponendid on plaadil.',
    place: 'Paiguta plaadile',
    placeSchematic: 'Paiguta skeemile',
    choose: 'Vali korpus',
    pinNames: 'Jalgade nimed ei sobi',
    pinCount: (componentCount: number, footprintCount: number) =>
      `Jalad ei sobi: komponendil ${componentCount}, korpusel ${footprintCount}`,
  },
  change: {
    edit: 'Muuda',
    editor: 'Korpuse valik',
    choose: 'Vali korpus',
    title: 'Korpuse vahetus',
    apply: 'Vaheta korpus',
    cancel: 'Loobu',
    pinCount: (count: number) => `${count} ${count === 1 ? 'jalg' : 'jalga'}`,
    impact: (
      pins: string,
      counts: {
        measurements: number;
        names: number;
        nc: number;
        connections: number;
        netLabels: number;
        unconnectedLabels: number;
        traceDrawings: number;
        keepsOwnPads: boolean;
      },
    ) => {
      const details = [
        counts.measurements > 0
          ? `${counts.measurements} ${counts.measurements === 1 ? 'mõõtmine' : 'mõõtmist'}`
          : '',
        counts.names > 0 ? `${counts.names} ${counts.names === 1 ? 'nimi' : 'nime'}` : '',
        counts.nc > 0 ? `${counts.nc} ${counts.nc === 1 ? 'NC-märge' : 'NC-märget'}` : '',
        counts.connections > 0
          ? `${counts.connections} ${counts.connections === 1 ? 'ühendus' : 'ühendust'}`
          : '',
        counts.netLabels > 0
          ? `${counts.netLabels} ${counts.netLabels === 1 ? 'võrgusilt' : 'võrgusilti'}`
          : '',
      ]
        .filter(Boolean)
        .join(', ');
      const notes = [
        counts.measurements > 0 && 'Mõõtmised jäävad ajaloolistena alles.',
        counts.connections > 0 &&
          (counts.netLabels > counts.unconnectedLabels
            ? 'Ühenduste otsad ja nende võrgusildid jäävad liitepunktidena alles.'
            : 'Ühenduste otsad jäävad liitepunktidena alles.'),
        counts.unconnectedLabels > 0 && 'Ühenduseta võrgusildid eemaldatakse.',
      ];
      const traces =
        counts.traceDrawings > 0 &&
        `Uuel korpusel pole ${counts.keepsOwnPads ? 'teegi ' : ''}padjandeid. Kaob ${counts.traceDrawings} raja ${counts.traceDrawings === 1 ? 'joonis' : 'joonist'}. Jalad ja ühendused jäävad alles.`;
      return [traces, pins && `Kaovad jalad ${pins}: ${details}.`, ...notes]
        .filter(Boolean)
        .join(' ');
    },
  },
  section: {
    title: 'Korpus ja asend',
    footprint: 'Korpus',
    parameters: 'Parameetrid',
    angle: 'Nurk',
    side: 'Pool',
    top: 'Pealmine',
    bottom: 'Alumine',
    scaleX: 'Mõõtkava X',
    scaleY: 'Mõõtkava Y',
    rotateClockwise: 'Pööra +90°',
    rotateCounterclockwise: 'Pööra −90°',
    flip: 'Teisele poolele',
    remove: 'Eemalda paigutus plaadilt',
  },
} as const;
export const alignEt = {
  tool: 'Joonda',
  steps: {
    1: 'Joonda: vali jalg 1 · Esc katkestab',
    2: 'Joonda: klõpsa jala 1 kohta fotol · Esc katkestab',
    3: 'Joonda: vali jalg 2 · Esc katkestab',
    4: 'Joonda: klõpsa jala 2 kohta fotol · Esc katkestab',
    5: 'Joonda: kas kasutada korpust mõõtkavaks? · Enter kasutab · Esc katkestab',
  },
  pickPin: 'Vali komponendi jalg.',
  sameComponent: 'Vali teine jalg samalt komponendilt.',
  pinPosition: 'Jala asukohta ei saa üheselt määrata.',
  scaleQuestion: 'Kas kasutada seda korpust mõõtkava aluseks?',
  scaleUncalibrated: 'Foto on kalibreerimata.',
  scaleSmaller: (n: string) => `Korpus on fotol ${n} korda väiksem kui praeguse mõõtkava järgi.`,
  scaleLarger: (n: string) => `Korpus on fotol ${n} korda suurem kui praeguse mõõtkava järgi.`,
  scaleResult: (pxPerMm: string) => `Uus mõõtkava: ${pxPerMm} px/mm`,
  useAsScale: 'Kasuta mõõtkavaks',
  keepAsIs: 'Jäta nii',
  scaleOutOfRange: 'Selle korpuse järgi jääks mõõtkava lubatud vahemikust (0,1–1000 px/mm) välja.',
  scaleBasisChanged: 'Korpus või jalad muutusid. Joonda uuesti.',
  scaleNeedsLibraryPads: 'Mõõtkava saab võtta ainult korpuse teegi jalgadest.',
  errors: {
    same_pin: 'Vali teine jalg.',
    pins_coincide: 'Jalad on samas kohas või nende asukoht on ebaselge.',
    targets_coincide: 'Sihtpunktid on liiga lähestikku.',
    scale_out_of_range: 'Joondus viiks mõõtkava lubatud vahemikust (0,2–5) välja.',
  },
} as const;
export const ownPinEt = {
  clickBoard: 'Lisa jalg: klõpsa plaadil jala kohal · Esc lõpetab',
  selectComponent: 'Lisa jalg: vali enne komponent · Esc lõpetab',
  pinNeedsPad: 'Paigutatud korpusele lisa jalg plaadil: Lisa jalg (J).',
  footprintPinLocked: 'Korpuse jalga ei saa eemaldada. Märgi see NC-ks või vaheta korpust.',
  footprintPinsMismatch: 'Jalgade arv ei sobi selle korpusega. Vali sobiv korpus või „Ala“.',
  duplicatePin: 'Sellise numbriga jalg on juba olemas.',
} as const;

export const recognitionEt = {
  open: 'Kuidas ära tunda?',
  title: 'Kuidas komponenti ära tunda?',
  close: 'Sulge',
  sections: [
    {
      title: 'Kuju.',
      description:
        'Mitu jalga ja kus: kaks otsa (takisti, kondensaator, diood), kolm jalga (transistor, regulaator), palju jalgu kahel või neljal küljel (mikroskeem).',
    },
    {
      title: 'Tähis plaadil.',
      description:
        'Kõrval olev trükk ütleb tüübi: R takisti, C kondensaator, D diood, Q transistor, U mikroskeem, J pistik (nt C6).',
    },
    {
      title: 'Märgistus peal.',
      description:
        'Kood nagu „EEE“ või „103“ läheb väljale „Korpuse märgistus“. Kui märgistust pole ja korpus on pruun, on see tavaliselt keraamiline kondensaator.',
    },
    {
      title: 'Suund.',
      description:
        'Täpp või sälk näitab mikroskeemi jalga 1, triip dioodi katoodi ja „+“ elektrolüütkondensaatori plusspoolt.',
    },
  ],
} as const;
