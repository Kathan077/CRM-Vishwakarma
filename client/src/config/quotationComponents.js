export const DEFAULT_DIAMETER = '45';

export const MAIN_HEADING_TYPES = [
  'SCREW BARREL SET',
  'SCREW',
  'BARREL',
  'RING PLUNGER SET',
  'NOZZLE',
  'HEAD',
  'SCREW BARREL REPAIRING',
  'SCREW REPAIRING',
  'BARREL REFURBISHING'
];

const SCREW_RAW_MATERIALS = [
  'EN41B (Alloy Steel)',
  'EN41B (Musco Make)',
  'H13 (Tool Steel)',
  'H13 (Tools Steel - Imported Material)'
];

const BARREL_RAW_MATERIALS = [
  'EN41B (Alloy Steel)',
  'EN41B (Musco Make)',
  'D2 (Tool Steel)',
  'D2 (Tools Steel - Imported Material)'
];

const HARDENING_TYPES = ['Gas Nitriding', 'Vacuum Hardening'];
const HARDENING_DEPTHS = ['Skin Hardness 0.40mm to 0.50mm Layer', 'Through Harden'];
const HARDNESS_VALUES = [
  'Nitriding Hardness 62 to 63 HRC',
  'Vacuum Hardness 58 to 60 HRC'
];

