import { Arrow, Box, Group, Note } from './parts'

export function ClfAccountGovernanceBody() {
  return (
    <>
      <Box x={200} y={10} w={240} h={44} label="AWS Control Tower" sub="sets up and governs" />
      <Arrow from={[320, 54]} to={[320, 72]} />
      <Group x={10} y={72} w={620} h={160} label="AWS Organizations" />
      <Box x={25} y={105} w={180} h={52} label="Management account" sub="pays; SCPs skip it" />
      <Box x={240} y={105} w={160} h={52} label="Service control" sub="policy (a ceiling)" accent />
      <Box x={450} y={105} w={165} h={52} label="OU" sub="group of accounts" />
      <Arrow from={[400, 131]} to={[450, 131]} />
      <Box x={450} y={175} w={165} h={44} label="Member accounts" />
      <Arrow from={[532, 157]} to={[532, 175]} />
      <Note x={10} y={255}>A service control policy sets maximum permissions and grants nothing.</Note>
    </>
  )
}
