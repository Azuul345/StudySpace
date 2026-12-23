import { Arrow, Box, Note } from './parts'

export function ClfDatabaseMigrationBody() {
  return (
    <>
      <Box x={10} y={60} w={170} h={60} label="Source database" sub="stays in use" />
      <Box x={460} y={60} w={170} h={60} label="Target in AWS" />
      <Arrow from={[180, 75]} to={[456, 75]} />
      <Arrow from={[180, 105]} to={[456, 105]} dashed />
      <Note x={320} y={68} anchor="middle">full load: existing data</Note>
      <Note x={320} y={125} anchor="middle">CDC: later changes</Note>
      <Note x={10} y={30}>Different engine? Convert schema and code first.</Note>
      <Note x={10} y={165}>Switch over when you are ready.</Note>
    </>
  )
}
