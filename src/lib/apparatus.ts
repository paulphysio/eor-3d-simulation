// Parts of the UNIPORT core-flood rig, as described and photographed in Chapter 3 of the thesis
// (section 3.1.2 Equipment, 3.2 Methodology, Figs 3.3–3.15). Order = the order they are used in the procedure.
import { FloodRun, CORES, CRUDE, FLUIDS, STEAM_PROPS } from './labData'

export type PartId =
  | 'core-plug' | 'saturator' | 'pycnometer' | 'viscometer' | 'water-bath'
  | 'sleeve' | 'holder' | 'n2' | 'ob-gauge'
  | 'accumulator' | 'diaphragm' | 'pump' | 'dp-gauge' | 'cylinder'
  | 'boiler' | 'firebox' | 'camp-gas'

export type PartGroup = 'Preparation' | 'Core holder' | 'Injection & measurement' | 'Steam line'

export interface Part {
  id: PartId
  name: string
  group: PartGroup
  source: string
  role: string
  text: string
  specs: [string, string][]
}

const A = CORES[0]
const [DPFA, XG] = FLUIDS

export const PARTS: Part[] = [
  {
    id: 'core-plug', name: 'Core plug', group: 'Preparation', source: 'Tables 4.10–4.11',
    role: 'The rock being flooded',
    text: 'A field-consolidated sandy-shale plug (taken from a reservoir rock sample, not made in the lab). Its length and the average of its top and bottom diameters were read with a vernier caliper to get the bulk volume, Vb = πD²h/4. Permeability came from brine flow through a permeameter using Darcy’s steady-state law.',
    specs: [['Length', `${A.lengthCm} cm`], ['Diameter', `${A.diameterCm} cm`], ['Bulk volume', `${A.bulkVolumeCc} cc`], ['Porosity', `${A.porosityPct} %`], ['Permeability', `${A.permeabilityMd} mD`], ['Rock type', 'Sandy shale']],
  },
  {
    id: 'saturator', name: 'Core saturator', group: 'Preparation', source: 'Fig 3.4',
    role: 'Fills the pores with brine',
    text: 'Pressurises the plug and saturates it with brine. The plug was weighed dry, held in brine at about 2000 psia for roughly two days, then weighed again. The weight gained divided by the brine density is the pore volume; pore volume over bulk volume is the porosity.',
    specs: [['Brine', '30 g NaCl per 1000 cm³'], ['Pressure', '≈ 2000 psia'], ['Duration', '≈ 2 days'], ['Dry → saturated (A)', `${A.dryWeightG} → 145.74 g`], ['Pore volume (A)', `${A.poreVolumeCc} cc`]],
  },
  {
    id: 'pycnometer', name: 'Pycnometer (density bottle)', group: 'Preparation', source: 'Fig 3.12 · Table 4.12',
    role: 'Density and API gravity',
    text: 'Weighed empty, then filled with distilled water, then with the sample. The ratio of the two net weights is the specific gravity, and °API = 141.5 / γ − 131.5.',
    specs: [['Crude specific gravity', CRUDE.specificGravity.toFixed(4)], ['Crude API', `${CRUDE.api} °API`], ['Palm-ash alkali', `${DPFA.densityKgM3} kg/m³`], ['Xanthan solution', `${XG.densityKgM3} kg/m³`]],
  },
  {
    id: 'viscometer', name: 'U-tube viscometer', group: 'Preparation', source: 'Fig 3.13 · Tables 4.13, 4.15',
    role: 'Viscosity of every fluid',
    text: 'A Cannon U-tube viscometer (serial 150/601B). The sample is drawn above the upper mark and timed as it drains to the lower mark. Efflux time × viscometer constant gives kinematic viscosity; × density gives dynamic viscosity.',
    specs: [['Viscometer constant', '0.0364'], ['Crude efflux time', '12,606 s'], ['Crude at 29 °C', `${CRUDE.viscosityCp.toFixed(1)} cP`], ['Xanthan solution', `${XG.viscosityCp} cP`], ['Palm-ash alkali', `${DPFA.viscosityCp} cP`]],
  },
  {
    id: 'water-bath', name: 'Water bath', group: 'Preparation', source: 'Fig 3.10 · §3.2.5',
    role: 'Heats the chemicals',
    text: 'Heats fluids in a beaker to a preset temperature; the chemicals were brought to 50 °C or 80 °C before being loaded into the accumulator (camp gas was also used in its place, Fig 3.9). The alkali was made from 5 g palm burnt ash and 10 mL dry gin in 1000 mL distilled water, stirred at 40 °C with a magnetic stirrer.',
    specs: [['Flood temperatures', '50 °C and 80 °C'], ['Boiling point', `alkali ${DPFA.boilingPointC} °C · xanthan ${XG.boilingPointC} °C`], ['Batch per flood', '1000 mL']],
  },
  {
    id: 'sleeve', name: 'Rubber sleeve', group: 'Core holder', source: '§3.2 (h) step f',
    role: 'Seals the plug',
    text: 'The saturated plug is pushed into a rubber sleeve (the report’s “rubber butt”) before it goes into the core holder, which is then sealed airtight. Nitrogen pressure squeezes the sleeve onto the rock, so the injected fluid has to travel through the pores instead of around the plug.',
    specs: [['Seal', 'Airtight'], ['Confining pressure', '1000–1500 psi']],
  },
  {
    id: 'holder', name: 'Core holder (“core scheme”)', group: 'Core holder', source: 'Fig 3.5',
    role: 'Houses the plug under pressure',
    text: 'The full assembly that holds the sleeved plug during flooding and traps the overburden pressure from the nitrogen cylinder. Flanged end caps carry the inlet and outlet end stems; the overburden gauge sits on top.',
    specs: [['Inlet', 'Accumulator or steam line'], ['Outlet', 'Measuring cylinder'], ['Gauges', 'Overburden + differential pressure']],
  },
  {
    id: 'n2', name: 'Nitrogen cylinder', group: 'Core holder', source: 'Fig 3.3',
    role: 'Overburden pressure',
    text: 'Compressed nitrogen applies overburden (confining) pressure to the core inside the holder, standing in for the weight of rock above a reservoir. The valve was opened and pressure allowed to build before flooding. The report notes that overburden pressure had a strong effect on the efficiency of the whole flood.',
    specs: [['50 °C chemical floods', '1500 psi'], ['80 °C chemical floods', '1000 psi']],
  },
  {
    id: 'ob-gauge', name: 'Overburden pressure gauge', group: 'Core holder', source: 'Fig 3.5',
    role: 'Reads confining pressure',
    text: 'Mounted on the core holder; reads the nitrogen pressure squeezing the sleeve.',
    specs: [],
  },
  {
    id: 'accumulator', name: 'Accumulator', group: 'Injection & measurement', source: 'Fig 3.6',
    role: 'Holds and pressurises the injectant',
    text: 'A steel and fibre-composite cylinder that holds the fluid to be injected and pressurises it towards the core. It was first charged with crude, which was driven into the plug until the first drop of oil appeared at the outlet: the brine pushed out equals the oil originally in place (OOIP), and pore volume minus OOIP gives the irreducible water. Then 1000 mL of hot chemical was loaded for the tertiary flood.',
    specs: [['Charge per flood', '1000 mL']],
  },
  {
    id: 'diaphragm', name: 'Teflon diaphragm', group: 'Injection & measurement', source: 'Fig 3.6',
    role: 'Separates drive water from injectant',
    text: 'An elastic Teflon diaphragm inside the accumulator keeps the pump’s drive water apart from the fluid being injected. Water pumped in behind it pushes the injectant out of the front, so the pump never touches the crude or the chemicals.',
    specs: [['Material', 'Teflon (elastic)']],
  },
  {
    id: 'pump', name: 'Heskel pump', group: 'Injection & measurement', source: 'Fig 3.7',
    role: 'Drives the flood',
    text: 'A positive-displacement pump rated at 1.5 GPM. It pumps water into the rear of the accumulator, behind the diaphragm, which displaces the injected fluid down through the core sample.',
    specs: [['Rating', '1.5 GPM'], ['Measured flood rates', '50.5–135 mL/min']],
  },
  {
    id: 'dp-gauge', name: 'Differential pressure gauge', group: 'Injection & measurement', source: 'Fig 3.5',
    role: 'Pressure drop across the core',
    text: 'Reads the pressure difference between the inlet and outlet of the core holder. With the flow rate, fluid viscosity and plug dimensions, Darcy’s law ties this to how easily fluid moves through the rock.',
    specs: [['Range across the floods', '0.49–0.66 psi']],
  },
  {
    id: 'cylinder', name: 'Measuring cylinder', group: 'Injection & measurement', source: 'Fig 3.11',
    role: 'Measures the oil produced',
    text: 'Collects the effluent at the outlet. The oil volume collected over the flood, divided by the OOIP, is the recovery efficiency reported in Tables 4.16–4.19.',
    specs: [['Range across the floods', '6.94–9.71 mL of oil']],
  },
  {
    id: 'boiler', name: 'Steam generator', group: 'Steam line', source: 'Fig 3.8 · Table 4.18',
    role: 'Makes the steam',
    text: 'A locally fabricated, high pressure and temperature rated carbon-steel steam generator with a cylindrical boiler. Water is pumped in and heated (to about 105 °C in the procedure), pressurised, and the steam flows through an insulated conduit into the core.',
    specs: [['Injection temperature', `${STEAM_PROPS.tempC} °C`], ['Injection pressure', `${STEAM_PROPS.pressurePsi} psi`], ['Steam quality', `${STEAM_PROPS.qualityPct} %`], ['Injection rate', `${STEAM_PROPS.rateMlMin} mL/min`], ['Heat of steam', `${STEAM_PROPS.heatBtuLb} Btu/lb`]],
  },
  {
    id: 'firebox', name: 'Insulated firebox & burner', group: 'Steam line', source: 'Figs 3.8, 3.14',
    role: 'Heats the boiler',
    text: 'The boiler stands in an insulated firebox over a gas burner: the “gas-powered firing system” in the description of the setup.',
    specs: [['Fuel', 'Camp gas (LPG)']],
  },
  {
    id: 'camp-gas', name: 'Camp gas cylinder', group: 'Steam line', source: 'Fig 3.9',
    role: 'Fuel',
    text: 'Bottled cooking gas that fires the steam generator’s burner. It was also used in place of the water bath to bring the chemicals up to the flood temperature.',
    specs: [['Fuel', 'LPG']],
  },
]

