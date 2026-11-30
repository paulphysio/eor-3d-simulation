'use client'
import { createContext, memo, MutableRefObject, ReactNode, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Environment, Html, Lightformer, ContactShadows, PerformanceMonitor } from '@react-three/drei'
import SceneFrame from './SceneFrame'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { FloodRun } from '../../lib/labData'
import { instability, recoveredAt } from '../../lib/physics'
import { PART, PartId } from '../../lib/apparatus'

// The rig follows the photographed UNIPORT setup (thesis Figs 3.3–3.15). The plug keeps the real
// length/diameter ratio of Core A (5.751 / 3.753 cm ≈ 1.53), so the core holder is the short,
// heavily flanged body of Fig 3.5.
const CORE_L = 3.6
const CORE_R = 1.18
const NL = 26
const NR = 13
const X_IN = -(CORE_L / 2 + 0.45)
const X_OUT = CORE_L / 2 + 0.45

export type RigMode = 'replay' | 'explore'
type V3 = [number, number, number]

interface RigCtxValue {
  ex: MutableRefObject<number>
  mode: RigMode
  hover: PartId | null
  setHover: (f: (h: PartId | null) => PartId | null) => void
  onSelect: (id: PartId | null) => void
  refs: MutableRefObject<Partial<Record<PartId, THREE.Object3D>>>
}
const RigCtx = createContext<RigCtxValue>(null!)

function hash(a: number, b: number) {
  const s = Math.sin(a * 91.7 + b * 47.3) * 9631.17
  return s - Math.floor(s)
}

/** Group that slides from `position` to `position + offset` as the rig is dismantled. */
function Ex({ position = [0, 0, 0], offset, children }: { position?: V3; offset: V3; children: ReactNode }) {
  const { ex } = useContext(RigCtx)
  const g = useRef<THREE.Group>(null)
  useFrame(() => { const k = ex.current; g.current?.position.set(position[0] + offset[0] * k, position[1] + offset[1] * k, position[2] + offset[2] * k) })
  return <group ref={g} position={position}>{children}</group>
}

/** A named, clickable part of the rig (only interactive in explore mode). */
function Part({ id, position = [0, 0, 0], offset = [0, 0, 0], children }: { id: PartId; position?: V3; offset?: V3; children: ReactNode }) {
  const c = useContext(RigCtx)
  const g = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    const refs = c.refs.current
    if (g.current) refs[id] = g.current
    return () => { delete refs[id] }
  }, [c.refs, id])
  useFrame(() => { const k = c.ex.current; g.current?.position.set(position[0] + offset[0] * k, position[1] + offset[1] * k, position[2] + offset[2] * k) })
  const live = c.mode === 'explore'
  return (
    <group ref={g} position={position}
      onClick={live ? (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); c.onSelect(id) } : undefined}
      onPointerOver={live ? (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); c.setHover(() => id); document.body.style.cursor = 'pointer' } : undefined}
      onPointerOut={live ? () => { c.setHover(h => (h === id ? null : h)); document.body.style.cursor = '' } : undefined}>
      {children}
    </group>
  )
}

/** Pipes and hoses: shown only while the rig is assembled (they are "disconnected" when it is taken apart). */
function Plumbing({ children }: { children: ReactNode }) {
  const { ex } = useContext(RigCtx)
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) g.current.visible = ex.current < 0.04 })
  return <group ref={g}>{children}</group>
}

