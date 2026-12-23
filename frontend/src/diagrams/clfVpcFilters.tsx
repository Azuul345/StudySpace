import { Arrow, Box, Group, Note } from './parts'

export function ClfVpcFiltersBody() {
  return (
    <>
      <Box x={10} y={75} w={90} h={50} label="Traffic" />
      <Group x={130} y={10} w={500} h={170} label="Subnet" />
      <Box x={160} y={65} w={145} h={70} label="Network ACL" sub="subnet edge" accent />
      <Box x={345} y={65} w={145} h={70} label="Security group" sub="on the resource" accent />
      <Box x={530} y={65} w={80} h={70} label="EC2" />
      <Arrow from={[100, 100]} to={[160, 100]} />
      <Arrow from={[305, 100]} to={[345, 100]} />
      <Arrow from={[490, 100]} to={[530, 100]} />
      <Note x={10} y={210}>Network ACL: stateless, allow and deny rules, checked in rule number order</Note>
      <Note x={10} y={235}>Security group: stateful, allow rules only, replies are allowed automatically</Note>
    </>
  )
}
