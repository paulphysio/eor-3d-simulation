// ─────────────────────────────────────────────────────────────────────────────
// Field-scale proxy of the alkali–polymer flood at 80 °C
// Data: 200 Eclipse runs by the project team (516_project/input.xlsx, output.xlsx).
//   Inputs  X1–X4 producer bottom-hole pressures (1000–3250 psi), X5 water
//           injection rate (10,000–100,000 STB/day), X6 surfactant concentration
//           (the palm-frond-ash alkali), X7 polymer concentration (xanthan gum),
//           both 1–100 in the simulator's input units. Temperature fixed at 80 °C.
//   Output  FOTP, field oil total production: 0.68–5.89 million STB (mean 3.70).
// Model: random forest (100 trees, 3 inputs per split, min leaf 4) trained on all
// 200 runs; five-fold cross-validated R² = 0.84. Exported to chemForest.json.
// Not recorded with the data (so not shown as fact on the site): the units of the
// concentrations, the grid size and the simulated period.
// ─────────────────────────────────────────────────────────────────────────────
import { heatInjectionMMBtuD } from './physics'
import FOREST from './chemForest.json'

export interface SimInputs {
  injectionRate: number // X5  STB/day
  alkaliConc: number    // X6  simulator units (surfactant option)
  polymerConc: number   // X7  simulator units
  bhpP1: number         // X1  psi
  bhpP2: number         // X2
  bhpP3: number         // X3
  bhpP4: number         // X4
  // Fixed in the Eclipse ensemble; kept for the 3D view only.
  injI: number
  injJ: number
  p1I: number
  p1J: number
  temperature: number   // °C, constant 80
}

export interface SimOutputs {
  fotp: number        // field oil total production, million STB
  copNorm: number     // 0–1 position in the ensemble range
  heatMMBtuD: number  // derived heat rate to raise the injectant to 80 °C
  heatPerOil: number  // MMBtu/d per million STB of FOTP
}

export type ParamKey = 'injectionRate' | 'alkaliConc' | 'polymerConc' | 'bhpP1' | 'bhpP2' | 'bhpP3' | 'bhpP4'

export interface ParamMeta {
  key: ParamKey
  x: string
  label: string
  unit: string
  min: number
  max: number
  step: number
  group: 'injection' | 'chemistry' | 'producers'
  help: string
}

export const PARAMS: ParamMeta[] = [
  { key: 'injectionRate', x: 'X5', label: 'Water injection rate', unit: 'STB/d', min: 10000, max: 100000, step: 1000, group: 'injection',
    help: 'Rate of the heated alkali–polymer solution into INJ-1. In the 200-run ensemble, cumulative oil rose with rate (correlation 0.55).' },
  { key: 'alkaliConc', x: 'X6', label: 'Alkali concentration', unit: '', min: 1, max: 100, step: 1, group: 'chemistry',
    help: 'Palm-frond-ash alkali, modelled with Eclipse’s surfactant option because the soap it forms in the crude acts as a surfactant. Simulator input units (1–100). Oil fell sharply between about 20 and 30.' },
  { key: 'polymerConc', x: 'X7', label: 'Polymer concentration', unit: '', min: 1, max: 100, step: 1, group: 'chemistry',
    help: 'Xanthan gum, modelled with Eclipse’s polymer option. Simulator input units (1–100). Oil fell gradually between about 15 and 60.' },
  { key: 'bhpP1', x: 'X1', label: 'Producer 1 BHP', unit: 'psi', min: 1000, max: 3250, step: 50, group: 'producers',
    help: 'Flowing bottom-hole pressure. Each producer pressure had only about 3 % of the influence in the ensemble.' },
  { key: 'bhpP2', x: 'X2', label: 'Producer 2 BHP', unit: 'psi', min: 1000, max: 3250, step: 50, group: 'producers', help: 'Flowing bottom-hole pressure of producer 2.' },
  { key: 'bhpP3', x: 'X3', label: 'Producer 3 BHP', unit: 'psi', min: 1000, max: 3250, step: 50, group: 'producers', help: 'Flowing bottom-hole pressure of producer 3.' },
  { key: 'bhpP4', x: 'X4', label: 'Producer 4 BHP', unit: 'psi', min: 1000, max: 3250, step: 50, group: 'producers', help: 'Flowing bottom-hole pressure of producer 4.' },
]

export const PARAM_BY_KEY = Object.fromEntries(PARAMS.map(p => [p.key, p])) as Record<ParamKey, ParamMeta>

export const COP_RANGE = { min: 0.68, max: 5.89, mean: 3.70 } // FOTP, million STB
export const ENSEMBLE = { runs: 200, cvR2: 0.84, paperCvR2: 0.83 }

const FIXED = { injI: 5, injJ: 5, p1I: 2, p1J: 2, temperature: 80 }

// ── Presets (values are this forest's predictions) ───────────────────────────
export const DEFAULT_PARAMS: SimInputs = {
  injectionRate: 55000, alkaliConc: 50, polymerConc: 50,
  bhpP1: 2150, bhpP2: 2150, bhpP3: 2150, bhpP4: 2150, ...FIXED,
}
export const OPTIMAL_PARAMS: SimInputs = { ...DEFAULT_PARAMS, injectionRate: 100000, alkaliConc: 5, polymerConc: 5 }
const LOW_CONC: SimInputs = { ...DEFAULT_PARAMS, alkaliConc: 10, polymerConc: 10 }
const CONCENTRATED: SimInputs = { ...DEFAULT_PARAMS, alkaliConc: 90, polymerConc: 90 }

