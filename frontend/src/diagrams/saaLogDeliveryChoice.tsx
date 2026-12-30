import { Arrow, Box, Note } from './parts'

const ROWS: [string, string][] = [
  ['A number to alarm on', 'Metric filter'],
  ['Lines elsewhere within moments', 'Subscription filter'],
  ['A batch copy, delay is fine', 'Export to S3'],
  ['Search stored logs on demand', 'Logs Insights'],
]

export function SaaLogDeliveryChoiceBody() {
  return (
    <>
      <Note x={130} y={18} anchor="middle">What should come out?</Note>
      <Note x={500} y={18} anchor="middle">CloudWatch Logs feature</Note>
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
