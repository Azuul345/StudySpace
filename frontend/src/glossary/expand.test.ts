import { describe, expect, it } from 'vitest'
import { acronymsIn, expandAcronyms as x, unknownAcronyms } from './expand'

describe('expandAcronyms', () => {
  it('adds the full words after every occurrence, not only the first', () => {
    expect(x('A VPC and another VPC.')).toBe('A VPC (Virtual Private Cloud) and another VPC (Virtual Private Cloud).')
  })

  it('handles plurals', () => {
    expect(x('Two VPCs in two AZs')).toBe('Two VPCs (Virtual Private Clouds) in two AZs (Availability Zones)')
  })

  it('only matches whole words', () => {
    expect(x('DynamoDB, CloudFront, VPCE1 and gp3')).toBe('DynamoDB, CloudFront, VPCE1 and gp3')
  })

  it('puts the words after a hyphenated compound and after a possessive', () => {
    expect(x('an EC2-based app')).toBe('an EC2-based (Elastic Compute Cloud) app')
    expect(x("the VPC's route table")).toBe("the VPC's (Virtual Private Cloud) route table")
  })

  it('uses square brackets inside brackets', () => {
    expect(x('a private network (VPC) here')).toBe('a private network (VPC [Virtual Private Cloud]) here')
  })

  it.each([
    'VPC (Virtual Private Cloud)',
    'Virtual Private Cloud (VPC)',
    'Amazon Virtual Private Cloud (Amazon VPC)',
    'Virtual Private Cloud, or VPC,',
    'VPC stands for Virtual Private Cloud',
    'Elastic Compute Cloud (Amazon EC2)',
  ])('does not double up: %s', (text) => {
    expect(x(text)).toBe(text)
  })

  it('leaves links alone', () => {
    expect(x('see https://aws.amazon.com/VPC/ now')).toBe('see https://aws.amazon.com/VPC/ now')
  })

  it('expanding twice changes nothing more', () => {
    const once = x('AWS KMS encrypts EBS volumes in a VPC (see IAM).')
    expect(x(once)).toBe(once)
  })
})

describe('finding acronyms', () => {
  it('lists each known acronym of a text once', () => {
    expect(acronymsIn('VPC A, VPC B, two AZs')).toEqual([
      ['VPC', 'Virtual Private Cloud'],
      ['AZ', 'Availability Zone'],
    ])
  })

  it('reports acronym-like words the glossary does not know, mixed case included', () => {
    expect(unknownAcronyms('The QZX and ZaaS of a VPC on DynamoDB with QQv4')).toEqual(['QZX', 'ZaaS', 'QQv4'])
  })
})
