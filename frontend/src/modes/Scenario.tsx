import { OptionList } from './OptionList'
import type { ModeProps } from './types'

/// A scenario question with several correct answers: checkboxes. Single-answer scenarios are `mcq` with a scenario and get radios.
export const Scenario = (props: ModeProps) => <OptionList {...props} many />
