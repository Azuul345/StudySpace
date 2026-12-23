import { Box, Note } from './parts'

const rows = [
  { y: 15, label: 'Application Load Balancer', sub: 'layer 7: HTTP and HTTPS', notes: ['Routes by URL path, host name', 'and other request content'] },
  { y: 90, label: 'Network Load Balancer', sub: 'layer 4: TCP, UDP, TLS', notes: ['Very high connection volumes and', 'a static IP address per zone'] },
  { y: 165, label: 'Gateway Load Balancer', sub: 'layer 3 gateway', notes: ['Sends traffic through third-party', 'firewalls and inspection tools'] },
]

export function ClfElbTypesBody() {
  return (
    <>
      {rows.map((r) => (
        <g key={r.label}>
          <Box x={10} y={r.y} w={280} h={60} label={r.label} sub={r.sub} />
          <Note x={310} y={r.y + 27}>{r.notes[0]}</Note>
          <Note x={310} y={r.y + 45}>{r.notes[1]}</Note>
        </g>
      ))}
      <Note x={10} y={255}>The Classic Load Balancer is the previous generation.</Note>
    </>
  )
}