function CorePlug({ run, t }: { run: FloodRun; t: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const voxels = useMemo(() => {
    const v: { x: number; y: number; z: number; xn: number; finger: number }[] = []
    const step = (CORE_R * 2) / NR
    for (let a = 0; a < NL; a++) for (let b = 0; b < NR; b++) for (let c = 0; c < NR; c++) {
      const y = -CORE_R + step * (b + 0.5), z = -CORE_R + step * (c + 0.5)
      if (y * y + z * z > CORE_R * CORE_R) continue
      const ang = Math.atan2(z, y)
      const finger = 0.55 * Math.max(0, Math.sin(ang * 3 + 0.7)) * (1 - Math.hypot(y, z) / CORE_R * 0.4) + 0.45 * hash(b * 13 + c, 3)
      v.push({ x: -CORE_L / 2 + (CORE_L / NL) * (a + 0.5), y, z, xn: (a + 0.5) / NL, finger })
    }
    return v
  }, [])
  const col = useMemo(() => new THREE.Color(), [])
  const oil = useMemo(() => new THREE.Color('#2a1404'), [])
  const fluid = useMemo(() => new THREE.Color(), [])
  const target = useRef(new Float32Array(voxels.length * 3))
  const cur = useRef(new Float32Array(voxels.length * 3))

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    const s = (CORE_R * 2) / NR
    voxels.forEach((v, n) => {
      o.position.set(v.x, v.y, v.z)
      o.scale.set((CORE_L / NL) * 0.96, s * 0.94, s * 0.94)
      o.updateMatrix()
      m.setMatrixAt(n, o.matrix)
      m.setColorAt(n, oil)
      cur.current.set([oil.r, oil.g, oil.b], n * 3)
    })
    m.instanceMatrix.needsUpdate = true
  }, [voxels, oil])

  useEffect(() => {
    const ins = instability(run)
    fluid.set(run.color)
    const front = t * 1.25
    const residual = 1 - run.recoveryPct / 100
    voxels.forEach((v, n) => {
      const lead = v.finger * ins * 0.55
      const swept = v.xn - lead < front
      if (swept) col.copy(fluid).lerp(oil, Math.min(0.85, residual * 2.4 + (1 - Math.min(1, (front - (v.xn - lead)) * 3)) * 0.25))
      else col.copy(oil)
      target.current.set([col.r, col.g, col.b], n * 3)
    })
  }, [run, t, voxels, col, fluid, oil])

  useFrame((_, dt) => {
    const m = ref.current
    if (!m || !m.instanceColor) return
    const a = Math.min(1, dt * 8)
    const c = cur.current, g = target.current
    for (let n = 0; n < voxels.length; n++) {
      c[n * 3] += (g[n * 3] - c[n * 3]) * a
      c[n * 3 + 1] += (g[n * 3 + 1] - c[n * 3 + 1]) * a
      c[n * 3 + 2] += (g[n * 3 + 2] - c[n * 3 + 2]) * a
      m.setColorAt(n, col.setRGB(c[n * 3], c[n * 3 + 1], c[n * 3 + 2]))
    }
    m.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, voxels.length]} castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.35} metalness={0.05} />
    </instancedMesh>
  )
}

function PipeFlow({ points, color, active, speed = 1 }: { points: THREE.Vector3[]; color: string; active: boolean; speed?: number }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.05), [points])
  const group = useRef<THREE.Group>(null)
  const N = 16
  useFrame(({ clock }) => {
    group.current?.children.forEach((m, k) => {
      const u = (clock.elapsedTime * 0.35 * speed + k / N) % 1
      m.position.copy(curve.getPointAt(u))
      m.visible = active
    })
  })
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 64, 0.07, 12, false]} />
        <meshStandardMaterial color="#b8c2cc" metalness={0.6} roughness={0.25} transparent opacity={0.4} />
      </mesh>
      <group ref={group}>
        {Array.from({ length: N }).map((_, k) => (
          <mesh key={k}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} toneMapped={false} /></mesh>
        ))}
      </group>
    </group>
  )
}

function MeasuringCylinder({ volume, labels }: { volume: number; labels: boolean }) {
  const H = 3.6
  const MAX = 12
  const liquid = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    if (!liquid.current) return
    const h = Math.max(0.001, (volume / MAX) * H)
    liquid.current.scale.y += (h - liquid.current.scale.y) * Math.min(1, dt * 5)
    liquid.current.position.y = liquid.current.scale.y / 2 + 0.06
  })
  return (
    <group>
      <mesh position={[0, 0.03, 0]} receiveShadow><cylinderGeometry args={[0.75, 0.8, 0.06, 32]} /><meshStandardMaterial color="#2a3340" metalness={0.4} roughness={0.5} /></mesh>
      <mesh position={[0, H / 2 + 0.06, 0]}>
        <cylinderGeometry args={[0.42, 0.42, H, 40, 1, true]} />
        <meshPhysicalMaterial color="#cfe6ff" transparent opacity={0.16} roughness={0.05} metalness={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={liquid} scale={[1, 0.001, 1]}>
        <cylinderGeometry args={[0.39, 0.39, 1, 32]} />
        <meshStandardMaterial color="#6a3507" roughness={0.12} metalness={0.1} emissive="#3a1a02" emissiveIntensity={0.6} />
      </mesh>
      {Array.from({ length: MAX + 1 }).map((_, k) => (
        <mesh key={k} position={[0.43, 0.06 + (k / MAX) * H, 0]}>
          <boxGeometry args={[k % 2 === 0 ? 0.14 : 0.07, 0.012, 0.02]} />
          <meshBasicMaterial color="#9fb3c8" />
        </mesh>
      ))}
      {labels && [2, 4, 6, 8, 10].map(v => (
        <Html key={v} position={[0.62, 0.06 + (v / MAX) * H, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
          <span className="grad">{v} mL</span>
        </Html>
      ))}
    </group>
  )
}

/** Dial gauge facing the camera; `frac` 0–1 sweeps the needle over 270°. */
function Gauge({ position = [0, 0, 0], frac, r = 0.3 }: { position?: V3; frac: number; r?: number }) {
  const needle = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!needle.current) return
    const target = (0.75 - Math.min(1, Math.max(0, frac)) * 1.5) * Math.PI
    needle.current.rotation.z += (target - needle.current.rotation.z) * Math.min(1, dt * 4)
  })
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, 0.08, 32]} /><meshStandardMaterial color="#c9d0d6" metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[0, 0, 0.045]}><circleGeometry args={[r * 0.86, 32]} /><meshStandardMaterial color="#f4f1ea" roughness={0.6} /></mesh>
      {Array.from({ length: 9 }).map((_, k) => {
        const a = (0.75 - (k / 8) * 1.5) * Math.PI
        return <mesh key={k} position={[-Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72, 0.05]} rotation={[0, 0, a]}><boxGeometry args={[0.012, r * 0.14, 0.005]} /><meshBasicMaterial color="#333" /></mesh>
      })}
      <group ref={needle} position={[0, 0, 0.055]} rotation={[0, 0, 0.75 * Math.PI]}>
        <mesh position={[0, r * 0.36, 0]}><boxGeometry args={[0.025, r * 0.72, 0.01]} /><meshBasicMaterial color="#d22" /></mesh>
      </group>
    </group>
  )
}

