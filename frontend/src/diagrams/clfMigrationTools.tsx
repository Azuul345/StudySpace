import { Arrow, Box } from './parts'

const rows = [
  ['Servers', 'AWS Transform MGN', 'Amazon EC2'],
  ['Database data', 'AWS DMS', 'database in AWS'],
  ['Files and objects', 'AWS DataSync', 'AWS storage'],
  ['Partner clients', 'Transfer Family', 'S3 or EFS'],
  ['Your own devices', 'Data Transfer Terminal', 'AWS storage'],
]

export function ClfMigrationToolsBody() {
  return (
    <>
      {rows.map(([what, tool, where], i) => (
        <g key={what}>
          <Box x={10} y={10 + i * 52} w={170} h={40} label={what} />
          <Arrow from={[180, 30 + i * 52]} to={[216, 30 + i * 52]} />
          <Box x={220} y={10 + i * 52} w={200} h={40} label={tool} accent />
          <Arrow from={[420, 30 + i * 52]} to={[456, 30 + i * 52]} />
          <Box x={460} y={10 + i * 52} w={170} h={40} label={where} />
        </g>
      ))}
    </>
  )
}
