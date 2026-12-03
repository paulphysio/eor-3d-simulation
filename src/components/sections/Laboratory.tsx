'use client'
import { Suspense, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import { Play, Pause, RotateCcw, Thermometer, Waves, Gauge, Droplet, Flame, Tag, Wrench, ChevronLeft, ChevronRight, MousePointerClick, Boxes, X } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell as RCell, ReferenceLine } from 'recharts'
import { FLOODS, FLUIDS, CORES, CRUDE, STEAM_PROPS, FloodRun, CHART } from '../../lib/labData'
import { floodDerived, oilViscosityCp, mobilityRatio, HEAT_NOTE, displacingViscosity, instability, recoveredAt } from '../../lib/physics'
import { SectionHeader, Reveal, Toggle, CanvasFallback, Note, InfoTip, useIsNarrow, Segmented } from '../ui'
import { PARTS, PART, PartId, PartGroup, liveSpecs } from '../../lib/apparatus'
import type { RigMode } from '../three/CoreFloodScene'

const CoreFloodScene = dynamic(() => import('../three/CoreFloodScene'), { ssr: false, loading: () => <CanvasFallback label="Assembling core-flood rig" /> })

const GROUPS: { title: string; keys: FloodRun['key'][] }[] = [
  { title: 'Hot chemical', keys: ['XG-80', 'XG-50', 'DPFA-80', 'DPFA-50'] },
  { title: 'Baselines', keys: ['STEAM-120', 'HW-80', 'HW-50'] },
]

