import { Arrow, Box, Note } from './parts'

export function ClfDbStandbyVsReplicaBody() {
  return (
    <>
      <Box x={230} y={15} w={180} h={55} label="Primary database" sub="reads and writes" />
      <Box x={20} y={150} w={240} h={55} label="Multi-AZ standby" sub="takes over on failure" accent />
      <Box x={380} y={150} w={240} h={55} label="Read replica" sub="answers read queries" />
      <Arrow from={[270, 70]} to={[140, 150]} />
      <Arrow from={[370, 70]} to={[500, 150]} dashed />
      <Note x={20} y={110}>Synchronous copy</Note>
      <Note x={480} y={110}>Asynchronous copy</Note>
      <Note x={20} y={232}>One standby: no reads</Note>
      <Note x={380} y={232}>Read only; can lag behind</Note>
    </>
  )
}
