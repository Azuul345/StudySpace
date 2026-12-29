export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface ExamSummary {
  code: string
  name: string
  version: string
}

export interface TopicSummary {
  id: number
  slug: string
  name: string
  questionCount: number
}

export interface DomainDetail {
  id: number
  slug: string
  name: string
  weightPercent: number
  topics: TopicSummary[]
}

export interface ExamDetail extends ExamSummary {
  domains: DomainDetail[]
}

export interface Lesson {
  summary: string
  keyPoints: string[]
  docLinks: string[]
  diagrams?: string[]
  sections?: { title: string; body: string; diagram?: string | null; areas?: string[] | null }[]
  simpleSummary?: string | null
  mnemonic?: string | null
  story?: string
  triggerWords?: string[]
  decisionCards?: DecisionCardData[]
  tryIt?: TryItData | null
}

export interface DecisionCardData {
  title: string
  chooseWhen: string[]
  id?: string | null
  purpose?: string | null
  options?: CardOption[] | null // present: shown as a table instead of the chooseWhen list
}

export interface CardOption {
  name: string
  what: string
  chooseWhen: string
  dontChooseWhen: string
}

export interface TryItData {
  title: string
  minutes: number
  steps: string[]
}

export interface TopicDetail {
  id: number
  slug: string
  name: string
  examCode: string
  domain: { id: number; name: string }
  lesson: Lesson | null
  questionCount: number
}

const BASE = '/api/v1'

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let title = `Request failed (${response.status}).`
    try {
      const problem = (await response.json()) as { title?: string }
      if (problem.title) title = problem.title
    } catch {
      // keep the generic message
    }
    throw new ApiError(response.status, title)
  }
  return (await response.json()) as T
}

async function get<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, { headers: { Accept: 'application/json' } })
  } catch {
    throw new ApiError(0, 'Cannot reach the API. Is the backend running?')
  }
  return parse<T>(response)
}

export const getExams = () => get<ExamSummary[]>('/exams')
export const getExam = (code: string) => get<ExamDetail>(`/exams/${encodeURIComponent(code)}`)
export const getTopic = (id: number) => get<TopicDetail>(`/topics/${id}`)

// ---- Practice (P5) ----

export type QuestionType = 'mcq' | 'multi' | 'scenario' | 'matching' | 'truefalse' | 'ordering' | 'typed'

export interface Question {
  id: number
  /// The content id in the pack.
  ref?: string
  type: QuestionType
  prompt: string
  simplePrompt?: string | null
  mnemonic?: string | null
  difficulty: number
  tags: string[]
  topicId: number
  scenario: { id: number; text: string } | null
  options: { id: string; text: string }[] | null
  pairs: { lefts: string[]; rights: string[] } | null
  steps: string[] | null
}

/// The answer shapes the server grades: selected / value / order / pairs / text.
export type Answer =
  | { selected: string[] }
  | { value: boolean }
  | { order: number[] }
  | { pairs: { left: string; right: string }[] }
  | { text: string }

export type PracticeForm = 'full' | 'drill' | 'daily' | 'bank' | 'scenario' | 'path' | 'check' | 'check'

export interface CreateAttempt {
  examCode: string
  form: PracticeForm
  topicId?: number
  domainId?: number
  scenarioId?: number
  count?: number
  stepId?: string
  part?: string
}

export interface Attempt {
  attemptId: number
  form: PracticeForm
  startedAt: string
  timeLimitSeconds: number | null
  questions: Question[]
  /// Only on an attempt read back: what is already answered, and whether it is finished.
  answers?: SavedAnswer[]
  finishedAt?: string | null
}

export type SavedAnswer = AnswerResult & { given: Answer }

export interface AnswerResult {
  questionId: number
  isCorrect: boolean
  needsConfirmation: boolean
  explanation: string
  simpleExplanation?: string | null
  caveat?: string | null
  correct: unknown
}

export interface QuestionOutcome {
  questionId: number
  prompt: string
  answered: boolean
  isCorrect: boolean | null
  given: unknown
  explanation: string
  simpleExplanation?: string | null
  caveat?: string | null
  correct: unknown
}

export interface AttemptSummary {
  attemptId: number
  form: PracticeForm
  total: number
  answered: number
  correct: number
  percent: number
  results: QuestionOutcome[]
}

export interface Flashcard {
  id: number
  ref?: string
  term: string
  definition: string
  distractors?: string[]
  /// "services" for the Services part; null or missing for Name it.
  deck?: string | null
  isNew: boolean
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the API. Is the backend running?')
  }
  return parse<T>(response)
}

