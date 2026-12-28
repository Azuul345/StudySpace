import { Arrow, Box, Note } from './parts'

const ROWS: [string, string][] = [
  ['Copy or re-sync over the line', 'AWS DataSync'],
  ['Partners send by SFTP or FTPS', 'AWS Transfer Family'],
  ['Site apps keep NFS, SMB, iSCSI', 'AWS Storage Gateway'],
  ['Line too slow, data static', 'Data Transfer Terminal'],
]

export function SaaDataTransferChoiceBody() {
  return (
    <>
      <Note x={140} y={18} anchor="middle">What is the job?</Note>
      <Note x={500} y={18} anchor="middle">Start with</Note>
      {ROWS.map(([need, service], i) => (
        <g key={service}>
          <Box x={20} y={30 + i * 48} w={240} h={36} label={need} />
          <Arrow from={[260, 48 + i * 48]} to={[390, 48 + i * 48]} />
          <Box x={390} y={30 + i * 48} w={220} h={36} label={service} accent />
        </g>
      ))}
      <Note x={20} y={238}>Data Transfer Terminal needs Enterprise Support or approval from AWS Support.</Note>
    </>
  )
}