export const PART = Object.fromEntries(PARTS.map(p => [p.id, p])) as Record<PartId, Part>

/** Values that depend on the flood currently selected. */
export function liveSpecs(id: PartId, run: FloodRun): [string, string][] {
  const chem = run.method === 'Hot chemical'
  const ob = chem ? (run.tempC <= 50 ? '1500 psi' : '1000 psi') : 'not reported for this run'
  switch (id) {
    case 'n2': case 'ob-gauge': case 'sleeve': return [[`Overburden · ${run.short}`, ob]]
    case 'dp-gauge': return [[`ΔP · ${run.short}`, `${run.diffPressurePsi} psi`]]
    case 'pump': return [[`Flow rate · ${run.short}`, `${run.flowRateMlMin} mL/min`]]
    case 'cylinder': return [[`Oil recovered · ${run.short}`, `${run.oilRecoveredMl} mL of ${run.ooipCc} cc`], ['Recovery efficiency', `${run.recoveryPct.toFixed(2)} %`]]
    case 'accumulator': return [[`OOIP · ${run.short}`, `${run.ooipCc} cc`], ['Irreducible water', `${run.swiCc} cc`], ['Pore volume used', `${run.poreVolumeCc} cc`]]
    case 'holder': return [[`Injecting · ${run.short}`, run.method === 'Steam' ? 'steam from the generator' : `${run.fluid} at ${run.tempC} °C`]]
    default: return []
  }
}
