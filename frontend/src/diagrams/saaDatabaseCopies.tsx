import { Arrow, Box, Group, Note } from './parts'

export function SaaDatabaseCopiesBody() {
  return (
    <>
      <Group x={10} y={10} w={620} h={85} label="Multi-AZ DB instance: one Region, two zones" />
      <Box x={30} y={38} w={170} h={45} label="Primary" sub="reads and writes" />
      <Box x={420} y={38} w={190} h={45} label="Standby" sub="no reads" accent />
      <Arrow from={[200, 60]} to={[420, 60]} />
      <Note x={310} y={52} anchor="middle">synchronous</Note>

      <Group x={10} y={105} w={620} h={85} label="Multi-AZ DB cluster: one Region, three zones" />
      <Box x={30} y={133} w={170} h={45} label="Writer" sub="reads and writes" />
      <Box x={420} y={133} w={190} h={45} label="Two standbys" sub="readable" accent />
      <Arrow from={[200, 155]} to={[420, 155]} />
      <Note x={310} y={147} anchor="middle">semisynchronous</Note>

      <Group x={10} y={200} w={620} h={85} label="Read replica: same or another Region" />
      <Box x={30} y={228} w={170} h={45} label="Source" sub="reads and writes" />
      <Box x={420} y={228} w={190} h={45} label="Replica" sub="reads, can be promoted" accent />
      <Arrow from={[200, 250]} to={[420, 250]} dashed />
      <Note x={310} y={242} anchor="middle">asynchronous</Note>

      <Group x={10} y={295} w={620} h={85} label="Aurora Global Database: across Regions" />
      <Box x={30} y={323} w={170} h={45} label="Primary Region" sub="writes" />
      <Box x={420} y={323} w={190} h={45} label="Secondary Regions" sub="read only" accent />
      <Arrow from={[200, 345]} to={[420, 345]} dashed />
      <Note x={310} y={337} anchor="middle">typically under 1 s lag</Note>
    </>
  )
}
