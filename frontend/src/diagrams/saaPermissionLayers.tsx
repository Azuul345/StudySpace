import { Arrow, Box, Group, Note } from './parts'

export function SaaPermissionLayersBody() {
  return (
    <>
      <Box x={200} y={10} w={240} h={40} label="Request" />
      <Arrow from={[320, 50]} to={[320, 72]} />
      <Box x={140} y={72} w={360} h={48} label="Explicit deny anywhere?" sub="if yes, the request is denied" accent />
      <Arrow from={[320, 120]} to={[320, 142]} />
      <Group x={40} y={142} w={560} h={98} label="Limits: they grant nothing" />
      <Box x={60} y={172} w={250} h={52} label="SCP and RCP" sub="organization guardrails" />
      <Box x={330} y={172} w={250} h={52} label="Permissions boundary" sub="cap on one user or role" />
      <Arrow from={[320, 240]} to={[320, 262]} />
      <Box x={140} y={262} w={360} h={48} label="A policy that allows it" sub="identity-based or resource-based" />
      <Note x={320} y={332} anchor="middle">Simplified: one account, and some grants skip a boundary. Cross-account needs both sides.</Note>
    </>
  )
}
