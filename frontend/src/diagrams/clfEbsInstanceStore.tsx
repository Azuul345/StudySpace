import { Arrow, Box, Group, Note } from './parts'

export function ClfEbsInstanceStoreBody() {
  return (
    <>
      <Group x={10} y={10} w={430} h={190} label="One Availability Zone" />
      <Group x={25} y={40} w={200} h={145} label="Host computer" />
      <Box x={40} y={68} w={170} h={45} label="EC2 instance" />
      <Box x={40} y={128} w={170} h={45} label="Instance store" sub="temporary" />
      <Box x={265} y={68} w={160} h={45} label="EBS volume" sub="persists on its own" accent />
      <Box x={475} y={68} w={155} h={45} label="EBS snapshot" sub="kept in Amazon S3" />
      <Arrow from={[210, 90]} to={[265, 90]} noHead />
      <Arrow from={[125, 113]} to={[125, 128]} noHead />
      <Arrow from={[425, 90]} to={[475, 90]} />
      <Note x={10} y={225}>Stopping or terminating the instance loses the instance store data.</Note>
      <Note x={10} y={247}>A snapshot can create a new volume in another Availability Zone of the Region.</Note>
    </>
  )
}
