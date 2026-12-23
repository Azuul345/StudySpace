import { Arrow, Box, Group, Note } from './parts'

export function ClfHybridConnectivityBody() {
  return (
    <>
      <Box x={10} y={20} w={150} h={55} label="Data center" sub="whole network" />
      <Box x={10} y={125} w={150} h={55} label="Remote worker" sub="one laptop" />
      <Group x={430} y={10} w={205} h={190} label="VPC" />
      <Box x={443} y={40} w={182} h={55} label="Virtual private gateway" sub="AWS side" />
      <Box x={443} y={125} w={182} h={55} label="VPN endpoint" sub="Client VPN" />
      <Arrow from={[160, 35]} to={[443, 55]} dashed />
      <Arrow from={[160, 62]} to={[443, 80]} />
      <Arrow from={[160, 152]} to={[443, 152]} dashed />
      <Note x={300} y={30} anchor="middle">Site-to-Site VPN</Note>
      <Note x={300} y={92} anchor="middle">Direct Connect</Note>
      <Note x={300} y={142} anchor="middle">Client VPN</Note>
      <Arrow from={[10, 225]} to={[40, 225]} dashed />
      <Note x={48} y={229}>Encrypted tunnel, usually over the internet</Note>
      <Arrow from={[10, 250]} to={[40, 250]} />
      <Note x={48} y={254}>Dedicated private link that does not cross the public internet</Note>
    </>
  )
}
