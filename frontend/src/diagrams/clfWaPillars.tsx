import { Box, Note } from './parts'

const pillars = [
  { x: 10, y: 15, label: 'Operational excellence', sub: 'run, observe, improve' },
  { x: 220, y: 15, label: 'Security', sub: 'protect data and systems' },
  { x: 430, y: 15, label: 'Reliability', sub: 'work correctly, recover' },
  { x: 10, y: 90, label: 'Performance efficiency', sub: 'resources that fit the need' },
  { x: 220, y: 90, label: 'Cost optimization', sub: 'value at the lowest price' },
  { x: 430, y: 90, label: 'Sustainability', sub: 'less environmental impact' },
]

export function ClfWaPillarsBody() {
  return (
    <>
      {pillars.map((p) => (
        <Box key={p.label} x={p.x} y={p.y} w={200} h={60} label={p.label} sub={p.sub} />
      ))}
      <Note x={10} y={185}>Pillars are traded off according to what the business needs.</Note>
      <Note x={10} y={205}>Security and operational excellence are generally not traded off.</Note>
    </>
  )
}
