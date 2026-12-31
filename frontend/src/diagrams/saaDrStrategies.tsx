import { Arrow, Box, Note } from './parts'

const ROWS: [string, string, string][] = [
  ['Backup and restore', 'Backups only', 'RPO hours, RTO up to 24 h'],
  ['Pilot light', 'Live data, servers off', 'RPO min, RTO tens of min'],
  ['Warm standby', 'Small working copy', 'RPO s, RTO min'],
  ['Active/active', 'Every Region serves', 'Near zero'],
]

export function SaaDrStrategiesBody() {
  return (
    <>
      <Note x={115} y={18} anchor="middle">Strategy</Note>
      <Note x={320} y={18} anchor="middle">Second Region holds</Note>
      <Note x={525} y={18} anchor="middle">Recovery</Note>
      {ROWS.map(([name, holds, time], i) => (
        <g key={name}>
          <Box x={20} y={30 + i * 44} w={190} h={34} label={name} accent />
          <Box x={225} y={30 + i * 44} w={190} h={34} label={holds} />
          <Box x={430} y={30 + i * 44} w={190} h={34} label={time} />
        </g>
      ))}
      <Arrow from={[10, 34]} to={[10, 194]} />
      <Note x={320} y={220} anchor="middle">Downwards: more cost, faster recovery</Note>
    </>
  )
}
