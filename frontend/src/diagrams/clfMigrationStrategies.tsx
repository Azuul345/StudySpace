import { Box, Note } from './parts'

const rows = [
  ['Retire', 'switch it off'],
  ['Retain', 'leave it for now'],
  ['Rehost', 'move it unchanged'],
  ['Relocate', 'same platform, new place'],
  ['Repurchase', 'swap for another product'],
  ['Replatform', 'move and improve a little'],
  ['Refactor', 'redesign it'],
]

export function ClfMigrationStrategiesBody() {
  return (
    <>
      {rows.map(([name, note], i) => (
        <g key={name}>
          <Box x={10} y={10 + i * 36} w={200} h={30} label={name} />
          <Note x={230} y={30 + i * 36}>{note}</Note>
        </g>
      ))}
    </>
  )
}