/** Thin tube along a polyline (gas lines, hoses). */
function Line({ points, color = '#c7ccd2', r = 0.025 }: { points: V3[]; color?: string; r?: number }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.1), [points])
  return <mesh><tubeGeometry args={[curve, 48, r, 8, false]} /><meshStandardMaterial color={color} metalness={0.7} roughness={0.35} /></mesh>
}

const glass = <meshPhysicalMaterial color="#d8ecff" transparent opacity={0.28} roughness={0.05} metalness={0} side={THREE.DoubleSide} depthWrite={false} />

// Flow paths (world coordinates)
const ACC_IN: V3[] = [[-4.05, 1.05, -0.9], [-3.6, 1.05, -0.9], [-3.3, 0.3, -0.3], [-3.0, 0, 0], [X_IN, 0, 0]]
const STEAM_IN: V3[] = [[-5.6, 0.55, 1.3], [-5.6, 0.95, 1.3], [-4.3, 0.95, 0.8], [-3.3, 0.3, 0.2], [-3.0, 0, 0], [X_IN, 0, 0]]
const OUTLET: V3[] = [[X_OUT, 0, 0], [5.2, 0, 0], [5.2, 1.9, 0]]

function Rig({ run, t, labels }: { run: FloodRun; t: number; labels: boolean }) {
  const { mode } = useContext(RigCtx)
  const explore = mode === 'explore'
  const sleeve = useRef<THREE.MeshStandardMaterial>(null)
  const flame = useRef<THREE.MeshStandardMaterial>(null)
  const steam = run.method === 'Steam'
  const heat = (run.tempC - 29) / (120 - 29)
  useFrame(({ clock }) => {
    if (sleeve.current) sleeve.current.emissiveIntensity = heat * (0.55 + 0.15 * Math.sin(clock.elapsedTime * 3))
    if (flame.current) flame.current.emissiveIntensity = steam || explore ? 2.2 + 0.6 * Math.sin(clock.elapsedTime * 9) : 0
  })
  const vol = recoveredAt(run, Math.min(1, t))
  const flowing = !explore && t > 0.001 && t < 0.999
  const accIn = useMemo(() => ACC_IN.map(p => new THREE.Vector3(...p)), [])
  const steamIn = useMemo(() => STEAM_IN.map(p => new THREE.Vector3(...p)), [])
  const outlet = useMemo(() => OUTLET.map(p => new THREE.Vector3(...p)), [])
  // Overburden: 1500 psi in the 50 °C chemical floods (Table 4.16), 1000 psi at 80 °C (Table 4.17); not reported for the others.
  const overburden = run.method === 'Hot chemical' ? (run.tempC <= 50 ? 1500 : 1000) : null
  const steel = <meshStandardMaterial color="#9aa5b1" metalness={0.85} roughness={0.28} />
  const black = <meshStandardMaterial color="#1b1d21" metalness={0.5} roughness={0.45} />
  const L = (p: V3, title: string, sub: string) => labels && !explore ? <Html position={p} center distanceFactor={9} style={{ pointerEvents: 'none' }}><div className="rig-label">{title}<span>{sub}</span></div></Html> : null
  const charge = steam ? 1 : 1 - t * 0.85 // fraction of the accumulator still holding injectant

  return (
    <group>
      {/* wooden lab bench */}
      <mesh position={[0, -1.95, 0]} receiveShadow><boxGeometry args={[15, 0.12, 4.4]} /><meshStandardMaterial color="#5b3a22" roughness={0.75} /></mesh>

      {/* ── preparation equipment ───────────────────────────── */}
      <Part id="saturator" position={[2.75, -1.89, -1.55]} offset={[-0.2, 0, -0.3]}>
        <mesh position={[0, 0.65, 0]} castShadow><cylinderGeometry args={[0.32, 0.34, 1.3, 24]} />{steel}</mesh>
        <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.15, 0.15, 0.32, 16]} /><meshStandardMaterial color="#6b4a2b" roughness={0.9} /></mesh>
        <Ex position={[0, 1.36, 0]} offset={[0, 0.9, 0]}>
          <mesh><cylinderGeometry args={[0.38, 0.38, 0.12, 24]} />{steel}</mesh>
          <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.025, 0.025, 0.4, 8]} />{steel}</mesh>
          <Gauge position={[0, 0.58, 0]} frac={0.66} r={0.2} />
        </Ex>
      </Part>
      <Part id="water-bath" position={[4.3, -1.89, -1.4]} offset={[0.3, 0, -0.3]}>
        <mesh position={[0, 0.32, 0]} castShadow><boxGeometry args={[1.2, 0.64, 0.9]} /><meshStandardMaterial color="#d9dde2" roughness={0.5} metalness={0.2} /></mesh>
        <mesh position={[0, 0.65, 0]}><boxGeometry args={[1.05, 0.04, 0.75]} /><meshStandardMaterial color="#8fb4d6" roughness={0.2} /></mesh>
        <mesh position={[-0.42, 0.33, 0.455]}><planeGeometry args={[0.22, 0.1]} /><meshStandardMaterial color="#21c07a" emissive="#21c07a" emissiveIntensity={0.8} toneMapped={false} /></mesh>
        {[-0.25, 0.25].map((x, k) => (
          <group key={x} position={[x, 0.67, 0]}>
            <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.17, 0.15, 0.5, 20, 1, true]} />{glass}</mesh>
            <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.15, 0.14, 0.3, 20]} /><meshStandardMaterial color={k ? '#2dd4a8' : '#a78bfa'} transparent opacity={0.75} /></mesh>
          </group>
        ))}
      </Part>
      <Part id="pycnometer" position={[2.6, -1.89, 1.6]} offset={[-0.3, 0, 0.5]}>
        <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.2, 20, 16]} />{glass}</mesh>
        <mesh position={[0, 0.16, 0]}><sphereGeometry args={[0.16, 16, 12]} /><meshStandardMaterial color="#3a1c06" transparent opacity={0.85} /></mesh>
        <mesh position={[0, 0.48, 0]}><cylinderGeometry args={[0.05, 0.06, 0.24, 12]} />{glass}</mesh>
        <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.07, 0.06, 0.06, 12]} /><meshStandardMaterial color="#e6e6e6" /></mesh>
      </Part>
      <Part id="viscometer" position={[3.4, -1.89, 1.55]} offset={[0.2, 0, 0.5]}>
        <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.28, 0.3, 0.06, 20]} />{black}</mesh>
        <mesh position={[-0.3, 0.75, 0]}><cylinderGeometry args={[0.02, 0.02, 1.5, 8]} />{steel}</mesh>
        {[-0.1, 0.1].map(x => <mesh key={x} position={[x, 0.85, 0]}><cylinderGeometry args={[0.022, 0.022, 1.0, 10]} />{glass}</mesh>)}
        <mesh position={[0, 0.35, 0]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.1, 0.022, 8, 20, Math.PI]} />{glass}</mesh>
        <mesh position={[-0.1, 1.12, 0]}><sphereGeometry args={[0.06, 12, 10]} />{glass}</mesh>
        <mesh position={[0.1, 0.62, 0]}><sphereGeometry args={[0.06, 12, 10]} />{glass}</mesh>
        <mesh position={[0, 0.7, 0]}><boxGeometry args={[0.36, 0.05, 0.05]} />{black}</mesh>
      </Part>

      {/* ── injection side ──────────────────────────────────── */}
      <Part id="pump" position={[-6.3, -1.4, -0.9]} offset={[-0.6, 0, 0.7]}>
        <mesh castShadow><boxGeometry args={[0.8, 1.0, 0.7]} />{black}</mesh>
        <mesh position={[0, 0.25, 0.36]}><planeGeometry args={[0.5, 0.25]} /><meshStandardMaterial color="#3b8f5a" emissive="#3b8f5a" emissiveIntensity={flowing && !steam ? 1.2 : 0.15} toneMapped={false} /></mesh>
        <mesh position={[0.41, -0.15, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.18, 0.18, 0.12, 20]} />{steel}</mesh>
      </Part>

      {/* accumulator: barrel lifts off to show drive water | Teflon diaphragm | injectant */}
      <group position={[-5.05, 1.05, -0.9]}>
        {[-0.8, 0.8].map(x => <mesh key={x} position={[x, -1.45, 0]} castShadow><boxGeometry args={[0.12, 2.9, 0.12]} />{black}</mesh>)}
        <Ex offset={[0, 0, 0.45]}>
          <mesh position={[-1 + 0.9 * (1 - charge), 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, Math.max(0.02, 1.8 * (1 - charge)) / 1.8, 1]}><cylinderGeometry args={[0.25, 0.25, 1.8, 20]} /><meshStandardMaterial color="#3b9eff" transparent opacity={0.55} /></mesh>
          <mesh position={[0.8 - 0.9 * charge, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, charge, 1]}><cylinderGeometry args={[0.25, 0.25, 1.8, 20]} /><meshStandardMaterial color={steam ? '#5a6472' : run.color} emissive={steam ? '#000' : run.color} emissiveIntensity={0.35} /></mesh>
        </Ex>
        <Part id="diaphragm" position={[-1 + 1.8 * (1 - charge) + 0.02, 0, 0]} offset={[0, 0.05, 1.0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.27, 0.27, 0.05, 24]} /><meshStandardMaterial color="#f3f3ee" roughness={0.35} /></mesh>
        </Part>
        <Part id="accumulator" offset={[0, 1.3, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.3, 0.3, 2.0, 28, 1, explore]} /><meshStandardMaterial color="#1b1d21" metalness={0.5} roughness={0.45} side={THREE.DoubleSide} /></mesh>
          {[-1, 1].map(s => (
            <Ex key={s} position={[s * 1.05, 0, 0]} offset={[s * 0.55, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.36, 0.36, 0.12, 28]} />{steel}</mesh>
              {Array.from({ length: 6 }).map((_, k) => <mesh key={k} position={[s * 0.07, Math.cos(k * 1.047) * 0.3, Math.sin(k * 1.047) * 0.3]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.06, 6]} /><meshStandardMaterial color="#d0d6dc" metalness={1} roughness={0.2} /></mesh>)}
            </Ex>
          ))}
          <mesh position={[-0.3, 0.55, 0]}><cylinderGeometry args={[0.025, 0.025, 0.5, 8]} />{steel}</mesh>
          <Gauge position={[-0.3, 0.95, 0]} frac={flowing && !steam ? 0.45 : 0.05} r={0.22} />
        </Part>
        {L([0.1, 1.55, 0], 'Heskel pump → accumulator', steam ? 'idle during steam flood' : `${run.fluid} pre-heated to ${run.tempC} °C`)}
      </group>

      {/* ── steam line: camp-gas-fired generator ────────────── */}
      <group position={[-5.6, -1.89, 1.3]}>
        <Part id="firebox" offset={[0, 0, 0.4]}>
          <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.62, 0.62, 1.1, 32, 1, true]} /><meshStandardMaterial color="#1f6fbf" roughness={0.6} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.64, 0.64, 0.22, 32]} /><meshStandardMaterial color="#8a2b22" roughness={0.6} /></mesh>
          <mesh position={[0, 1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.42, 0.62, 32]} /><meshStandardMaterial color="#174f88" roughness={0.6} side={THREE.DoubleSide} /></mesh>
          <Ex position={[0, 0.3, 0]} offset={[0, -0.12, 1.05]}>
            <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.36, 0.38, 0.1, 24]} /><meshStandardMaterial color="#2b2e33" metalness={0.6} roughness={0.4} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.28, 0.05, 8, 32]} /><meshStandardMaterial ref={flame} color="#ff7a2a" emissive="#ff5a12" emissiveIntensity={0} toneMapped={false} /></mesh>
          </Ex>
        </Part>
        <Part id="boiler" offset={[0, 1.8, 0]}>
          <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.38, 0.4, 1.5, 28]} />{steel}</mesh>
          <mesh position={[0, 2.05, 0]}><sphereGeometry args={[0.38, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />{steel}</mesh>
          <mesh position={[0, 2.45, 0]}><cylinderGeometry args={[0.05, 0.05, 0.2, 10]} /><meshStandardMaterial color="#c08a3a" metalness={0.9} roughness={0.3} /></mesh>
          <Gauge position={[0.42, 1.75, 0.2]} frac={steam && flowing ? 0.55 : 0.08} r={0.24} />
        </Part>
        <Part id="camp-gas" position={[-1.2, 0, 0.5]} offset={[-0.6, 0, 0.6]}>
          <mesh position={[0, 0.42, 0]} castShadow><cylinderGeometry args={[0.32, 0.32, 0.84, 24]} /><meshStandardMaterial color="#f0a21b" roughness={0.45} metalness={0.2} /></mesh>
          <mesh position={[0, 0.9, 0]}><sphereGeometry args={[0.32, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#f0a21b" roughness={0.45} /></mesh>
          <mesh position={[0, 1.27, 0]}><torusGeometry args={[0.16, 0.035, 8, 20]} /><meshStandardMaterial color="#f0a21b" roughness={0.45} /></mesh>
          <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.06, 0.06, 0.16, 10]} /><meshStandardMaterial color="#c08a3a" metalness={0.9} roughness={0.3} /></mesh>
        </Part>
        <Plumbing><Line points={[[-1.2, 1.2, 0.5], [-0.9, 0.3, 0.9], [-0.5, 0.1, 0.4], [-0.3, 0.2, 0.1]]} color="#111" r={0.035} /></Plumbing>
        {L([0, 2.85, 0], 'Steam generator · camp-gas fired', steam ? '120 °C · 60 % quality · 100 psi' : 'off for this run')}
      </group>

      {/* ── overburden ──────────────────────────────────────── */}
      <Part id="n2" position={[-3.4, -0.4, -1.9]} offset={[-0.85, 0, -0.3]}>
        <mesh castShadow><cylinderGeometry args={[0.35, 0.35, 3, 24]} /><meshStandardMaterial color="#2f8a86" metalness={0.45} roughness={0.4} /></mesh>
        <mesh position={[0, 1.5, 0]}><sphereGeometry args={[0.35, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2f8a86" metalness={0.45} roughness={0.4} /></mesh>
        <mesh position={[0, 1.95, 0]}><cylinderGeometry args={[0.07, 0.07, 0.25, 10]} />{steel}</mesh>
        <Gauge position={[0.0, 2.25, 0.1]} frac={(overburden ?? 1250) / 3000} r={0.16} />
        {L([0.45, 3.5, 0], 'N₂ overburden', overburden ? `${overburden} psi this run` : '1000–1500 psi')}
      </Part>

      {/* ── core holder (Fig 3.5) ───────────────────────────── */}
      <Part id="holder">
        {/* steel body (opaque when exploring; a see-through cut-away while replaying a flood) */}
        <Ex offset={[0, 1.6, -0.7]}>
          {explore ? (
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[CORE_R + 0.3, CORE_R + 0.3, CORE_L - 0.1, 48, 1, true]} /><meshStandardMaterial color="#aab3bc" metalness={0.85} roughness={0.3} side={THREE.DoubleSide} /></mesh>
          ) : (
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[CORE_R + 0.3, CORE_R + 0.3, CORE_L - 0.1, 48, 1, true]} /><meshStandardMaterial ref={sleeve} color="#9fc4ff" emissive="#ff5a2a" emissiveIntensity={0} transparent opacity={0.14} roughness={0.1} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
          )}
          <mesh position={[0, CORE_R + 0.45, 0]}><cylinderGeometry args={[0.07, 0.07, 0.35, 10]} />{steel}</mesh>
          <Part id="ob-gauge" position={[0, CORE_R + 0.62, 0]} offset={[0, 0.55, 0.3]}>
            <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.035, 0.035, 0.5, 8]} />{steel}</mesh>
            <Gauge position={[0, 0.78, 0]} frac={(overburden ?? 1250) / 3000} r={0.34} />
          </Part>
        </Ex>
        {/* flanged end caps with end stems slide off axially */}
        {[-1, 1].map(s => (
          <Ex key={s} position={[s * (CORE_L / 2 + 0.05), 0, 0]} offset={[s * 1.15, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[CORE_R + 0.55, CORE_R + 0.55, 0.42, 48]} />{steel}</mesh>
            <mesh position={[s * 0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.32, 0.4, 0.22, 24]} />{steel}</mesh>
            {Array.from({ length: 8 }).map((_, k) => (
              <mesh key={k} position={[s * 0.24, Math.cos((k / 8) * Math.PI * 2) * (CORE_R + 0.38), Math.sin((k / 8) * Math.PI * 2) * (CORE_R + 0.38)]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.1, 6]} /><meshStandardMaterial color="#d0d6dc" metalness={1} roughness={0.2} /></mesh>
            ))}
          </Ex>
        ))}
        {[-1.05, 1.05].map(x => (
          <mesh key={x} position={[x, -1.7, 0]} castShadow><boxGeometry args={[0.2, 0.4, 1.0]} /><meshStandardMaterial color="#39424f" metalness={0.6} roughness={0.4} /></mesh>
        ))}
        {L([0, CORE_R + 2.35, 0], 'Core holder · Core A', `L 5.75 cm · Ø 3.75 cm · φ 20.2 % · k 60 mD`)}
      </Part>
      <Part id="sleeve" offset={[-1.35, 0, 1.5]}>
        {explore && <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[CORE_R + 0.1, CORE_R + 0.1, CORE_L, 40, 1, true]} /><meshStandardMaterial color="#232323" roughness={0.9} side={THREE.DoubleSide} /></mesh>}
      </Part>
      <Part id="core-plug" offset={[1.45, -0.45, 3.1]}>
        {explore ? (
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[CORE_R - 0.02, CORE_R - 0.02, CORE_L - 0.05, 40]} /><meshStandardMaterial color="#8a7a63" roughness={0.95} metalness={0} /></mesh>
        ) : <CorePlug run={run} t={t} />}
      </Part>

      {/* ── outlet ──────────────────────────────────────────── */}
      <Part id="dp-gauge" position={[3.15, 0, 0]} offset={[0, 0.9, 0.5]}>
        <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.03, 0.03, 0.8, 8]} />{steel}</mesh>
        <Gauge position={[0, 1.0, 0]} frac={flowing ? run.diffPressurePsi : 0} r={0.26} />
        {L([0, 1.6, 0], 'ΔP gauge', `${run.diffPressurePsi} psi`)}
      </Part>
      <Part id="cylinder" position={[5.2, -1.9, 0]} offset={[0.8, 0, 0.6]}>
        <MeasuringCylinder volume={explore ? run.oilRecoveredMl : vol} labels={labels && !explore} />
        {L([-0.9, 4.45, 0], 'Effluent · oil recovered', `${vol.toFixed(2)} mL of ${run.ooipCc.toFixed(2)} mL OOIP`)}
      </Part>

      <Plumbing>
        <Line points={[[-6.3, -0.9, -0.9], [-6.3, 1.05, -0.9], [-6.05, 1.05, -0.9]]} color="#2b2e33" r={0.04} />
        <Line points={[[-3.4, 1.7, -1.9], [-2.4, 1.9, -1.3], [-0.6, CORE_R + 0.5, -0.6], [0, CORE_R + 0.6, -0.1]]} />
        <PipeFlow points={accIn} color={run.color} active={flowing && !steam} speed={1 + run.flowRateMlMin / 80} />
        <PipeFlow points={steamIn} color="#ff8a5c" active={flowing && steam} speed={1 + run.flowRateMlMin / 80} />
        <PipeFlow points={outlet} color="#ffb340" active={flowing} speed={1} />
      </Plumbing>
    </group>
  )
}

