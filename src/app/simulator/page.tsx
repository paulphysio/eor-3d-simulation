import Simulator from '../../components/sections/Simulator'
import { pageMeta } from '../../lib/seo'

export const metadata = pageMeta(
  '/simulator',
  "3D Hot Alkali–Polymer Flood Simulator",
  "Run a real-time 3D simulation of a hot alkali–polymer flood at 80 °C in a Niger Delta heavy-oil reservoir, driven by a random-forest proxy trained on 200 Eclipse runs.",
)

export default function SimulatorPage() {
  return <Simulator />
}
