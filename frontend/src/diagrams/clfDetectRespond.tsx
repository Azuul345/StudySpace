import { Arrow, Box, Note } from './parts'

export function ClfDetectRespondBody() {
  return (
    <>
      <Box x={10} y={15} w={190} h={55} label="Amazon GuardDuty" sub="threats in activity" />
      <Box x={225} y={15} w={190} h={55} label="Amazon Inspector" sub="software vulnerabilities" />
      <Box x={440} y={15} w={190} h={55} label="Amazon Macie" sub="sensitive data in S3" />
      <Box x={225} y={130} w={190} h={55} label="AWS Security Hub" sub="findings in one place" accent />
      <Box x={10} y={130} w={170} h={55} label="Amazon Detective" sub="root cause" accent />
      <Arrow from={[105, 70]} to={[275, 130]} />
      <Arrow from={[320, 70]} to={[320, 130]} />
      <Arrow from={[535, 70]} to={[365, 130]} />
      <Arrow from={[60, 70]} to={[60, 130]} dashed />
      <Note x={10} y={220}>Security Hub CSPM, a separate product, checks your settings against security standards.</Note>
    </>
  )
}