/** Outline box + name tag that follows the hovered / selected part. */
function Highlight({ id, color, tag }: { id: PartId | null; color: string; tag: boolean }) {
  const { refs } = useContext(RigCtx)
  const ls = useRef<THREE.LineSegments>(null)
  const tagRef = useRef<THREE.Group>(null)
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), [])
  const box = useMemo(() => new THREE.Box3(), [])
  const v = useMemo(() => new THREE.Vector3(), [])
  const s = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const o = id ? refs.current[id] : undefined
    const show = !!o
    if (ls.current) ls.current.visible = show
    if (tagRef.current) tagRef.current.visible = show
    if (!o || !ls.current) return
    box.setFromObject(o)
    if (box.isEmpty()) { ls.current.visible = false; return }
    box.getCenter(v); box.getSize(s)
    ls.current.position.copy(v)
    ls.current.scale.set(s.x + 0.14, s.y + 0.14, s.z + 0.14)
    tagRef.current?.position.set(v.x, box.max.y + 0.35, v.z)
  })
  return (
    <>
      <lineSegments ref={ls} geometry={geo} visible={false}><lineBasicMaterial color={color} transparent opacity={0.95} toneMapped={false} /></lineSegments>
      {tag && id && (
        <group ref={tagRef} visible={false}>
          <Html center distanceFactor={9} style={{ pointerEvents: 'none' }}><div className="rig-label" style={{ borderColor: color }}>{PART[id].name}<span>{PART[id].role}</span></div></Html>
        </group>
      )}
    </>
  )
}

