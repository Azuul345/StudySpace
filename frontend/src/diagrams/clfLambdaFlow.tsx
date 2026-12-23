import { Arrow, Box, Note } from './parts'

export function ClfLambdaFlowBody() {
  return (
    <>
      <Box x={10} y={40} w={170} h={60} label="Event source" sub="Amazon S3" />
      <Box x={235} y={40} w={170} h={60} label="Trigger" sub="connects the two" />
      <Box x={460} y={40} w={170} h={60} label="Lambda function" sub="your code runs" accent />
      <Arrow from={[180, 70]} to={[235, 70]} />
      <Arrow from={[405, 70]} to={[460, 70]} />
      <Note x={10} y={140}>The function receives the event as data and runs in the runtime you chose.</Note>
      <Note x={10} y={162}>By default you pay for requests and for how long the code runs.</Note>
    </>
  )
}