export const QUOTATION_COMPONENT_TEMPLATES = [
  {
    key: 'SCREW',
    shortLabel: '+ SCREW',
    heading: 'SCREW',
    specs: [
      {
        label: 'Screw Barrel Type',
        value: 'Injection',
        inputMode: 'dropdown',
        options: [
          'Injection',
          'Plain',
          'Groovefeed',
          'Vented',
          'Twin Parallel',
          'Twin Conical'
        ],
        included: true
      },
      {
        label: 'Application',
        value: '',
        inputMode: 'manual',
        placeholder: 'Enter machine / application manually...',
        included: false
      },
      {
        label: 'Screw Design',
        value: 'Plain Universal Design for Better Melting & Mixing',
        inputMode: 'dropdown',
        options: [
          'As per your Sample',
          'Plain Universal Design for Better Melting & Mixing',
          'Barrier Design for Better Melting & Mixing',
          'Air Vented Type'
        ],
        included: true
      },
      {
        label: 'Raw Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: SCREW_RAW_MATERIALS,
        included: true
      },
      {
        label: 'Types of Hardening',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: HARDENING_TYPES,
        included: true
      },
      {
        label: 'Hardening Depth',
        value: 'Skin Hardness 0.40mm to 0.50mm Layer',
        inputMode: 'dropdown',
        options: HARDENING_DEPTHS,
        included: true
      },
      {
        label: 'Hardness',
        value: 'Nitriding Hardness 62 to 63 HRC',
        inputMode: 'dropdown',
        options: HARDNESS_VALUES,
        included: true
      }
    ]
  },
  {
    key: 'BIMETALLIC_COATING',
    shortLabel: '+ BIMETALLIC COATING',
    heading: 'BIMETALLIC COATING',
    specs: [
      {
        label: 'Tungsten Carbide Coating',
        value: 'On Screw Flight OD',
        inputMode: 'dropdown',
        options: ['On Screw Flight OD'],
        included: true
      },
      {
        label: 'Coating Depth',
        value: '2000 Micron',
        inputMode: 'dropdown',
        options: ['2000 Micron'],
        included: true
      },
      {
        label: 'Tungsten Powder %',
        value: '20-30%',
        inputMode: 'dropdown',
        options: ['20-30%', '60-70%'],
        included: true
      },
      {
        label: 'Coating Length',
        value: 'Entire Length Coating',
        inputMode: 'select_or_manual',
        options: ['Entire Length Coating'],
        placeholder: 'Enter custom coating length (e.g. Metering Single Zone 600mm)',
        included: true
      },
      {
        label: 'Coating Performance',
        value: '2x to 3x Time Better Compare to Nitride Screw',
        inputMode: 'dropdown',
        options: ['2x to 3x Time Better Compare to Nitride Screw'],
        included: true
      },
      {
        label: 'Hardness',
        value: '63 to 65 HRC',
        inputMode: 'dropdown',
        options: ['63 to 65 HRC'],
        included: true
      }
    ]
  },
  {
    key: 'HARD_CHROME_PLATING',
    shortLabel: '+ HARD CHROME',
    heading: 'HARD CHROME PLATING ON SCREW',
    specs: [
      {
        label: 'Description',
        value:
          'Hard Chrome Plating on Screw for wear resistance, low friction, and corrosion resistance.',
        inputMode: 'manual',
        included: true
      },
      {
        label: 'Plating Process',
        value: 'Hard Chrome Electroplating',
        inputMode: 'dropdown',
        options: ['Hard Chrome Electroplating'],
        included: true
      },
      {
        label: 'Hardness',
        value: '60-65 HRC (approx. 1000HV)',
        inputMode: 'dropdown',
        options: ['60-65 HRC (approx. 1000HV)'],
        included: true
      },
      {
        label: 'Chrome Thickness',
        value: '0.05–0.15 mm (50–150 µm), as required (We will do 50-60µm Only)',
        inputMode: 'dropdown',
        options: ['0.05–0.15 mm (50–150 µm), as required (We will do 50-60µm Only)'],
        included: true
      },
      {
        label: 'Dimensional Control',
        value: 'Maintained as per drawing or tolerance',
        inputMode: 'dropdown',
        options: ['Maintained as per drawing or tolerance'],
        included: true
      }
    ]
  },
  {
    key: 'RING_PLUNGER_SET',
    shortLabel: '+ RING PLUNGER',
    heading: 'RING PLUNGER SET',
    specs: [
      {
        label: 'Raw Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: SCREW_RAW_MATERIALS,
        included: true
      },
      {
        label: 'Types of Hardening',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: HARDENING_TYPES,
        included: true
      },
      {
        label: 'Hardening Depth',
        value: 'Skin Hardness 0.40mm to 0.50mm Layer',
        inputMode: 'dropdown',
        options: HARDENING_DEPTHS,
        included: true
      },
      {
        label: 'Hardness',
        value: 'Nitriding Hardness 62 to 63 HRC',
        inputMode: 'dropdown',
        options: HARDNESS_VALUES,
        included: true
      }
    ]
  },
  {
    key: 'BARREL',
    shortLabel: '+ BARREL',
    heading: 'BARREL',
    specs: [
      {
        label: 'Raw Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: BARREL_RAW_MATERIALS,
        included: true
      },
      {
        label: 'Types of Hardening',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: HARDENING_TYPES,
        included: true
      },
      {
        label: 'Hardening Depth',
        value: 'Skin Hardness 0.40mm to 0.50mm Layer',
        inputMode: 'dropdown',
        options: HARDENING_DEPTHS,
        included: true
      },
      {
        label: 'Hardness',
        value: 'Nitriding Hardness 62 to 63 HRC',
        inputMode: 'dropdown',
        options: HARDNESS_VALUES,
        included: true
      },
      {
        label: 'Thermocouple Hole/Tap',
        value: 'As per your Sample or As per Standard',
        inputMode: 'dropdown',
        options: ['As per your Sample or As per Standard'],
        included: true
      },
      {
        label: 'Heating Zone',
        value: 'As per your Sample or As per Standard',
        inputMode: 'dropdown',
        options: ['As per your Sample or As per Standard'],
        included: true
      }
    ]
  },
  {
    key: 'BIMETALLIC_BARREL_SPIN_CAST',
    shortLabel: '+ SPIN CAST BARREL',
    heading: 'BIMETALLIC BARREL: (SPIN CAST)',
    specs: [
      {
        label: 'Barrel Base Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: ['EN41B (Alloy Steel)', 'EN41B (40% Cr Steel)'],
        included: true
      },
      {
        label: 'Barrel Type',
        value: 'Bimetallic Spin Cast Barrel',
        inputMode: 'dropdown',
        options: ['Bimetallic Spin Cast Barrel'],
        included: true
      },
      {
        label: 'Inner Layer',
        value: 'Centrifugally Spin-Cast Tungsten Carbide (WC) Alloy Layer',
        inputMode: 'dropdown',
        options: ['Centrifugally Spin-Cast Tungsten Carbide (WC) Alloy Layer'],
        included: true
      },
      {
        label: 'Tungsten Powder % for Inner Layer',
        value: '30-40%',
        inputMode: 'dropdown',
        options: ['30-40%'],
        included: true
      },
      {
        label: 'Inner Layer Thickness',
        value: '4 to 5mm',
        inputMode: 'dropdown',
        options: ['4 to 5mm'],
        included: true
      },
      {
        label: 'Types of Hardening',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: ['Gas Nitriding'],
        included: true
      },
      {
        label: 'Hardening Depth',
        value: 'Skin Hardness 0.50mm to 0.60mm Layer',
        inputMode: 'dropdown',
        options: ['Skin Hardness 0.50mm to 0.60mm Layer'],
        included: true
      },
      {
        label: 'Hardness',
        value: 'Nitriding Hardness 64 to 65 HRC',
        inputMode: 'dropdown',
        options: ['Nitriding Hardness 64 to 65 HRC'],
        included: true
      },
      {
        label: 'Thermocouple Hole/Tap',
        value: 'As per your Sample or As per Standard',
        inputMode: 'dropdown',
        options: ['As per your Sample or As per Standard'],
        included: true
      },
      {
        label: 'Heating Zone',
        value: 'As per your Sample or As per Standard',
        inputMode: 'dropdown',
        options: ['As per your Sample or As per Standard'],
        included: true
      }
    ]
  },
  {
    key: 'BIMETALLIC_BARREL_LINNER',
    shortLabel: '+ LINNER BARREL',
    heading: 'BIMETALLIC BARREL: (LINNER BASED)',
    specs: [
      {
        label: 'Barrel Base Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: ['EN41B (Alloy Steel)', 'EN41B (40% Cr Steel)'],
        included: true
      },
      {
        label: 'Barrel Type',
        value: 'Tool Steel Linner Based Barrel',
        inputMode: 'dropdown',
        options: ['Tool Steel Linner Based Barrel'],
        included: true
      },
      {
        label: 'Inner Layer',
        value: 'Tools Steel Linner',
        inputMode: 'dropdown',
        options: ['Tools Steel Linner'],
        included: true
      },
      {
        label: 'Inner Layer Thickness',
        value: '8 to 12mm',
        inputMode: 'dropdown',
        options: ['8 to 12mm'],
        included: true
      },
      {
        label: 'Hardening for Barrel',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: ['Gas Nitriding'],
        included: true
      },
      {
        label: 'Inner Linner Base Material',
        value: 'D2 (Tools Steel - Imported Material)',
        inputMode: 'dropdown',
        options: ['D2 (Tools Steel - Imported Material)'],
        included: true
      },
      {
        label: 'Hardening Depth for Linner',
        value: 'Through Harden',
        inputMode: 'dropdown',
        options: ['Through Harden'],
        included: true
      },
      {
        label: 'Hardening for Linner',
        value: 'Vacuum Hardness 58 to 60 HRC',
        inputMode: 'dropdown',
        options: ['Vacuum Hardness 58 to 60 HRC'],
        included: true
      },
      {
        label: 'Linner Length',
        value: 'Entire Length of Barrel',
        inputMode: 'select_or_manual',
        options: ['Entire Length of Barrel'],
        placeholder: 'Enter custom linner length...',
        included: true
      },
      {
        label: 'Thermocouple Hole/Tap',
        value: 'As per your Sample or As per Standard',
        inputMode: 'dropdown',
        options: ['As per your Sample or As per Standard'],
        included: true
      },
      {
        label: 'Heating Zone',
        value: 'As per your Sample or As per Standard',
        inputMode: 'dropdown',
        options: ['As per your Sample or As per Standard'],
        included: true
      }
    ]
  },
  {
    key: 'HEAD',
    shortLabel: '+ HEAD',
    heading: 'HEAD',
    specs: [
      {
        label: 'Raw Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: BARREL_RAW_MATERIALS,
        included: true
      },
      {
        label: 'Types of Hardening',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: HARDENING_TYPES,
        included: true
      },
      {
        label: 'Hardening Depth',
        value: 'Skin Hardness 0.40mm to 0.50mm Layer',
        inputMode: 'dropdown',
        options: HARDENING_DEPTHS,
        included: true
      },
      {
        label: 'Hardness',
        value: 'Nitriding Hardness 62 to 63 HRC',
        inputMode: 'dropdown',
        options: HARDNESS_VALUES,
        included: true
      }
    ]
  },
  {
    key: 'NOZZLE',
    shortLabel: '+ NOZZLE',
    heading: 'NOZZLE',
    specs: [
      {
        label: 'Raw Material',
        value: 'EN41B (Alloy Steel)',
        inputMode: 'dropdown',
        options: BARREL_RAW_MATERIALS,
        included: true
      },
      {
        label: 'Types of Hardening',
        value: 'Gas Nitriding',
        inputMode: 'dropdown',
        options: HARDENING_TYPES,
        included: true
      },
      {
        label: 'Hardening Depth',
        value: 'Skin Hardness 0.40mm to 0.50mm Layer',
        inputMode: 'dropdown',
        options: HARDENING_DEPTHS,
        included: true
      },
      {
        label: 'Hardness',
        value: 'Nitriding Hardness 62 to 63 HRC',
        inputMode: 'dropdown',
        options: HARDNESS_VALUES,
        included: true
      }
    ]
  }
];

