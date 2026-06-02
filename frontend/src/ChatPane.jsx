import { useEffect, useRef, useState } from 'react'
import WeightConfigPanel, { isRecalculateCommand } from './WeightConfigPanel.jsx'
import { WeightRunSummary } from './WeightRunSummary.jsx'

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  type: 'text',
  text: 'Enter the name of a California city below to load its street network and bike safety colors on the map. Green streets are safer; red streets are higher risk. After a city loads, you can edit the scoring weights and TIMS accident year, then type calculate new scores to recalculate. Only individual cities are supported — counties, states, and locations outside California are not available yet.',
}

const DEFAULT_WEIGHTS = {
  speed: 1,
  length: 1,
  road_type: 1,
  lanes: 1,
  accidents: 1,
  bike_lanes: 1,
}

const DEFAULT_WEIGHT_LABELS = {
  speed: 'Speed',
  length: 'Street length',
  road_type: 'Road type',
  lanes: 'Number of lanes',
  accidents: 'TIMS accidents',
  bike_lanes: 'Bike lane infrastructure',
}

function ChatPane({ onCityRequest }) {
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [currentCity, setCurrentCity] = useState(null)
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS)
  const [weightLabels, setWeightLabels] = useState(DEFAULT_WEIGHT_LABELS)
  const [availableAccidentYears, setAvailableAccidentYears] = useState([])
  const [accidentYear, setAccidentYear] = useState('')
  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const handleWeightChange = (key, value) => {
    const parsed = Number.parseFloat(value)
    setWeights((prev) => ({
      ...prev,
      [key]: Number.isNaN(parsed) ? 0 : parsed,
    }))
  }

  const applyAnalysisResult = (result) => {
    if (result.status !== 'success') {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          type: 'text',
          text: result.message,
        },
      ])
      return
    }

    setCurrentCity(result.displayName)
    setWeights(result.weights ?? DEFAULT_WEIGHTS)
    setWeightLabels(result.weightLabels ?? DEFAULT_WEIGHT_LABELS)
    setAvailableAccidentYears(result.availableAccidentYears ?? [])
    setAccidentYear(
      result.accidentYear != null ? String(result.accidentYear) : '',
    )

    setMessages((prev) => {
      const withoutEditableWeights = prev.filter((message) => message.type !== 'weights')

      return [
        ...withoutEditableWeights,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          type: 'run-result',
          text: result.message,
          appliedWeights: result.weights ?? DEFAULT_WEIGHTS,
          weightLabels: result.weightLabels ?? DEFAULT_WEIGHT_LABELS,
          accidentYear: result.accidentYear ?? null,
        },
        {
          id: 'weights-config',
          role: 'assistant',
          type: 'weights',
        },
      ]
    })
  }

  const submitMessage = async () => {
    const text = input.trim()
    if (!text || isLoading) return

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: 'user', type: 'text', text },
    ])
    setInput('')
    setIsLoading(true)

    try {
      if (isRecalculateCommand(text)) {
        if (!currentCity) {
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: 'assistant',
              type: 'text',
              text: 'Load a city first before recalculating scores.',
            },
          ])
          return
        }

        const parsedYear = accidentYear.trim()
          ? Number.parseInt(accidentYear.trim(), 10)
          : null

        const result = await onCityRequest(currentCity, {
          weights,
          accidentYear: Number.isNaN(parsedYear) ? null : parsedYear,
          recalculate: true,
        })
        applyAnalysisResult(result)
        return
      }

      const result = await onCityRequest(text)
      applyAnalysisResult(result)
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          type: 'text',
          text: 'Something went wrong while loading the street network. Please try again.',
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submitMessage()
    }
  }

  return (
    <aside className="chat-pane">
      <div className="chat-messages">
        {messages.map((message) => {
          if (message.type === 'weights') {
            return (
              <div
                key={message.id}
                className="chat-bubble chat-bubble--assistant chat-bubble--weights"
              >
                <WeightConfigPanel
                  weights={weights}
                  weightLabels={weightLabels}
                  availableAccidentYears={availableAccidentYears}
                  accidentYear={accidentYear}
                  onWeightChange={handleWeightChange}
                  onYearChange={setAccidentYear}
                />
              </div>
            )
          }

          if (message.type === 'run-result') {
            return (
              <div
                key={message.id}
                className="chat-bubble chat-bubble--assistant chat-bubble--run-result"
              >
                <p className="run-result-message">{message.text}</p>
                <WeightRunSummary
                  weights={message.appliedWeights}
                  weightLabels={message.weightLabels}
                  accidentYear={message.accidentYear}
                />
              </div>
            )
          }

          return (
            <div
              key={message.id}
              className={`chat-bubble chat-bubble--${message.role}`}
            >
              {message.text}
            </div>
          )
        })}
        {isLoading && (
          <div className="chat-bubble chat-bubble--assistant">Loading...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        className="chat-input-form"
        onSubmit={(event) => {
          event.preventDefault()
          submitMessage()
        }}
      >
        <input
          type="text"
          className="chat-input"
          placeholder="Enter a city or type calculate new scores..."
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
        />
        <button
          type="submit"
          className="chat-submit"
          aria-label="Send message"
          disabled={isLoading || !input.trim()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h12m0 0-5-5m5 5-5 5" />
          </svg>
        </button>
      </form>
    </aside>
  )
}

export default ChatPane
