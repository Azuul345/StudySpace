import { Arrow, Box, Note } from './parts'

const tools = [
  { x: 10, when: 'Before building', name: 'Pricing Calculator', does: 'estimate' },
  { x: 230, when: 'While spending', name: 'AWS Budgets', does: 'alert' },
  { x: 450, when: 'Looking back', name: 'AWS Cost Explorer', does: 'analyze and forecast' },
]

export function ClfCostToolsBody() {
  return (
    <>
      {tools.map((t) => (
        <g key={t.name}>
          <Note x={t.x + 90} y={28} anchor="middle">{t.when}</Note>
          <Box x={t.x} y={42} w={180} h={56} label={t.name} sub={t.does} accent />
        </g>
      ))}
      <Arrow from={[190, 70]} to={[230, 70]} />
      <Arrow from={[410, 70]} to={[450, 70]} />
      <Box x={120} y={130} w={400} h={52} label="Consolidated billing" sub="one payer, usage added up for volume tiers" />
      <Note x={10} y={215}>Budgets and Cost Explorer work with real usage; the calculator estimates.</Note>
    </>
  )
}
