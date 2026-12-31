import { Arrow, Box, Note } from './parts'

const ROWS: [string, string][] = [
  ['Move servers for good', 'AWS Transform MGN'],
  ['Stay put, recover in AWS', 'Elastic Disaster Recovery'],
  ['One image file to an AMI', 'VM Import/Export'],
  ['Keep the VMware tools', 'Elastic VMware Service'],
]

export function SaaServerMoveChoiceBody() {
  return (
    <>
      <Note x={130} y={18} anchor="middle">What is the need?</Note>
      <Note x={500} y={18} anchor="middle">Service</Note>
      {ROWS.map(([need, choice], i) => (
        <g key={choice}>
          <Box x={20} y={30 + i * 44} w={220} h={34} label={need} />
          <Arrow from={[240, 47 + i * 44]} to={[390, 47 + i * 44]} />
          <Box x={390} y={30 + i * 44} w={220} h={34} label={choice} accent />
        </g>
      ))}
    </>
  )
}