export const createAttempt = (request: CreateAttempt) => post<Attempt>('/attempts', request)
export const getAttempt = (attemptId: number) => get<Attempt>(`/attempts/${attemptId}`)
export const submitAnswer = (attemptId: number, questionId: number, answer: Answer) =>
  post<AnswerResult>(`/attempts/${attemptId}/answers`, { questionId, answer })
export const finishAttempt = (attemptId: number) => post<AttemptSummary>(`/attempts/${attemptId}/finish`, {})
export const overrideTyped = (questionId: number, attemptId: number, correct: boolean) =>
  post<{ questionId: number; isCorrect: boolean }>(`/typed/${questionId}/override`, { attemptId, correct })
export const getDueFlashcards = (examCode: string, limit = 20) =>
  get<Flashcard[]>(`/flashcards/due?examCode=${encodeURIComponent(examCode)}&limit=${limit}`)
export const listFlashcards = (examCode: string, stepId?: string) =>
  get<Pick<Flashcard, 'id' | 'ref' | 'term' | 'definition' | 'distractors' | 'deck'>[]>(
    `/flashcards?examCode=${encodeURIComponent(examCode)}${stepId ? `&stepId=${encodeURIComponent(stepId)}` : ''}`,
  )
export const reviewFlashcard = (id: number, quality: number) => post<unknown>(`/flashcards/${id}/review`, { quality })

// ---- Progress and bank (P6) ----

export type MasteryLevel = 'unseen' | 'weak' | 'strong'

export interface TopicProgress {
  id: number
  name: string
  answered: number
  correct: number
  accuracy: number
  score: number
  level: MasteryLevel
  activeBankCount: number
}

export interface DomainProgress extends TopicProgress {
  weightPercent: number
  topics: TopicProgress[]
}

export interface Progress {
  code: string
  domains: DomainProgress[]
}

export interface BankItem {
  questionId: number
  topicId: number
  topicName: string
  prompt: string
  consecutiveCorrect: number
  countedToday: boolean
  lastWrongAt: string | null
}

/// One weak-spot group: a path step ('' = questions outside every step) and its sections.
export interface BankGroup {
  stepId: string
  title: string
  count: number
  sections: { part: string; count: number }[]
}

export interface Bank {
  groups: BankGroup[]
  total: number
  categories: { domainId: number; domainName: string; items: BankItem[] }[]
}

export const getProgress = (examCode: string) => get<Progress>(`/progress?examCode=${encodeURIComponent(examCode)}`)
export const getBank = (examCode: string) => get<Bank>(`/bank?examCode=${encodeURIComponent(examCode)}`)

// ---- Needs checking ----
export interface NeedsCheckingItem {
  questionId: number
  reference: string
  type: string
  prompt: string
  topicId: number
  topicName: string
  domainName: string
  caveat: string
  answer: string
  explanation: string
  sources: string[]
}

export interface NeedsChecking {
  total: number
  items: NeedsCheckingItem[]
}

export const getNeedsChecking = (examCode: string) => get<NeedsChecking>(`/needs-checking?examCode=${encodeURIComponent(examCode)}`)

// ---- Guided path ----
export interface PathPart {
  part: string
  status: 'todo' | 'done' | 'skipped'
}

export interface Count {
  total: number
  correct: number
}

/// part is single, multi, scenario, check (kept back for the step check) or other. The sections add up to the total.
export interface StepQuestions extends Count {
  sections: (Count & { part: string })[]
}

export interface PathStep {
  id: string
  title: string
  passMarkPercent: number
  parts: PathPart[]
  percent: number
  bestCheckScore: number | null
  complete: boolean
  status: 'complete' | 'needsRetry' | 'open'
  warnOnContinue: boolean
  topicIds: number[]
  questions?: StepQuestions
  areas?: AreaCount[]
}

/// A study area of a step: correct counts the questions whose latest answer was right.
export interface AreaCount {
  area: string
  total: number
  answered: number
  correct: number
}

export interface PathData {
  steps: PathStep[]
  overallPercent: number
  next: { stepId: string; part: string } | null
  stepsDone?: number
  stepsTotal?: number
  stepsExpected?: number
  percentToGo?: number
  saaReady?: boolean
}

export const getPath = (examCode: string) => get<PathData>(`/exams/${encodeURIComponent(examCode)}/path`)
/// attemptId is only used for the step check: the server grades that finished attempt and keeps the best score.
export const completePart = (examCode: string, stepId: string, part: string, skipped: boolean, attemptId?: number) =>
  post<PathData>(`/exams/${encodeURIComponent(examCode)}/path/complete`, { stepId, part, skipped, attemptId })
