import { Arrow, Box, Group, Note } from './parts'

export function ClfVpcFiltersBody() {
  return (
    <>
      <Box x={10} y={75} w={80} h={55} label="Internet" />
      <Box x={105} y={75} w={90} h={55} label="Internet" sub="gateway" />
      <Group x={215} y={10} w={420} h={215} label="VPC" />
      <Group x={228} y={38} w={190} h={175} label="Public subnet" />
      <Group x={432} y={38} w={190} h={175} label="Private subnet" />
      <Box x={243} y={75} w={160} h={55} label="NAT gateway" />
      <Box x={447} y={140} w={160} h={55} label="EC2 instance" sub="security group" accent />
      <Note x={243} y={198}>Network ACL</Note>
      <Note x={447} y={72}>Network ACL</Note>
      <Arrow from={[90, 102]} to={[105, 102]} />
      <Arrow from={[195, 102]} to={[243, 102]} />
      <Arrow from={[447, 155]} to={[403, 118]} dashed />
      <Note x={10} y={250}>Network ACL: subnet level, stateless, allow and deny rules</Note>
      <Note x={10} y={275}>Security group: resource level, stateful, allow rules only</Note>
      <Note x={10} y={300}>Dashed: a private instance reaching out through the NAT gateway</Note>
    </>
  )
}