export function buildComponentSection(templateKey) {
  const tpl = QUOTATION_COMPONENT_TEMPLATES.find((t) => t.key === templateKey);
  if (!tpl) return { heading: '', specs: [] };
  return {
    heading: tpl.heading,
    specs: tpl.specs.map((sp) => ({
      label: sp.label,
      value: sp.value,
      included: sp.included !== false
    }))
  };
}

export function findComponentParamMeta(sectionHeading, paramLabel) {
  const normHeading = String(sectionHeading || '')
    .trim()
    .replace(/:$/, '')
    .toUpperCase();
  const normLabel = String(paramLabel || '')
    .trim()
    .replace(/:$/, '')
    .toLowerCase();
  if (!normLabel) return null;

  const matchedTemplate = QUOTATION_COMPONENT_TEMPLATES.find(
    (t) => t.heading.toUpperCase() === normHeading
  );
  if (matchedTemplate) {
    const found = matchedTemplate.specs.find(
      (s) => s.label.toLowerCase() === normLabel
    );
    if (found) return found;
  }

  for (const tpl of QUOTATION_COMPONENT_TEMPLATES) {
    const found = tpl.specs.find((s) => s.label.toLowerCase() === normLabel);
    if (found) return found;
  }
  return null;
}

export function stripDiameterPrefix(headingType) {
  return String(headingType || '')
    .trim()
    .replace(/^Ø\s*[A-Z0-9.-]+\s*MM\s+/i, '')
    .trim()
    .toUpperCase();
}

export function buildDiameterHeading(diameter, headingType) {
  const cleanDia = String(diameter || '')
    .trim()
    .toUpperCase()
    .replace(/^Ø/, '')
    .replace(/MM$/i, '')
    .trim();
  const baseType = stripDiameterPrefix(headingType);
  const effectiveDia = cleanDia || (baseType ? DEFAULT_DIAMETER : '');
  if (effectiveDia && baseType) return `Ø${effectiveDia}MM ${baseType}`;
  if (effectiveDia) return `Ø${effectiveDia}MM`;
  return baseType;
}

export function getMainHeadingOptions(diameter = DEFAULT_DIAMETER) {
  const dia = String(diameter || '').trim() || DEFAULT_DIAMETER;
  return MAIN_HEADING_TYPES.map((type) => buildDiameterHeading(dia, type));
}
