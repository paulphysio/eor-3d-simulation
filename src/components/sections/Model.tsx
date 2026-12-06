'use client'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Copy, Github, FileText, AlertTriangle, Rocket, Users, Target } from 'lucide-react'
import { SectionHeader, Reveal } from '../ui'
import { TEAM, NIGER_DELTA_FIELDS } from '../../lib/labData'

const X_TABLE = [
  ['X1–X4', 'Producer bottom-hole pressures', '1000 – 3250 psi', '−0.15 to 0.07', '≈ 0.03 each'],
  ['X5', 'Water injection rate', '10,000 – 100,000 STB/d', '0.55', '0.32'],
  ['X6', 'Alkali concentration (surfactant option)', '1 – 100 *', '−0.34', '0.24'],
  ['X7', 'Polymer concentration', '1 – 100 *', '−0.48', '0.32'],
] as const

const CITATION = `Madu, P. O., Chimezie, M., Onodu, F., Mmadu, D., & Eyinnaya, P. (2024). Enhancing heavy oil recovery in the Niger Delta through thermal-chemical methods: An experimental approach [B.Eng thesis, Federal University of Technology, Owerri]. Supervisor: Engr. J. E. Odo.`

export default function Model() {
  const [copied, setCopied] = useState(false)
  return (
    <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-10">
      <SectionHeader as="h1" eyebrow="Methods & model card" title={<>What the simulator knows, <span className="text-gradient">and what it doesn’t</span>.</>}>
        A good proxy model is honest about where it applies. This page documents the data behind every number in the app, how the field-scale proxy was built, and where the research goes next.
      </SectionHeader>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        <Reveal className="lg:col-span-2">
          <div className="panel p-6 h-full">
            <div className="text-[16px] font-semibold text-white mb-1">Field-scale proxy · model card</div>
            <div className="text-[12.5px] text-[var(--ink-3)] mb-5">Surrogate of the team&apos;s Eclipse simulations of the best laboratory condition: a hot alkali–polymer flood at a constant 80 °C, one injector and four producers</div>
            <div className="grid sm:grid-cols-4 gap-3 mb-6">
              {[['200', 'Eclipse runs'], ['7', 'input variables'], ['0.84', 'cross-validated R² (random forest)'], ['1', 'target: field oil total (FOTP)']].map(([v, l]) => (
                <div key={l} className="rounded-xl p-3 bg-white/[0.03] border border-[var(--line)]">
                  <div className="num text-[24px] font-semibold text-white">{v}</div>
                  <div className="text-[11px] text-[var(--ink-3)]">{l}</div>
                </div>
              ))}
            </div>
            <table className="w-full text-[12.5px]">
              <thead><tr className="text-[var(--ink-3)]"><th className="text-left font-medium pb-2">Variable</th><th className="text-left font-medium pb-2">Meaning</th><th className="text-left font-medium pb-2">Range</th><th className="text-right font-medium pb-2">Correlation</th><th className="text-right font-medium pb-2">Importance</th></tr></thead>
              <tbody>
                {X_TABLE.map(([x, m, r, c, imp]) => (
                  <tr key={x} className="border-t border-[var(--line)]">
                    <td className="py-2 num text-[var(--oil)]">{x}</td>
                    <td className="py-2 text-white">{m}</td>
                    <td className="py-2 num text-[var(--ink-2)]">{r}</td>
                    <td className="py-2 num text-right text-[var(--ink-2)]">{c}</td>
                    <td className="py-2 num text-right text-[var(--ink-2)]">{imp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-2 text-[11px] text-[var(--ink-3)]">* In the simulator&apos;s input units; the physical units were not recorded with the data. Correlation is with FOTP; importance is each input&apos;s share of the forest&apos;s variance reduction.</div>
            <div className="mt-5 grid sm:grid-cols-2 gap-3 text-[12.5px] leading-relaxed text-[var(--ink-2)]">
              <div className="rounded-xl p-4 bg-white/[0.02] border border-[var(--line)]">
                <div className="text-white font-medium mb-1">Response statistics</div>
                FOTP: mean 3.70, range 0.68–5.89 million STB across the 200 runs
              </div>
              <div className="rounded-xl p-4 bg-white/[0.02] border border-[var(--line)]">
                <div className="text-white font-medium mb-1">What the ensemble shows</div>
                Oil rises with injection rate (2.4 → 4.6 million STB) and falls as alkali or polymer concentration rises; within the range simulated, lower concentrations gave more oil.
              </div>
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-[var(--ink-3)]">
              In-browser engine: a 100-tree random forest trained on all 200 runs (five-fold cross-validated R² 0.84) and run directly in the page, so every slider move is a real model prediction. The palm-frond-ash alkali is represented by Eclipse&apos;s surfactant option, because the soap it forms in the crude acts as a surfactant; no commercial surfactant was used.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div className="panel p-6 h-full border-[#f5a524]/25">
            <div className="flex items-center gap-2 mb-4"><AlertTriangle size={16} className="text-[var(--oil)]" /><div className="text-[16px] font-semibold text-white">Limitations</div></div>
            <ul className="flex flex-col gap-3 text-[12.5px] leading-relaxed text-[var(--ink-2)]">
              {[
                'All seven laboratory floods used one plug (pore volume 13.92 cm³) with a single run per condition. There are no repeats, so no error bars yet.',
                'The simulations vary operating inputs only, at one temperature (80 °C) and with fixed rock properties. Temperature effects are shown at lab scale only.',
                'The concentration units, grid size and simulated period were not recorded with the ensemble data, so the site does not state them.',
                'A random forest cannot predict outside the 0.68–5.89 million STB range it was trained on, and it responds in steps. Treat outputs as screening estimates.',
                'Only end-of-run FOTP was simulated. The 3D saturation and temperature fields and the time profile are illustrative interpretations of that total.',
                'Interfacial tension and relative permeability were not measured, so mobility ratios assume equal end-points.',
              ].map((l, k) => <li key={k} className="flex gap-2.5"><span className="num text-[10px] text-[var(--oil)] mt-[3px]">0{k + 1}</span>{l}</li>)}
            </ul>
          </div>
        </Reveal>
      </div>

      {/* roadmap */}
      <Reveal>
        <div className="panel p-6 mt-4">
          <div className="flex items-center gap-2 mb-1"><Rocket size={16} className="text-[var(--chem)]" /><div className="text-[16px] font-semibold text-white">Proposed master&apos;s research programme</div></div>
          <div className="text-[12.5px] text-[var(--ink-3)] mb-6">Each step closes one limitation above and moves the work from screening to decision-grade</div>
          <div className="relative grid md:grid-cols-4 gap-4">
            <div className="hidden md:block absolute top-4 left-4 right-4 h-px bg-gradient-to-r from-[var(--chem)] via-[var(--oil)] to-[var(--steam)] opacity-40" />
            {[
              { p: 'Phase 1', t: 'Repeatable lab programme', d: 'Triplicate floods on both cores. Add IFT (spinning-drop) and rheology vs temperature for DPFA/XG. Run a XG + DPFA blend (alkali–polymer).' },
              { p: 'Phase 2', t: 'Chemical-aware simulation', d: 'Add polymer viscosity and IFT tables to the thermal model (CMG STARS / Eclipse 500 thermal). History-match each core flood.' },
              { p: 'Phase 3', t: 'Physics-informed proxy', d: 'Extend the 200-run ensemble with temperature and rock properties as inputs. Gradient boosting / GP with uncertainty and SHAP explanations.' },
              { p: 'Phase 4', t: 'Techno-economics & CO₂', d: 'NPV, chemical and fuel cost, and CO₂ intensity per barrel. Optimise for profit and emissions on a real Niger Delta field such as Ugheli East or Kokori.' },
            ].map((s, k) => (
              <motion.div key={s.p} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: k * 0.1 }} className="relative">
                <div className="w-8 h-8 rounded-full grid place-items-center bg-[var(--surface-2)] border border-[var(--line-strong)] num text-[11px] text-white relative z-10 mb-3">{k + 1}</div>
                <div className="eyebrow">{s.p}</div>
                <div className="text-[14.5px] font-semibold text-white mt-1">{s.t}</div>
                <p className="text-[12.5px] leading-relaxed text-[var(--ink-2)] mt-1.5">{s.d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Reveal>
          <div className="panel p-6 h-full">
            <div className="flex items-center gap-2 mb-4"><Target size={16} className="text-[var(--water)]" /><div className="text-[16px] font-semibold text-white">Target fields (Table 2.1)</div></div>
            <table className="w-full text-[12.5px]">
              <thead><tr className="text-[var(--ink-3)]"><th className="text-left font-medium pb-2">Field</th><th className="text-right font-medium pb-2">API</th><th className="text-right font-medium pb-2">Terrain</th></tr></thead>
              <tbody>{NIGER_DELTA_FIELDS.map(f => <tr key={f.field} className="border-t border-[var(--line)]"><td className="py-1.5 text-white">{f.field}</td><td className="py-1.5 text-right num text-[var(--ink-2)]">{f.api}</td><td className="py-1.5 text-right text-[var(--ink-3)]">{f.terrain}</td></tr>)}</tbody>
            </table>
          </div>
        </Reveal>
        <Reveal delay={0.06}>
          <div className="panel p-6 h-full">
            <div className="flex items-center gap-2 mb-4"><Users size={16} className="text-[var(--violet)]" /><div className="text-[16px] font-semibold text-white">Research team</div></div>
            <div className="text-[14px] text-white font-medium">{TEAM.author}</div>
            <div className="text-[12px] text-[var(--ink-3)] mb-3">Lead author · simulator & proxy model</div>
            <div className="text-[12.5px] text-[var(--ink-2)] leading-relaxed">With {TEAM.group.join(', ')}.</div>
            <div className="mt-3 text-[12.5px] text-[var(--ink-2)]">Supervisor: <span className="text-white">{TEAM.supervisor}</span></div>
            <div className="mt-1 text-[12px] text-[var(--ink-3)]">{TEAM.institution}. {TEAM.labVenue}.</div>
          </div>
        </Reveal>
        <Reveal delay={0.12}>
          <div className="panel p-6 h-full flex flex-col">
            <div className="flex items-center gap-2 mb-4"><FileText size={16} className="text-[var(--oil)]" /><div className="text-[16px] font-semibold text-white">Cite & explore</div></div>
            <div className="text-[12px] leading-relaxed text-[var(--ink-2)] bg-white/[0.03] border border-[var(--line)] rounded-xl p-3">{CITATION}</div>
            <button onClick={() => { navigator.clipboard?.writeText(CITATION); setCopied(true); setTimeout(() => setCopied(false), 1800) }} className="focus-ring mt-2 self-start inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-2)] hover:text-white">
              {copied ? <><Check size={13} className="text-[#4fe0b5]" /> Copied</> : <><Copy size={13} /> Copy citation</>}
            </button>
            <div className="mt-auto pt-4 flex flex-col gap-2">
              <a href="https://github.com/paulphysio/niger-delta-eor-proxy-model" target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex items-center gap-2 text-[13px] text-white hover:text-[var(--oil)]"><Github size={15} /> Proxy-model repository →</a>
              <a href="https://www.researchgate.net/publication/410889149" target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex items-center gap-2 text-[13px] text-white hover:text-[var(--oil)]"><FileText size={15} /> Publication on ResearchGate →</a>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  )
}
