import { Arrow, Box, Group, Note } from './parts'

const rows = [
  { y: 45, gateway: 'S3 File Gateway', protocol: 'NFS or SMB files', cloud: 'Objects in Amazon S3' },
  { y: 105, gateway: 'Volume Gateway', protocol: 'iSCSI disks', cloud: 'S3 data, EBS snapshots' },
  { y: 165, gateway: 'Tape Gateway', protocol: 'virtual tapes', cloud: 'Tapes kept in S3' },
]

export function ClfStorageGatewayBody() {
  return (
    <>
      <Group x={10} y={10} w={270} h={215} label="Your site" />
      <Group x={360} y={10} w={270} h={215} label="AWS" />
      {rows.map((r) => (
        <g key={r.gateway}>
          <Box x={30} y={r.y} w={230} h={48} label={r.gateway} sub={r.protocol} />
          <Box x={380} y={r.y} w={230} h={48} label={r.cloud} accent />
          <Arrow from={[260, r.y + 24]} to={[380, r.y + 24]} />
        </g>
      ))}
      <Note x={10} y={250}>Storage Gateway connects applications on your site to storage in AWS.</Note>
    </>
  )
}
