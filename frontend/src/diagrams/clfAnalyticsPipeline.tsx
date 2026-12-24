import { Arrow, Box, Note } from './parts'

const stages = [
  { label: 'Ingest', notes: 'Kinesis Data Streams, Amazon Data Firehose' },
  { label: 'Store', notes: 'Amazon S3 as the data lake' },
  { label: 'Process', notes: 'AWS Glue or Amazon EMR' },
  { label: 'Query', notes: 'Athena on S3, or the Redshift warehouse' },
  { label: 'Visualize', notes: 'Quick Sight dashboards' },
]

export function ClfAnalyticsPipelineBody() {
  return (
    <>
      {stages.map((s, i) => (
        <g key={s.label}>
          <Box x={10} y={15 + i * 65} w={180} h={45} label={s.label} />
          <Note x={220} y={42 + i * 65}>{s.notes}</Note>
          {i > 0 && <Arrow from={[100, i * 65 - 5]} to={[100, 15 + i * 65]} />}
        </g>
      ))}
    </>
  )
}
