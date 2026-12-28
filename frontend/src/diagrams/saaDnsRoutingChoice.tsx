import { Arrow, Box, Note } from './parts'

const ROWS: [string, string][] = [
  ['Standby until failure', 'Failover'],
  ['Shares by percentage', 'Weighted'],
  ['Fastest Region', 'Latency'],
  ['Country or continent rule', 'Geolocation'],
  ['Distance, adjustable', 'Geoproximity with bias'],
  ['Known address ranges', 'IP-based'],
  ['Several healthy answers', 'Multivalue answer'],
]

export function SaaDnsRoutingChoiceBody() {
  return (
    <>
      <Note x={130} y={18} anchor="middle">What must decide the answer?</Note>
      <Note x={500} y={18} anchor="middle">Routing policy</Note>
      {ROWS.map(([need, policy], i) => (
        <g key={policy}>
          <Box x={20} y={30 + i * 44} w={220} h={34} label={need} />
          <Arrow from={[240, 47 + i * 44]} to={[390, 47 + i * 44]} />
          <Box x={390} y={30 + i * 44} w={220} h={34} label={policy} accent />
        </g>
      ))}
    </>
  )
}
