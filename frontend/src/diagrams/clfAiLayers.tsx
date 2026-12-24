import { Arrow, Box, Note } from './parts'

const layers = [
  { y: 15, label: 'Ready-made AI services', sub: 'pretrained for one task', notes: ['Call Textract, Transcribe,', 'Rekognition and others'] },
  { y: 90, label: 'Amazon Bedrock', sub: 'foundation models by API', notes: ['Build generative AI apps', 'without managing servers'] },
  { y: 165, label: 'SageMaker AI and frameworks', sub: 'your own or customized models', notes: ['Build, train and host', 'with much more control'] },
]

export function ClfAiLayersBody() {
  return (
    <>
      {layers.map((l) => (
        <g key={l.label}>
          <Box x={40} y={l.y} w={280} h={60} label={l.label} sub={l.sub} />
          <Note x={340} y={l.y + 27}>{l.notes[0]}</Note>
          <Note x={340} y={l.y + 45}>{l.notes[1]}</Note>
        </g>
      ))}
      <Arrow from={[20, 20]} to={[20, 220]} />
      <Note x={10} y={255}>Further down: more control, more skill needed and more work to run.</Note>
    </>
  )
}