export const PRESETS = [
  { id: 'base', name: 'Mid-range concentration', tag: '55k STB/d · 50 / 50', inputs: DEFAULT_PARAMS, blurb: 'Every input at the middle of the ensemble range.' },
  { id: 'low', name: 'Low concentration', tag: '55k STB/d · 10 / 10', inputs: LOW_CONC, blurb: 'Same rate, low alkali and polymer concentration.' },
  { id: 'opt', name: 'High rate, low concentration', tag: '100k STB/d · 5 / 5', inputs: OPTIMAL_PARAMS, blurb: 'Highest rate with the lowest alkali and polymer concentrations: the direction the ensemble favoured.' },
  { id: 'conc', name: 'High concentration', tag: '55k STB/d · 90 / 90', inputs: CONCENTRATED, blurb: 'Same rate, high alkali and polymer concentration.' },
] as const

// ── Validation ───────────────────────────────────────────────────────────────
export function validateInputs(inputs: Partial<SimInputs>): SimInputs {
  const out: SimInputs = { ...DEFAULT_PARAMS }
  for (const p of PARAMS) {
    const v = inputs[p.key]
    if (typeof v === 'number' && Number.isFinite(v)) out[p.key] = Math.max(p.min, Math.min(p.max, v))
  }
  return out
}

// ── Random forest ────────────────────────────────────────────────────────────
type Node = number[] // leaf: [-1, value]; split: [feature, threshold, left, right]
const TREES = (FOREST as unknown as { trees: Node[][] }).trees
const vec = (i: SimInputs) => [i.bhpP1, i.bhpP2, i.bhpP3, i.bhpP4, i.injectionRate, i.alkaliConc, i.polymerConc]
function predictTree(nodes: Node[], x: number[]) {
  let n = nodes[0]
  while (n[0] >= 0) n = nodes[x[n[0]] <= n[1] ? n[2] : n[3]]
  return n[1]
}
export function predictFOTP(inputs: SimInputs) {
  const x = vec(inputs)
  let s = 0
  for (const t of TREES) s += predictTree(t, x)
  return s / TREES.length
}

const norm = (v: number, min: number, max: number) => Math.max(0, Math.min(1, (v - min) / (max - min)))

export function simulate(raw: SimInputs): SimOutputs {
  const inputs = validateInputs(raw)
  const fotp = predictFOTP(inputs)
  const heat = heatInjectionMMBtuD(inputs.injectionRate, FIXED.temperature, 0)
  return { fotp, copNorm: norm(fotp, COP_RANGE.min, COP_RANGE.max), heatMMBtuD: heat, heatPerOil: heat / fotp }
}

/** One-at-a-time sensitivity: swing each input ±10 % of its range. */
export function sensitivity(inputs: SimInputs) {
  const base = predictFOTP(inputs)
  return PARAMS.map(p => {
    const d = (p.max - p.min) * 0.1
    const hi = predictFOTP({ ...inputs, [p.key]: Math.min(p.max, inputs[p.key] + d) })
    const lo = predictFOTP({ ...inputs, [p.key]: Math.max(p.min, inputs[p.key] - d) })
    return { key: p.key, x: p.x, label: p.label, up: ((hi - base) / base) * 100, down: ((lo - base) / base) * 100 }
  }).sort((a, b) => Math.max(Math.abs(b.up), Math.abs(b.down)) - Math.max(Math.abs(a.up), Math.abs(a.down)))
}

/** FOTP across two inputs (others held), for the response map. */
export function responseGrid(inputs: SimInputs, xKey: ParamKey, yKey: ParamKey, n = 24) {
  const px = PARAM_BY_KEY[xKey], py = PARAM_BY_KEY[yKey]
  const cells: { x: number; y: number; v: number }[] = []
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = px.min + (px.max - px.min) * (i / (n - 1))
    const y = py.min + (py.max - py.min) * (j / (n - 1))
    cells.push({ x, y, v: predictFOTP({ ...inputs, [xKey]: x, [yKey]: y }) })
  }
  return cells
}

/** Producer locations on the 10 × 10 display grid (five-spot mirrored about the centre). */
export function producerCells(i: SimInputs): [number, number][] {
  const a = i.p1I, b = i.p1J
  return [[a, b], [11 - a, b], [a, 11 - b], [11 - a, 11 - b]]
}

// ── Saved scenarios (browser-local) ──────────────────────────────────────────
const KEY = 'eor-scenarios-chem'
export function getScenarios(): Record<string, { inputs: SimInputs; timestamp: number }> {
  try {
    if (typeof window === 'undefined') return {}
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch { return {} }
}
export function saveScenario(name: string, inputs: SimInputs) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...getScenarios(), [name]: { inputs, timestamp: Date.now() } })) } catch {}
}
export function loadScenario(name: string): SimInputs | null {
  const s = getScenarios()[name]
  return s ? validateInputs(s.inputs) : null
}
export function deleteScenario(name: string) {
  try { const s = getScenarios(); delete s[name]; localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
}
