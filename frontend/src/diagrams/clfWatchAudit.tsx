import { Arrow, Box, Note } from './parts'

const rows = [
  { y: 20, question: 'How is it performing?', service: 'Amazon CloudWatch', holds: 'metrics, logs, alarms' },
  { y: 90, question: 'Who did what, and when?', service: 'AWS CloudTrail', holds: 'event history, trails' },
  { y: 160, question: 'How was it set up?', service: 'AWS Config', holds: 'resource history, rules' },
]

export function ClfWatchAuditBody() {
  return (
    <>
      {rows.map((r) => (
        <g key={r.service}>
          <Box x={20} y={r.y} w={240} h={52} label={r.question} />
          <Box x={350} y={r.y} w={270} h={52} label={r.service} sub={r.holds} accent />
          <Arrow from={[260, r.y + 26]} to={[350, r.y + 26]} />
        </g>
      ))}
      <Note x={10} y={245}>AWS Config can remediate noncompliance; it does not block changes.</Note>
    </>
  )
}
