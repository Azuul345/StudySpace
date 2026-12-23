import { Box, Note } from './parts'

const families = [
  { label: 'General purpose', sub: 'balanced resources', note: 'Web servers, code repositories' },
  { label: 'Compute optimized', sub: 'fast processors', note: 'Batch work, media transcoding' },
  { label: 'Memory optimized', sub: 'large data in memory', note: 'In-memory databases, analytics' },
  { label: 'Storage optimized', sub: 'fast local storage', note: 'Very large data sets on local disks' },
  { label: 'Accelerated computing', sub: 'hardware accelerators', note: 'Graphics, pattern matching' },
  { label: 'HPC optimized', sub: 'high performance', note: 'Complex simulations at scale' },
]

export function ClfInstanceFamiliesBody() {
  return (
    <>
      {families.map((f, i) => (
        <g key={f.label}>
          <Box x={10} y={12 + i * 50} w={260} h={42} label={f.label} sub={f.sub} />
          <Note x={290} y={38 + i * 50}>{f.note}</Note>
        </g>
      ))}
    </>
  )
}
