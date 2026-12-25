import { Arrow, Box, Group, Note } from './parts'

export function HybridResiliencyBody() {
  return (
    <>
      <Box x={10} y={110} w={120} h={60} label="Data center" sub="your routers" />
      <Group x={180} y={15} w={200} h={90} label="Direct Connect location 1" />
      <Box x={200} y={45} w={160} h={45} label="Connection" />
      <Group x={180} y={120} w={200} h={90} label="Direct Connect location 2" />
      <Box x={200} y={150} w={160} h={45} label="Connection" />
      <Box x={200} y={230} w={160} h={50} label="Site-to-Site VPN" sub="over the internet" />
      <Box x={500} y={110} w={130} h={60} label="AWS" sub="your VPCs" accent />
      <Arrow from={[130, 120]} to={[200, 68]} />
      <Arrow from={[130, 140]} to={[200, 170]} />
      <Arrow from={[130, 160]} to={[200, 255]} dashed />
      <Arrow from={[360, 68]} to={[500, 120]} />
      <Arrow from={[360, 172]} to={[500, 140]} />
      <Arrow from={[360, 255]} to={[500, 160]} dashed />
      <Note x={400} y={258}>backup path</Note>
      <Note x={10} y={310}>High resiliency: a connection at each of several locations.</Note>
      <Note x={10} y={330}>Maximum resiliency: at least two connections on separate devices</Note>
      <Note x={10} y={348}>at each of two or more locations.</Note>
    </>
  )
}
