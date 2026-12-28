import { Arrow, Box, Note } from './parts'

export function SaaServerlessWebAppBody() {
  return (
    <>
      <Box x={20} y={100} w={120} h={44} label="Browser" />
      <Box x={230} y={20} w={150} h={44} label="CloudFront" />
      <Box x={460} y={20} w={160} h={44} label="S3" sub="static pages" />
      <Box x={230} y={100} w={150} h={44} label="Cognito" sub="sign-in, tokens" />
      <Box x={230} y={180} w={150} h={44} label="API Gateway" accent />
      <Box x={460} y={130} w={160} h={44} label="Lambda" accent />
      <Box x={460} y={210} w={160} h={44} label="DynamoDB" />
      <Arrow from={[140, 108]} to={[230, 50]} />
      <Arrow from={[380, 42]} to={[460, 42]} />
      <Arrow from={[140, 122]} to={[230, 122]} />
      <Arrow from={[140, 136]} to={[230, 195]} />
      <Arrow from={[380, 195]} to={[460, 158]} />
      <Arrow from={[540, 174]} to={[540, 210]} />
      <Note x={20} y={265}>Large uploads go straight to S3 with a presigned URL.</Note>
    </>
  )
}
