import { Box, Note } from './parts'

const rows = [
  { y: 15, label: 'Amazon EC2', sub: 'virtual servers', notes: ['You choose the instance and manage', 'the guest OS and your software'], accent: false },
  { y: 90, label: 'Containers on AWS Fargate', sub: 'ECS or EKS manage them', notes: ['You package the app and set its CPU', 'and memory; no servers to manage'], accent: false },
  { y: 165, label: 'AWS Lambda', sub: 'functions run on events', notes: ['You bring the code; AWS runs', 'the servers underneath'], accent: true },
]

export function ClfComputeOptionsBody() {
  return (
    <>
      {rows.map((r) => (
        <g key={r.label}>
          <Box x={10} y={r.y} w={280} h={60} label={r.label} sub={r.sub} accent={r.accent} />
          <Note x={310} y={r.y + 27}>{r.notes[0]}</Note>
          <Note x={310} y={r.y + 45}>{r.notes[1]}</Note>
        </g>
      ))}
      <Note x={10} y={255}>Less to manage as you go down. Containers can also run on EC2.</Note>
    </>
  )
}
