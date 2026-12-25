import { Arrow, Box, Group, Note } from './parts'

export function SaaInstanceLifecycleBody() {
  return (
    <>
      <Box x={10} y={30} w={130} h={60} label="Warm pool" sub="prepared, optional" />
      <Box x={10} y={125} w={130} h={60} label="Launch" sub="from template" />
      <Box x={175} y={125} w={130} h={60} label="Launch hook" sub="finish setup" accent />
      <Group x={335} y={95} w={140} h={110} label="Auto Scaling group" />
      <Box x={345} y={125} w={120} h={60} label="In service" sub="gets traffic" />
      <Box x={500} y={125} w={130} h={60} label="Termination hook" sub="save logs" accent />
      <Box x={500} y={230} w={130} h={45} label="Terminated" />
      <Arrow from={[140, 60]} to={[240, 125]} dashed />
      <Arrow from={[140, 155]} to={[175, 155]} />
      <Arrow from={[305, 155]} to={[345, 155]} />
      <Arrow from={[465, 155]} to={[500, 155]} />
      <Arrow from={[565, 185]} to={[565, 230]} />
      <Note x={240} y={230} anchor="middle">registered with the load balancer after the launch hook</Note>
    </>
  )
}
