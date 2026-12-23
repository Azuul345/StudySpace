import { Arrow, Box, Note } from './parts'

export function ClfGlobalTrafficBody() {
  return (
    <>
      <Box x={10} y={95} w={80} h={55} label="User" />
      <Box x={180} y={15} w={180} h={55} label="Route 53" sub="answers DNS queries" accent />
      <Box x={180} y={95} w={180} h={55} label="CloudFront" sub="caches at the edge" accent />
      <Box x={180} y={175} w={180} h={55} label="Global Accelerator" sub="static IP addresses" accent />
      <Box x={460} y={95} w={170} h={55} label="Your application" sub="in AWS Regions" />
      <Arrow from={[90, 105]} to={[180, 45]} />
      <Arrow from={[90, 122]} to={[180, 122]} />
      <Arrow from={[90, 140]} to={[180, 200]} />
      <Arrow from={[360, 122]} to={[460, 122]} />
      <Arrow from={[360, 200]} to={[460, 140]} />
      <Note x={375} y={45}>name to address</Note>
      <Note x={10} y={260}>Route 53 answers the name lookup; the user then connects to that address</Note>
    </>
  )
}
