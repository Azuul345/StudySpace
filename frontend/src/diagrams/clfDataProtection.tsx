import { Arrow, Box, Note } from './parts'

export function ClfDataProtectionBody() {
  return (
    <>
      <Box x={10} y={40} w={130} h={60} label="User" sub="web browser" />
      <Box x={230} y={40} w={160} h={60} label="Load balancer" sub="ACM certificate" accent />
      <Box x={480} y={40} w={150} h={60} label="Stored data" sub="encrypted at rest" />
      <Box x={480} y={150} w={150} h={60} label="AWS KMS" sub="manages the keys" accent />
      <Arrow from={[140, 70]} to={[230, 70]} />
      <Note x={185} y={60} anchor="middle">TLS</Note>
      <Arrow from={[390, 70]} to={[480, 70]} />
      <Arrow from={[555, 150]} to={[555, 100]} />
      <Note x={10} y={150}>In transit: data moving between systems</Note>
      <Note x={10} y={175}>At rest: data kept in storage</Note>
      <Note x={10} y={235}>Simplified: the application between the load balancer and storage is left out.</Note>
    </>
  )
}
