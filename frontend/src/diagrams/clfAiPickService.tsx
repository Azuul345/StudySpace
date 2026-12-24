import { Arrow, Box } from './parts'

const picks = [
  ['Audio to text', 'Transcribe'],
  ['Text to audio', 'Polly'],
  ['Change language', 'Translate'],
  ['Run a chatbot', 'Lex'],
  ['Check photos, video', 'Rekognition'],
  ['Read scanned forms', 'Textract'],
  ['Meaning of text', 'Comprehend'],
  ['Suggest products', 'Personalize'],
]

export function ClfAiPickServiceBody() {
  return (
    <>
      {picks.map(([need, service], i) => {
        const x = i < 4 ? 10 : 330
        const y = 15 + (i % 4) * 60
        return (
          <g key={service}>
            <Box x={x} y={y} w={155} h={42} label={need} />
            <Arrow from={[x + 155, y + 21]} to={[x + 180, y + 21]} />
            <Box x={x + 180} y={y} w={120} h={42} label={service} accent />
          </g>
        )
      })}
    </>
  )
}
