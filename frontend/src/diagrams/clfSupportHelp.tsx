import { Box, Note } from './parts'

const plans = [
  { x: 10, name: 'Basic', has: 'no technical cases' },
  { x: 168, name: 'Business Support+', has: '24/7 engineers' },
  { x: 326, name: 'Enterprise', has: 'designated TAM' },
  { x: 484, name: 'Unified Operations', has: 'specialist engineers' },
]

const others = [
  { x: 10, w: 136, name: 'AWS re:Post', has: 'community answers' },
  { x: 154, w: 130, name: 'AWS Partners', has: 'outside firms' },
  { x: 292, w: 150, name: 'AWS Marketplace', has: 'third-party software' },
  { x: 450, w: 180, name: 'Professional Services', has: "AWS's own consultants" },
]

export function ClfSupportHelpBody() {
  return (
    <>
      <Note x={10} y={24}>Support plans, from least to most help</Note>
      {plans.map((p) => (
        <Box key={p.name} x={p.x} y={36} w={146} h={56} label={p.name} sub={p.has} accent />
      ))}
      <Note x={10} y={132}>Other places to get help</Note>
      {others.map((o) => (
        <Box key={o.name} x={o.x} y={144} w={o.w} h={56} label={o.name} sub={o.has} />
      ))}
    </>
  )
}