export default function Laboratory() {
  const narrow = useIsNarrow()
  const [key, setKey] = useState<FloodRun['key']>('XG-80')
  const run = FLOODS.find(f => f.key === key)!
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [labels, setLabels] = useState(true)
  const [mode, setMode] = useState<RigMode>('replay')
  const [explode, setExplode] = useState(0)
  const [sel, setSel] = useState<PartId | null>(null)
  const explore = mode === 'explore'
  const selIdx = sel ? PARTS.findIndex(p => p.id === sel) : -1
  const step = (d: number) => setSel(PARTS[(selIdx + d + PARTS.length) % PARTS.length].id)
  useEffect(() => { if (explore) setPlaying(false); else setSel(null) }, [explore])
  useEffect(() => {
    if (!explore) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return
      if (e.key === 'Escape') setSel(null)
      if (e.key === 'ArrowRight') setSel(s => PARTS[((s ? PARTS.findIndex(p => p.id === s) : -1) + 1) % PARTS.length].id)
      if (e.key === 'ArrowLeft') setSel(s => PARTS[((s ? PARTS.findIndex(p => p.id === s) : 0) - 1 + PARTS.length) % PARTS.length].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [explore])

  useEffect(() => { setT(0); setPlaying(true) }, [key])
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => setT(v => { const n = v + 0.01; if (n >= 1) { setPlaying(false); return 1 } return n }), 60)
    return () => clearInterval(id)
  }, [playing])

  const d = floodDerived(run)
  const M = run.method === 'Steam' ? null : mobilityRatio(oilViscosityCp(run.tempC), displacingViscosity(run))
  const ins = instability(run)
  const vol = recoveredAt(run, t)

  return (
    <div className="max-w-[1500px] mx-auto px-4 md:px-8 py-10">
      <SectionHeader as="h1" eyebrow="Laboratory evidence · Chapter 4" title={<>Seven core floods, <span className="text-gradient">steam matched at 80 °C</span>.</>}>
        Displacement floods on a 20 % porosity sandy-shale plug saturated with 16.79 °API Niger Delta crude. Pick a run to replay it. The displacement front's shape comes from the mobility ratio of the measured fluids, and the collected volume ends at the measured value.
      </SectionHeader>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Segmented ariaLabel="Laboratory view" value={mode} onChange={setMode} options={[
          { value: 'replay', label: <span className="inline-flex items-center gap-1.5"><Play size={13} />Replay a flood</span> },
          { value: 'explore', label: <span className="inline-flex items-center gap-1.5"><Wrench size={13} />Take the rig apart</span> },
        ]} />
        <span className="text-[12px] text-[var(--ink-3)]">{explore ? 'Every part from Chapter 3, modelled on the photographs in Figs 3.3–3.15. Click a part, or dismantle the rig.' : 'Replay any of the seven measured floods through the rig.'}</span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_300px]">
        {explore && <PartsList sel={sel} onSelect={id => { setSel(id); if (window.matchMedia('(max-width: 1023px)').matches) document.getElementById('rig-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />}
        {/* run picker */}
        <div className={`panel p-3 flex flex-col gap-4 ${explore ? 'hidden' : ''}`}>
          {GROUPS.map(g => (
            <div key={g.title}>
              <div className="eyebrow px-2 mb-2">{g.title}</div>
              <div className="flex flex-col gap-1">
                {g.keys.map(k => {
                  const f = FLOODS.find(x => x.key === k)!
                  const active = k === key
                  return (
                    <button key={k} onClick={() => setKey(k)} className={`focus-ring relative text-left px-3 py-2.5 rounded-xl transition-all ${active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}>
                      {active && <motion.span layoutId="run-ind" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full" style={{ background: f.color }} />}
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[13px] ${active ? 'text-white font-semibold' : 'text-[var(--ink-2)]'}`}>{f.label}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                          <motion.div className="h-full rounded-full" style={{ background: f.color }} initial={{ width: 0 }} whileInView={{ width: `${f.recoveryPct}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.1 }} />
                        </div>
                        <span className="num text-[11px] text-[var(--ink-2)] w-12 text-right">{f.recoveryPct.toFixed(1)}%</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* 3D rig */}
        <div id="rig-panel" className={`panel relative overflow-hidden scroll-mt-20 h-[400px] sm:h-[480px] lg:h-[560px] ${explore ? 'order-1 lg:order-none' : ''}`}>
          <Suspense fallback={<CanvasFallback />}>
            <CoreFloodScene run={run} t={t} labels={labels} mode={mode} explode={explode} selected={sel} onSelect={setSel} />
          </Suspense>
          {explore ? (
            <>
              <div className="absolute z-20 top-3 left-3 glass rounded-xl px-3 py-2 pointer-events-none max-w-[70%]">
                <div className="text-[11px] text-[var(--ink-3)] flex items-center gap-1.5"><MousePointerClick size={12} />Click any part · drag to orbit</div>
                <div className="text-[14px] font-semibold text-white truncate">{sel ? PART[sel].name : 'Core-flood rig, UNIPORT'}</div>
              </div>
              {sel && <button onClick={() => setSel(null)} className="focus-ring absolute z-20 top-3 right-3 glass rounded-xl px-3 py-2 text-[12px] text-[var(--ink-2)] hover:text-white inline-flex items-center gap-1.5"><X size={13} />Whole rig</button>}
              <div className="absolute z-20 bottom-3 left-3 right-3 glass rounded-2xl px-3 py-2.5 flex items-center gap-3">
                <button onClick={() => setExplode(e => (e > 0.5 ? 0 : 1))} className="focus-ring h-10 px-3.5 flex-none rounded-xl bg-[var(--oil)] text-[#1a1004] text-[12.5px] font-semibold inline-flex items-center gap-1.5">
                  <Boxes size={15} />{explode > 0.5 ? 'Assemble' : 'Dismantle'}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-[11px] mb-0.5"><span className="text-[var(--ink-3)]">Assembled</span><span className="text-[var(--ink-3)]">Dismantled</span></div>
                  <input type="range" className="rng" aria-label="Dismantle the rig" min={0} max={1} step={0.01} value={explode} onChange={e => setExplode(parseFloat(e.target.value))}
                    style={{ ['--c' as string]: '#f5a524', ['--track' as string]: `linear-gradient(90deg, #f5a524 ${explode * 100}%, rgba(148,170,210,0.14) ${explode * 100}%)` }} />
                </div>
                <div className="flex-none hidden sm:flex gap-1">
                  <button onClick={() => step(-1)} aria-label="Previous part" className="focus-ring w-9 h-9 rounded-lg grid place-items-center text-[var(--ink-2)] hover:text-white hover:bg-white/5"><ChevronLeft size={16} /></button>
                  <button onClick={() => step(1)} aria-label="Next part" className="focus-ring w-9 h-9 rounded-lg grid place-items-center text-[var(--ink-2)] hover:text-white hover:bg-white/5"><ChevronRight size={16} /></button>
                </div>
              </div>
            </>
          ) : (<>
          <div className="absolute z-20 top-3 left-3 glass rounded-xl px-3 py-2">
            <div className="text-[11px] text-[var(--ink-3)]">Now replaying</div>
            <div className="text-[14px] font-semibold text-white flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: run.color }} />{run.label}</div>
          </div>
          <div className="absolute z-20 top-3 right-3"><Toggle on={labels} onChange={setLabels} label="Labels" icon={<Tag size={12} />} /></div>
          <div className="absolute z-20 bottom-3 left-3 right-3 glass rounded-2xl px-3 py-2.5 flex items-center gap-3">
            <button onClick={() => { if (t >= 1) setT(0); setPlaying(p => !p) }} aria-label={playing ? 'Pause' : 'Play'} className="focus-ring w-10 h-10 flex-none rounded-xl bg-[var(--oil)] text-[#1a1004] grid place-items-center">{playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}</button>
            <button onClick={() => { setT(0); setPlaying(false) }} aria-label="Rewind" className="focus-ring w-8 h-8 rounded-lg grid place-items-center text-[var(--ink-2)] hover:text-white hover:bg-white/5"><RotateCcw size={14} /></button>
            <div className="flex-1">
              <div className="flex justify-between text-[11px] mb-0.5"><span className="text-[var(--ink-3)]">Flood progress</span><span className="num text-white">{vol.toFixed(2)} mL recovered</span></div>
              <input type="range" className="rng" aria-label="Flood progress" min={0} max={1} step={0.001} value={t} onChange={e => { setT(parseFloat(e.target.value)); setPlaying(false) }}
                style={{ ['--c' as string]: run.color, ['--track' as string]: `linear-gradient(90deg, ${run.color} ${t * 100}%, rgba(148,170,210,0.14) ${t * 100}%)` }} />
            </div>
          </div>
          </>)}
        </div>

        {explore && <PartCard sel={sel} run={run} idx={selIdx} onStep={step} onStart={() => setSel(PARTS[0].id)} />}

        {/* readouts */}
        <div className={`flex flex-col gap-3 ${explore ? 'hidden' : ''}`}>
          <div className="panel p-4">
            <div className="eyebrow mb-1">Recovery efficiency</div>
            <div className="flex items-end gap-2">
              <AnimatePresence mode="wait">
                <motion.div key={run.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="font-display text-[48px] font-semibold text-white leading-none num">
                  {((vol / run.ooipCc) * 100).toFixed(1)}<span className="text-[22px] text-[var(--ink-3)]">%</span>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="text-[11.5px] text-[var(--ink-3)] mt-1">Measured final: <b className="text-white num">{run.recoveryPct.toFixed(2)} %</b> · Table {run.table}</div>
          </div>
          <div className="panel p-4 grid grid-cols-2 gap-3 text-[12px]">
            {[
              { i: <Thermometer size={13} />, k: 'Temperature', v: `${run.tempC} °C` },
              { i: <Waves size={13} />, k: 'Flow rate', v: `${run.flowRateMlMin} mL/min` },
              { i: <Gauge size={13} />, k: 'ΔP', v: `${run.diffPressurePsi} psi` },
              { i: <Droplet size={13} />, k: 'OOIP', v: `${run.ooipCc} cc` },
              { i: <Droplet size={13} />, k: 'Soi', v: d.soi.toFixed(3) },
              { i: <Droplet size={13} />, k: 'Sor (after)', v: d.sor.toFixed(3) },
              { i: <Flame size={13} />, k: 'Heat demand', v: `${d.heatKjKg.toFixed(0)} kJ/kg` },
              { i: <Gauge size={13} />, k: 'μ oil @ T', v: `${oilViscosityCp(run.tempC).toFixed(1)} cP` },
            ].map(r => (
              <div key={r.k}>
                <div className="flex items-center gap-1 text-[var(--ink-3)] text-[10.5px]">{r.i}{r.k}</div>
                <div className="num text-white text-[13px]">{r.v}</div>
              </div>
            ))}
          </div>
          <div className="panel p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[12.5px] font-semibold text-white">Front stability</div>
              <InfoTip side="bottom" width={250}>Mobility ratio M = μ<sub>oil</sub>(T) / μ<sub>displacing</sub>, assuming equal end-point relative permeabilities. M ≫ 1 means the injectant fingers through the oil. Xanthan&apos;s 23 cP viscosity is what stabilises the front.</InfoTip>
            </div>
            <div className="num text-[22px] text-white">{M === null ? 'n/a' : M < 10 ? M.toFixed(2) : M.toFixed(0)}<span className="text-[12px] text-[var(--ink-3)] ml-1.5">M</span></div>
            <div className="mt-2 h-2 rounded-full bg-gradient-to-r from-[#1aa883] via-[#d9a441] to-[#e8553a] relative">
              <motion.div className="absolute top-1/2 -mt-[7px] -ml-[7px] w-[14px] h-[14px] rounded-full bg-white border-2 border-[#0a1120]" animate={{ left: `${ins * 100}%` }} transition={{ type: 'spring', stiffness: 160, damping: 20 }} />
            </div>
            <div className="flex justify-between text-[10px] text-[var(--ink-3)] mt-1"><span>Piston-like</span><span>Viscous fingering</span></div>
            {run.method === 'Steam' && <div className="text-[11px] text-[var(--ink-3)] mt-2">Steam fronts are stabilised by condensation; gravity override dominates instead.</div>}
          </div>
        </div>
      </div>

      {/* charts */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Reveal>
          <div className="panel p-5 h-full">
            <div className="flex items-center justify-between mb-1">
              <div className="text-[14px] font-semibold text-white">Recovery efficiency by flood</div>
              <span className="text-[11px] text-[var(--ink-3)]">% of OOIP · measured</span>
            </div>
            <div className="text-[12px] text-[var(--ink-3)] mb-3">Raising chemicals from 50 °C to 80 °C adds 3–8 points; brine alone stalls near 70–75 %.</div>
            <div className="h-[300px]">
              <ResponsiveContainer>
                <BarChart data={[...FLOODS].sort((a, b) => b.recoveryPct - a.recoveryPct)} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 8 }} barCategoryGap={6}>
                  <CartesianGrid stroke="rgba(148,170,210,0.08)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#6b7890', fontSize: 11 }} stroke="rgba(148,170,210,0.2)" unit="%" />
                  <YAxis type="category" dataKey={narrow ? 'short' : 'label'} width={narrow ? 66 : 170} tick={{ fill: '#a9b4c8', fontSize: narrow ? 10.5 : 11.5 }} stroke="rgba(148,170,210,0.2)" />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={({ active, payload }) => active && payload?.[0] ? <FloodTip f={payload[0].payload as FloodRun} /> : null} />
                  <Bar dataKey="recoveryPct" radius={[0, 4, 4, 0]} onClick={(p: any) => setKey(p.key)} className="cursor-pointer">
                    {[...FLOODS].sort((a, b) => b.recoveryPct - a.recoveryPct).map(f => <RCell key={f.key} fill={f.color} stroke="#0a1120" strokeWidth={2} opacity={f.key === key ? 1 : 0.75} />)}
                    <LabelList dataKey="recoveryPct" position="right" formatter={(v: number) => `${v.toFixed(1)}%`} style={{ fill: '#a9b4c8', fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="panel p-5 h-full">
            <div className="flex items-center justify-between mb-1">
              <div className="text-[14px] font-semibold text-white">Heat needed per kg injected</div>
              <span className="text-[11px] text-[var(--ink-3)]">kJ/kg · derived</span>
            </div>
            <div className="text-[12px] text-[var(--ink-3)] mb-3">Steam pays for latent heat; a hot chemical solution only pays for its temperature rise.</div>
            <div className="h-[300px]">
              <ResponsiveContainer>
                <BarChart data={FLOODS.map(f => ({ ...f, heat: +floodDerived(f).heatKjKg.toFixed(0) })).sort((a, b) => a.heat - b.heat)} layout="vertical" margin={{ top: 0, right: 64, bottom: 0, left: 8 }} barCategoryGap={6}>
                  <CartesianGrid stroke="rgba(148,170,210,0.08)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#6b7890', fontSize: 11 }} stroke="rgba(148,170,210,0.2)" />
                  <YAxis type="category" dataKey={narrow ? 'short' : 'label'} width={narrow ? 66 : 170} tick={{ fill: '#a9b4c8', fontSize: narrow ? 10.5 : 11.5 }} stroke="rgba(148,170,210,0.2)" />
                  <ReferenceLine x={floodDerived(FLOODS.find(f => f.key === "XG-80")!).heatKjKg} stroke={CHART.xg} strokeDasharray="3 3" />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={({ active, payload }) => active && payload?.[0] ? <FloodTip f={payload[0].payload as FloodRun} /> : null} />
                  <Bar dataKey="heat" radius={[0, 4, 4, 0]}>
                    {FLOODS.map(f => ({ ...f, heat: floodDerived(f).heatKjKg })).sort((a, b) => a.heat - b.heat).map(f => <RCell key={f.key} fill={f.color} stroke="#0a1120" strokeWidth={2} />)}
                    <LabelList dataKey="heat" position="right" style={{ fill: '#a9b4c8', fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">{HEAT_NOTE}</p>
          </div>
        </Reveal>
      </div>

      {/* tables */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Reveal>
          <DataTable title="Core plugs" source="Tables 4.10–4.11" head={['', 'Core A', 'Core B']} rows={[
            ['Length (cm)', CORES[0].lengthCm, CORES[1].lengthCm],
            ['Diameter (cm)', CORES[0].diameterCm, CORES[1].diameterCm],
            ['Bulk volume (cc)', CORES[0].bulkVolumeCc, CORES[1].bulkVolumeCc],
            ['Pore volume (cc)', CORES[0].poreVolumeCc, CORES[1].poreVolumeCc],
            ['Porosity (%)', CORES[0].porosityPct, CORES[1].porosityPct],
            ['Permeability (mD)', CORES[0].permeabilityMd, CORES[1].permeabilityMd],
            ['Grain density (g/cc)', CORES[0].densityGcc, CORES[1].densityGcc],
            ['Thermal cond. (W/m·K)', CORES[0].thermalConductivity, CORES[1].thermalConductivity],
          ]} />
        </Reveal>
        <Reveal delay={0.06}>
          <DataTable title="Fluids at 29 °C" source="Tables 4.12–4.15" head={['', 'Crude', 'DPFA', 'XG']} rows={[
            ['Density (kg/m³)', (CRUDE.specificGravity * 1000).toFixed(0), FLUIDS[0].densityKgM3, FLUIDS[1].densityKgM3],
            ['Viscosity (cP)', CRUDE.viscosityCp.toFixed(1), FLUIDS[0].viscosityCp, FLUIDS[1].viscosityCp],
            ['Kinematic (cSt)', CRUDE.kinematicViscosityCst.toFixed(1), FLUIDS[0].kinematicCst, FLUIDS[1].kinematicCst],
            ['pH', CRUDE.pH, FLUIDS[0].pH, FLUIDS[1].pH],
            ['API gravity', CRUDE.api, '—', '—'],
            ['Boiling point (°C)', '—', FLUIDS[0].boilingPointC, FLUIDS[1].boilingPointC],
          ]} />
        </Reveal>
        <Reveal delay={0.12}>
          <div className="panel p-5 h-full">
            <div className="flex items-center justify-between mb-3"><div className="text-[14px] font-semibold text-white">The local chemicals</div><span className="text-[11px] text-[var(--ink-3)]">Ch. 3</span></div>
            <div className="flex flex-col gap-3">
              {FLUIDS.map(f => (
                <div key={f.key} className="rounded-xl p-3 border border-[var(--line)] bg-white/[0.02]">
                  <div className="flex items-center gap-2 mb-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: f.color }} /><span className="text-[13px] font-semibold text-white">{f.name}</span><span className="text-[10.5px] text-[var(--ink-3)] ml-auto">{f.role}</span></div>
                  <p className="text-[12px] leading-relaxed text-[var(--ink-2)]">{f.description}</p>
                </div>
              ))}
              <div className="rounded-xl p-3 border border-[var(--line)] bg-white/[0.02]">
                <div className="flex items-center gap-2 mb-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: CHART.steam }} /><span className="text-[13px] font-semibold text-white">Steam benchmark</span></div>
                <p className="text-[12px] leading-relaxed text-[var(--ink-2)]">{STEAM_PROPS.tempC} °C, {STEAM_PROPS.qualityPct} % quality, {STEAM_PROPS.pressurePsi} psi, {STEAM_PROPS.rateMlMin} mL/min, {STEAM_PROPS.heatBtuLb} Btu/lb (Table 4.18).</p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
      <div className="mt-4"><Note>FTIR (Figs 4.20–4.21): palm-frond ash shows hydroxyl, amine and aromatic groups; xanthan gum shows a carboxylic-acid band near 3050 cm⁻¹. Front-shape and recovery-versus-time animation are visual interpretations; only the final volumes are measured.</Note></div>
    </div>
  )
}

function FloodTip({ f }: { f: FloodRun }) {
  const d = floodDerived(f)
  return (
    <div className="glass rounded-xl p-3 text-[12px] min-w-[200px]">
      <div className="text-white font-medium mb-1.5 flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: f.color }} />{f.label}</div>
      {[['Recovery', `${f.recoveryPct.toFixed(2)} %`], ['Oil recovered', `${f.oilRecoveredMl} mL / ${f.ooipCc} cc`], ['Flow rate', `${f.flowRateMlMin} mL/min`], ['Heat demand', `${d.heatKjKg.toFixed(0)} kJ/kg`]].map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 text-[var(--ink-2)]"><span>{k}</span><b className="num text-white font-medium">{v}</b></div>
      ))}
    </div>
  )
}

function DataTable({ title, source, head, rows }: { title: string; source: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="panel p-5 h-full">
      <div className="flex items-center justify-between mb-3"><div className="text-[14px] font-semibold text-white">{title}</div><span className="text-[11px] text-[var(--ink-3)]">{source}</span></div>
      <table className="w-full text-[12px]">
        <thead><tr>{head.map((h, k) => <th key={k} className={`pb-2 font-medium text-[var(--ink-3)] ${k ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, k) => (
            <tr key={k} className="border-t border-[var(--line)]">
              {r.map((c, j) => <td key={j} className={`py-1.5 ${j ? 'text-right num text-white' : 'text-[var(--ink-2)]'}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const GROUP_ORDER: PartGroup[] = ['Preparation', 'Core holder', 'Injection & measurement', 'Steam line']

function PartsList({ sel, onSelect }: { sel: PartId | null; onSelect: (id: PartId) => void }) {
  return (
    <div className="panel p-3 flex flex-col gap-3 order-3 lg:order-none lg:max-h-[560px] lg:overflow-y-auto no-scrollbar">
      {GROUP_ORDER.map(g => (
        <div key={g}>
          <div className="eyebrow px-2 mb-1.5">{g}</div>
          <div className="flex flex-col">
            {PARTS.filter(p => p.group === g).map(p => {
              const n = PARTS.indexOf(p) + 1
              const active = p.id === sel
              return (
                <button key={p.id} onClick={() => onSelect(p.id)} aria-pressed={active}
                  className={`focus-ring relative text-left px-2.5 py-2 rounded-xl flex items-center gap-2.5 transition-colors ${active ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'}`}>
                  {active && <motion.span layoutId="part-ind" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[var(--oil)]" />}
                  <span className={`num text-[10.5px] w-5 h-5 flex-none rounded-md grid place-items-center ${active ? 'bg-[var(--oil)] text-[#1a1004]' : 'bg-white/[0.05] text-[var(--ink-3)]'}`}>{n}</span>
                  <span className="min-w-0">
                    <span className={`block text-[12.5px] leading-tight truncate ${active ? 'text-white font-semibold' : 'text-[var(--ink-2)]'}`}>{p.name}</span>
                    <span className="block text-[10.5px] text-[var(--ink-3)] truncate">{p.role}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function PartCard({ sel, run, idx, onStep, onStart }: { sel: PartId | null; run: FloodRun; idx: number; onStep: (d: number) => void; onStart: () => void }) {
  if (!sel) {
    return (
      <div className="panel p-5 order-2 lg:order-none flex flex-col gap-3">
        <div className="eyebrow">Explore the apparatus</div>
        <div className="text-[18px] font-display font-semibold text-white leading-snug">{PARTS.length} parts, in the order the experiment uses them.</div>
        <ul className="text-[12.5px] text-[var(--ink-2)] leading-relaxed list-disc pl-4 space-y-1">
          <li><b className="text-white">Click</b> any part in the 3D view or in the list.</li>
          <li><b className="text-white">Dismantle</b> to slide the core holder, accumulator and steam generator apart and see inside.</li>
          <li>Use <b className="text-white">← →</b> to walk through the procedure; <b className="text-white">Esc</b> returns to the whole rig.</li>
        </ul>
        <button onClick={onStart} className="focus-ring mt-1 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5">Start the walkthrough<ChevronRight size={15} /></button>
        <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">Gauge readings and the highlighted values follow the flood picked in “Replay a flood” (now: {run.label}).</p>
      </div>
    )
  }
  const p = PART[sel]
  const live = liveSpecs(sel, run)
  return (
    <div className="panel p-5 order-2 lg:order-none flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow">{p.group} · {idx + 1} / {PARTS.length}</span>
        <span className="text-[10.5px] px-2 py-0.5 rounded-md border border-[var(--line)] text-[var(--ink-3)] whitespace-nowrap">{p.source}</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={sel} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="flex-1">
          <h3 className="mt-2 text-[19px] font-display font-semibold text-white leading-snug">{p.name}</h3>
          <div className="text-[12px] text-[var(--oil)] font-medium">{p.role}</div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--ink-2)]">{p.text}</p>
          {(p.specs.length > 0 || live.length > 0) && (
            <table className="mt-3 w-full text-[12px]">
              <tbody>
                {[...p.specs, ...live].map(([k, v], i) => (
                  <tr key={k} className="border-t border-[var(--line)]">
                    <td className={`py-1.5 pr-2 ${i >= p.specs.length ? 'text-[var(--oil)]' : 'text-[var(--ink-3)]'}`}>{k}</td>
                    <td className="py-1.5 text-right num text-white">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex gap-2">
        <button onClick={() => onStep(-1)} className="focus-ring flex-1 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[12.5px] text-[var(--ink-2)] inline-flex items-center justify-center gap-1"><ChevronLeft size={14} />Previous</button>
        <button onClick={() => onStep(1)} className="focus-ring flex-1 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[12.5px] text-white inline-flex items-center justify-center gap-1">Next<ChevronRight size={14} /></button>
      </div>
    </div>
  )
}

