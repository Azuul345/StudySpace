import { Arrow, Box, Note } from './parts'

export function ClfVpcLinksBody() {
  return (
    <>
      <Note x={10} y={20}>VPC peering: one to one</Note>
      <Box x={10} y={35} w={80} h={45} label="VPC A" />
      <Box x={130} y={35} w={80} h={45} label="VPC B" />
      <Arrow from={[90, 57]} to={[130, 57]} noHead />
      <Note x={320} y={20}>Transit Gateway: one central hub</Note>
      <Box x={420} y={70} w={110} h={55} label="Transit" sub="gateway" accent />
      <Box x={320} y={35} w={70} h={40} label="VPC A" />
      <Box x={320} y={125} w={70} h={40} label="VPC B" />
      <Box x={560} y={35} w={70} h={40} label="VPC C" />
      <Box x={560} y={125} w={70} h={40} label="On-prem" />
      <Arrow from={[390, 55]} to={[420, 85]} noHead />
      <Arrow from={[390, 145]} to={[420, 110]} noHead />
      <Arrow from={[530, 85]} to={[560, 55]} noHead />
      <Arrow from={[530, 110]} to={[560, 145]} noHead />
      <Note x={10} y={200}>PrivateLink: reach one service privately through an endpoint</Note>
      <Box x={10} y={215} w={120} h={50} label="Your VPC" />
      <Box x={180} y={215} w={150} h={50} label="Endpoint" sub="private IP" accent />
      <Box x={390} y={215} w={160} h={50} label="One service" />
      <Arrow from={[130, 240]} to={[180, 240]} />
      <Arrow from={[330, 240]} to={[390, 240]} />
    </>
  )
}
