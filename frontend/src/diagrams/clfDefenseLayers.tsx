import { Arrow, Box, Note } from './parts'

export function ClfDefenseLayersBody() {
  return (
    <>
      <Box x={10} y={20} w={90} h={60} label="Internet" />
      <Box x={130} y={20} w={130} h={60} label="AWS Shield" sub="DDoS attacks" accent />
      <Box x={290} y={20} w={130} h={60} label="AWS WAF" sub="web requests" accent />
      <Box x={450} y={20} w={130} h={60} label="Security group" sub="ports, sources" accent />
      <Box x={594} y={20} w={40} h={60} label="App" />
      <Arrow from={[100, 50]} to={[130, 50]} />
      <Arrow from={[260, 50]} to={[290, 50]} />
      <Arrow from={[420, 50]} to={[450, 50]} />
      <Arrow from={[580, 50]} to={[594, 50]} />
      <Note x={10} y={115}>Shield Standard: automatic, no extra charge, common network and transport attacks</Note>
      <Note x={10} y={140}>WAF: checks HTTP and HTTPS requests, for example for SQL injection</Note>
      <Note x={10} y={165}>Security group: a stateful virtual firewall with allow rules only</Note>
    </>
  )
}