export interface CoreFloodSceneProps {
  run: FloodRun
  t: number
  labels?: boolean
  mode?: RigMode
  /** 0 = assembled, 1 = fully dismantled (explore mode only) */
  explode?: number
  selected?: PartId | null
  onSelect?: (id: PartId | null) => void
}

export default memo(function CoreFloodScene(props: CoreFloodSceneProps) {
  return (
    <SceneFrame>
      {({ quality, attach, degrade }) => (
        <Canvas shadows={quality === 'high'} dpr={quality === 'high' ? [1, 1.5] : 1} camera={{ position: [-0.8, 3.4, 12.5], fov: 40 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'default' }} onCreated={({ gl }) => attach(gl)}
          onPointerMissed={() => { if (props.mode === 'explore') props.onSelect?.(null) }}>
          <RigScene {...props} hi={quality === 'high'} degrade={degrade} />
        </Canvas>
      )}
    </SceneFrame>
  )
})

const FOV = 40
const VIEW_DIR = new THREE.Vector3(0.32, 0.34, 1).normalize()

function RigScene({ run, t, labels = true, mode = 'replay', explode = 0, selected = null, onSelect, hi, degrade }: CoreFloodSceneProps & { hi: boolean; degrade: () => void }) {
  const ref = useRef<CameraControls>(null)
  const ex = useRef(0)
  const refs = useRef<Partial<Record<PartId, THREE.Object3D>>>({})
  const [hover, setHover] = useState<PartId | null>(null)
  const explore = mode === 'explore'
  const target = explore ? explode : 0
  useFrame((_, dt) => { ex.current += (target - ex.current) * Math.min(1, dt * 3.2) })
  useEffect(() => { if (!explore) { setHover(null); document.body.style.cursor = '' } }, [explore])
  useEffect(() => () => { document.body.style.cursor = '' }, [])

  // The rig is ~13 units wide (steam generator at x≈-7 to the cylinder at x≈5.6): pull back on narrower viewports.
  const { size } = useThree()
  const aspect = size.width / Math.max(1, size.height)
  const k = Math.round((aspect < 1.9 ? Math.min(2.6, 1.9 / aspect) : 1) * 20) / 20

  // Camera: overview, or fly to the selected part (re-aimed once the dismantle animation settles).
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const box = new THREE.Box3(), sphere = new THREE.Sphere(), centre = new THREE.Vector3()
    const aim = (smooth: boolean) => {
      const o = explore && selected ? refs.current[selected] : undefined
      if (!o) {
        const z = 1 + 0.22 * target
        c.setLookAt(-0.8, 3.4 * k * z, 12.5 * k * z, -0.8, target * 0.4, target * 0.6, smooth)
        return
      }
      box.setFromObject(o)
      if (box.isEmpty()) return
      box.getBoundingSphere(sphere); box.getCenter(centre)
      const fit = Math.max(1.2, sphere.radius) / Math.sin(((FOV / 2) * Math.PI) / 180)
      const dist = fit * (aspect < 1 ? 1.45 / aspect : 1.35)
      const p = centre.clone().addScaledVector(VIEW_DIR, dist)
      c.setLookAt(p.x, p.y, p.z, centre.x, centre.y, centre.z, smooth)
    }
    aim(true)
    const id = setTimeout(() => aim(true), 900)
    return () => clearTimeout(id)
  }, [explore, selected, target, k, aspect])

  const ctx = useMemo<RigCtxValue>(() => ({ ex, mode, hover, setHover, onSelect: id => onSelect?.(id), refs }), [mode, hover, onSelect])

  return (
    <RigCtx.Provider value={ctx}>
      {hi && <PerformanceMonitor onDecline={degrade} />}
      <color attach="background" args={['#04070d']} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 8, 6]} intensity={1.5} castShadow={hi} shadow-mapSize={[1024, 1024]} />
      <pointLight position={[0, 0, 2.5]} intensity={run.tempC > 60 && !explore ? 4 : 1.5} color="#ff7a45" distance={6} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -6]} scale={[16, 3, 1]} color="#a8c0ff" />
        <Lightformer form="rect" intensity={1.4} position={[6, 2, 5]} scale={[6, 4, 1]} color="#ffd9b0" />
      </Environment>
      <Rig run={run} t={t} labels={labels} />
      {explore && <Highlight id={hover && hover !== selected ? hover : null} color="#9fb3c8" tag />}
      {explore && <Highlight id={selected} color="#f5a524" tag={false} />}
      {hi && <ContactShadows position={[0, -1.88, 0]} opacity={0.55} scale={18} blur={2.4} far={4} resolution={256} />}
      <CameraControls ref={ref} makeDefault minDistance={explore ? 1.5 : 5} maxDistance={45} maxPolarAngle={Math.PI * 0.55} />
      {hi && (
        <EffectComposer multisampling={2}>
          <Bloom intensity={0.6} luminanceThreshold={0.7} mipmapBlur />
          <Vignette offset={0.25} darkness={0.6} />
        </EffectComposer>
      )}
    </RigCtx.Provider>
  )
}
