import { expandAcronyms as x } from '../glossary/expand'
import { useRef, useState, type ReactNode } from 'react'
import { ApiError, finishAttempt, overrideTyped, submitAnswer } from '../api/client'
import type { Answer, AnswerResult, Attempt, AttemptSummary } from '../api/client'
import { Feedback } from '../components/Feedback'
import { Mnemonic } from '../components/Mnemonic'
import { ModeSwitch } from '../components/ModeSwitch'
import { useStudyMode } from '../components/studyMode'
import { Countdown } from './Countdown'
import { formatCorrect } from './formatCorrect'
import { QuestionView } from './QuestionView'
import { Review } from './Review'

const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong.')

/// Runs one attempt. Practice forms give feedback after every answer; the timed exam ('full') does not
/// and ends by early submit, by answering everything and submitting, or by the countdown (REQ-PRAC-001).
export function Session({ attempt, onFinished, after }: { attempt: Attempt; onFinished?: (summary: AttemptSummary) => void; after?: ReactNode }) {
  const { questions } = attempt
  const isExam = attempt.form === 'full'
  const [mode, setMode] = useStudyMode()
  const [deadline] = useState(() => (attempt.timeLimitSeconds ? Date.now() + attempt.timeLimitSeconds * 1000 : null))

  const [index, setIndex] = useState(0)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [given, setGiven] = useState<Answer | null>(null)
  const [confirmedCorrect, setConfirmedCorrect] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmingSubmit, setConfirmingSubmit] = useState(false)
  const [summary, setSummary] = useState<AttemptSummary | null>(null)
  const [timedOut, setTimedOut] = useState(false)
  const finishing = useRef(false)

  const finish = async (byTimeout = false) => {
    if (finishing.current) return
    finishing.current = true
    setBusy(true)
    setError(null)
    try {
      const done = await finishAttempt(attempt.attemptId)
      setSummary(done)
      onFinished?.(done)
      setTimedOut(byTimeout)
    } catch (e) {
      finishing.current = false
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  if (summary) return <Review summary={summary} questions={questions} timedOut={timedOut} after={after} />

  const question = questions[index]
  const answeredAll = index >= questions.length

  const answer = async (value: Answer) => {
    setBusy(true)
    setError(null)
    try {
      const graded = await submitAnswer(attempt.attemptId, question.id, value)
      if (isExam) {
        setIndex(index + 1)
      } else {
        setGiven(value)
        setResult(graded)
        setConfirmedCorrect(graded.needsConfirmation ? null : graded.isCorrect)
      }
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  const confirm = async (correct: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await overrideTyped(question.id, attempt.attemptId, correct)
      setConfirmedCorrect(correct)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  const next = () => {
    setResult(null)
    setConfirmedCorrect(null)
    setIndex(index + 1)
  }

  const isLast = index === questions.length - 1

  return (
    <section>
      {deadline && <Countdown deadline={deadline} onExpire={() => void finish(true)} />}
      {answeredAll ? (
        <p>You have answered every question. Submit the exam to see your review.</p>
      ) : (
        <>
          <p className="progress">
            Question {index + 1} of {questions.length}
          </p>
          {(question.simplePrompt || result?.simpleExplanation) && <ModeSwitch mode={mode} onChange={setMode} />}
          <Mnemonic text={question.mnemonic} itemRef={question.ref} answered={result !== null} />
          <QuestionView
            key={question.id}
            question={mode === 'simple' && question.simplePrompt ? { ...question, prompt: question.simplePrompt } : question}
            onSubmit={answer}
            disabled={busy || result !== null}
            result={result && !result.needsConfirmation ? { given, correct: result.correct } : undefined}
          />
        </>
      )}

      {result && question && (
        <div className={`feedback${result.needsConfirmation && confirmedCorrect === null ? '' : confirmedCorrect ? ' ok' : ' bad'}`} role="status">
          {result.needsConfirmation && confirmedCorrect === null ? (
            <>
              <p>
                Expected keywords: {x(formatCorrect(question, result.correct))}. Does your answer cover them?
              </p>
              <button type="button" disabled={busy} onClick={() => void confirm(true)}>
                I got it right
              </button>{' '}
              <button type="button" disabled={busy} onClick={() => void confirm(false)}>
                I got it wrong
              </button>
            </>
          ) : (
            <>
              <Feedback
                question={question}
                state={confirmedCorrect ? 'ok' : 'bad'}
                given={result.needsConfirmation ? undefined : given}
                correct={result.correct}
                explanation={mode === 'simple' && result.simpleExplanation ? result.simpleExplanation : result.explanation}
                caveat={result.caveat}
              />
              <div className="forward">
                {isLast ? (
                  <button type="button" disabled={busy} onClick={() => void finish()}>
                    Finish
                  </button>
                ) : (
                  <button type="button" onClick={next}>
                    Next question
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {error && <p role="alert" className="error">{error}</p>}

      {isExam &&
        (confirmingSubmit ? (
          <p>
            Submit now and see your review?{' '}
            <button type="button" disabled={busy} onClick={() => void finish()}>
              Yes, submit
            </button>{' '}
            <button type="button" onClick={() => setConfirmingSubmit(false)}>
              Keep going
            </button>
          </p>
        ) : (
          <button type="button" onClick={() => setConfirmingSubmit(true)}>
            Submit exam
          </button>
        ))}
    </section>
  )
}
