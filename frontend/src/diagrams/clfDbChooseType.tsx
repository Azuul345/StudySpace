import { Box, Note } from './parts'

const rows = [
  { y: 15, need: 'Linked tables, SQL queries', service: 'Amazon RDS or Aurora', sub: 'relational' },
  { y: 75, need: 'Items found by key, no servers', service: 'Amazon DynamoDB', sub: 'key-value and document' },
  { y: 135, need: 'Existing MongoDB application', service: 'Amazon DocumentDB', sub: 'MongoDB compatible' },
  { y: 195, need: 'Highly connected data', service: 'Amazon Neptune', sub: 'graph' },
]

export function ClfDbChooseTypeBody() {
  return (
    <>
      {rows.map((r) => (
        <g key={r.service}>
          <Note x={10} y={r.y + 30}>{r.need}</Note>
          <Box x={320} y={r.y} w={300} h={50} label={r.service} sub={r.sub} />
        </g>
      ))}
    </>
  )
}
