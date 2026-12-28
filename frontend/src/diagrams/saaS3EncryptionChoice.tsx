import { Arrow, Box, Note } from './parts'

const ROWS: [string, string][] = [
  ['Nothing to manage', 'SSE-S3 (default)'],
  ['Control and audit the key', 'SSE-KMS'],
  ['Two layers required', 'DSSE-KMS'],
  ['You send the key each time', 'SSE-C (if blocked, enable)'],
  ['S3 never sees plaintext', 'Client-side encryption'],
]

export function SaaS3EncryptionChoiceBody() {
  return (
    <>
      <Note x={130} y={18} anchor="middle">What does the data need?</Note>
      <Note x={500} y={18} anchor="middle">Encryption choice</Note>
      {ROWS.map(([need, choice], i) => (
        <g key={choice}>
          <Box x={20} y={30 + i * 44} w={220} h={34} label={need} />
          <Arrow from={[240, 47 + i * 44]} to={[390, 47 + i * 44]} />
          <Box x={390} y={30 + i * 44} w={220} h={34} label={choice} accent />
        </g>
      ))}
    </>
  )
}
