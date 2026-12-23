import { Box, Note } from './parts'

const rows = [
  { y: 15, label: 'SQS queue', sub: 'consumers pull', notes: ['Keeps each message until it is', 'processed or retention runs out'] },
  { y: 90, label: 'SNS topic', sub: 'pushes to subscribers', notes: ['One published message goes to', 'subscribers whose filter allows it'] },
  { y: 165, label: 'EventBridge event bus', sub: 'default or Classic bus', notes: ['Rules match incoming events', 'and route them to targets'] },
]

export function ClfQueueTopicBusBody() {
  return (
    <>
      {rows.map((r) => (
        <g key={r.label}>
          <Box x={10} y={r.y} w={280} h={60} label={r.label} sub={r.sub} />
          <Note x={310} y={r.y + 27}>{r.notes[0]}</Note>
          <Note x={310} y={r.y + 45}>{r.notes[1]}</Note>
        </g>
      ))}
      <Note x={10} y={255}>Put a queue behind a topic to hold each copy.</Note>
    </>
  )
}
