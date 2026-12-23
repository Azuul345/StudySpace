import { Arrow, Box, Steps } from './parts'

export function ClfIdentityAccessBody() {
  return (
    <>
      <Box x={10} y={20} w={150} h={50} label="Staff member" />
      <Box x={230} y={20} w={170} h={50} label="Identity Center" sub="single sign-on" />
      <Box x={470} y={20} w={160} h={50} label="IAM role" sub="temporary credentials" accent />
      <Box x={230} y={90} w={170} h={50} label="EC2 or Lambda" sub="code on AWS" />
      <Box x={10} y={160} w={150} h={50} label="IAM user" sub="long-term keys" />
      <Box x={230} y={160} w={170} h={50} label="IAM user group" sub="shared permissions" />
      <Box x={470} y={160} w={160} h={50} label="Policies" sub="allow or deny" accent />
      <Arrow from={[160, 45]} to={[230, 45]} />
      <Arrow from={[400, 45]} to={[470, 45]} />
      <Arrow from={[400, 115]} to={[500, 70]} />
      <Arrow from={[160, 185]} to={[230, 185]} />
      <Arrow from={[400, 185]} to={[470, 185]} />
      <Arrow from={[550, 70]} to={[550, 160]} />
      <Steps
        x={10}
        y={240}
        items={[
          'Signing in proves who you are (authentication)',
          'Policies decide what you may do (authorization)',
          'Access is denied by default, and an explicit deny beats any allow',
        ]}
      />
    </>
  )
}
