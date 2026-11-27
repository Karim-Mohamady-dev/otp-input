import { useEffect, useRef, useState } from 'react'
import {
  ArrowsClockwise,
  ArrowCounterClockwise,
  BellRinging,
  CheckCircle,
  DeviceMobile,
  EnvelopeSimple,
  GlobeHemisphereWest,
  Key,
  LockKey,
  PencilSimple,
  Phone,
  ShieldCheck,
  WhatsappLogo,
} from '@phosphor-icons/react'
import { detectLang, useDict, type Lang } from './i18n'
import {
  INITIAL_CODE,
  MAX_RESENDS,
  OTP_LENGTH,
  RESEND_SECONDS,
  extractDigits,
  formatTimer,
  generateCode,
  isValidPhone,
  verifyCode,
} from './data/otp'

const LANG_KEY = 'otp-input-lang'
const STATE_KEY = 'otp-input-state'

type Channel = 'sms' | 'whatsapp' | 'email'
type Stage = 'phone' | 'otp' | 'success'

interface PersistedState {
  code: string
  phone: string
  channel: Channel
  attempts: number
  resends: number
}

function loadState(): PersistedState {
  const fallback: PersistedState = {
    code: INITIAL_CODE,
    phone: '',
    channel: 'sms',
    attempts: 0,
    resends: 0,
  }
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback
    const p = parsed as Partial<PersistedState>
    return {
      code: typeof p.code === 'string' && /^\d{6}$/.test(p.code) ? p.code : INITIAL_CODE,
      phone: typeof p.phone === 'string' ? p.phone.replace(/\D/g, '') : '',
      channel: p.channel === 'whatsapp' || p.channel === 'email' ? p.channel : 'sms',
      attempts: typeof p.attempts === 'number' && p.attempts >= 0 ? p.attempts : 0,
      resends: typeof p.resends === 'number' && p.resends >= 0 ? p.resends : 0,
    }
  } catch {
    return fallback
  }
}

const CHANNEL_ICONS: Record<Channel, typeof DeviceMobile> = {
  sms: DeviceMobile,
  whatsapp: WhatsappLogo,
  email: EnvelopeSimple,
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang())
  const { t } = useDict(lang)

  const [saved, setSaved] = useState<PersistedState>(loadState)
  const [stage, setStage] = useState<Stage>(() => (loadState().phone ? 'otp' : 'phone'))
  const [phoneInput, setPhoneInput] = useState(saved.phone)
  const [phoneError, setPhoneError] = useState('')
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS)
  const [error, setError] = useState('')
  const [shakeKey, setShakeKey] = useState(0)
  const [verifying, setVerifying] = useState(false)
  const [activeStep, setActiveStep] = useState(1) // 0-based index into the flow steps; step 2 (Verify) highlighted by default

  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  const code = saved.code
  const channel = saved.channel
  const attempts = saved.attempts
  const resends = saved.resends

  // Language + dir
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem(LANG_KEY, lang)
    } catch {
      // storage unavailable
    }
  }, [lang])

  // Persist OTP state
  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(saved))
    } catch {
      // storage unavailable
    }
  }, [saved])

  // Countdown while on the OTP step
  useEffect(() => {
    if (stage !== 'otp' || secondsLeft <= 0) return
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(id)
  }, [stage, secondsLeft])

  // Focus the first box when entering the OTP step
  useEffect(() => {
    if (stage === 'otp') {
      const id = window.setTimeout(() => inputRefs.current[0]?.focus(), 50)
      return () => window.clearTimeout(id)
    }
  }, [stage])

  const channelLabel = (c: Channel) =>
    c === 'sms' ? t('settings.sms') : c === 'whatsapp' ? t('settings.whatsapp') : t('settings.email')

  const submitPhone = () => {
    const phone = phoneInput.replace(/\D/g, '')
    if (!isValidPhone(phone)) {
      setPhoneError(t('phone.errorTooShort'))
      return
    }
    setPhoneError('')
    setSaved((prev) => ({ ...prev, phone }))
    setDigits(Array(OTP_LENGTH).fill(''))
    setError('')
    setSecondsLeft(RESEND_SECONDS)
    setStage('otp')
  }

  const verify = (filled: string[]) => {
    if (verifying) return
    setVerifying(true)
    window.setTimeout(() => {
      setVerifying(false)
      if (verifyCode(filled, code)) {
        setError('')
        setStage('success')
      } else {
        setSaved((prev) => ({ ...prev, attempts: prev.attempts + 1 }))
        setError(t('otp.wrong'))
        setShakeKey((k) => k + 1)
        window.setTimeout(() => {
          setDigits(Array(OTP_LENGTH).fill(''))
          inputRefs.current[0]?.focus()
        }, 550)
      }
    }, 450)
  }

  const handleDigitChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1)
    if (!digit) {
      setDigits((prev) => {
        const next = [...prev]
        next[index] = ''
        return next
      })
      return
    }
    const next = [...digits]
    next[index] = digit
    setDigits(next)
    setError('')
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus()
    } else {
      inputRefs.current[index]?.blur()
    }
    if (next.every((d) => /^\d$/.test(d))) verify(next)
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const next = [...digits]
      if (next[index]) {
        next[index] = ''
        setDigits(next)
      } else if (index > 0) {
        next[index - 1] = ''
        setDigits(next)
        inputRefs.current[index - 1]?.focus()
      }
    } else if (e.key === 'Delete') {
      e.preventDefault()
      const next = [...digits]
      next[index] = ''
      setDigits(next)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      inputRefs.current[Math.max(0, index - 1)]?.focus()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      inputRefs.current[Math.min(OTP_LENGTH - 1, index + 1)]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pasted = extractDigits(e.clipboardData.getData('text'))
    if (pasted.length === 0) return
    const next = Array(OTP_LENGTH).fill('')
    pasted.forEach((d, i) => {
      next[i] = d
    })
    setDigits(next)
    setError('')
    if (pasted.length === OTP_LENGTH) {
      inputRefs.current[OTP_LENGTH - 1]?.blur()
      verify(next)
    } else {
      inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus()
    }
  }

  const resend = () => {
    if (secondsLeft > 0 || resends >= MAX_RESENDS) return
    const newCode = generateCode()
    setSaved((prev) => ({ ...prev, code: newCode, resends: prev.resends + 1 }))
    setDigits(Array(OTP_LENGTH).fill(''))
    setError('')
    setSecondsLeft(RESEND_SECONDS)
    inputRefs.current[0]?.focus()
  }

  const changeNumber = () => {
    setStage('phone')
    setPhoneInput(saved.phone)
    setPhoneError('')
    setDigits(Array(OTP_LENGTH).fill(''))
    setError('')
  }

  const setChannel = (c: Channel) => {
    setSaved((prev) => ({ ...prev, channel: c }))
  }

  const resetDemo = () => {
    const fresh: PersistedState = {
      code: INITIAL_CODE,
      phone: '',
      channel: 'sms',
      attempts: 0,
      resends: 0,
    }
    setSaved(fresh)
    try {
      localStorage.removeItem(STATE_KEY)
    } catch {
      // storage unavailable
    }
    setStage('phone')
    setPhoneInput('')
    setPhoneError('')
    setDigits(Array(OTP_LENGTH).fill(''))
    setError('')
    setSecondsLeft(RESEND_SECONDS)
    setActiveStep(1)
  }

  const steps = [
    { title: t('flow.step1Title'), desc: t('flow.step1Desc'), icon: Phone },
    { title: t('flow.step2Title'), desc: t('flow.step2Desc'), icon: BellRinging },
    { title: t('flow.step3Title'), desc: t('flow.step3Desc'), icon: Key },
    { title: t('flow.step4Title'), desc: t('flow.step4Desc'), icon: ShieldCheck },
  ]

  const channels: Channel[] = ['sms', 'whatsapp', 'email']
  const ChannelIcon = CHANNEL_ICONS[channel]

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-violet-50 text-slate-900">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-6 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <ShieldCheck size={24} weight="bold" />
          </span>
          <div>
            <p className="text-xl font-extrabold leading-tight tracking-tight">{t('app.name')}</p>
            <p className="text-xs font-semibold text-slate-500">{t('app.subtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <GlobeHemisphereWest size={18} />
            {t('actions.toggleLang')}
          </button>
          <button
            type="button"
            onClick={resetDemo}
            className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowsClockwise size={18} />
            {t('actions.reset')}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        {/* Hero */}
        <div className="mt-8 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t('app.title')}</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500 sm:text-base">{t('app.subtitle')}</p>
        </div>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-5">
          {/* Phone-style verification card */}
          <section className="lg:col-span-3">
            <div className="mx-auto max-w-md rounded-[2rem] bg-white p-6 shadow-xl shadow-indigo-100 ring-1 ring-slate-200 sm:p-8">
              {/* Phone notch */}
              <div className="mx-auto mb-6 h-1.5 w-20 rounded-full bg-slate-200" />

              {stage === 'phone' && (
                <div>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                    <DeviceMobile size={28} weight="bold" />
                  </span>
                  <h2 className="mt-4 text-2xl font-extrabold tracking-tight">{t('phone.title')}</h2>
                  <p className="mt-1 text-sm text-slate-500">{t('phone.hint')}</p>
                  <label className="mt-6 block">
                    <span className="mb-1.5 block text-sm font-bold text-slate-700">{t('phone.label')}</span>
                    <input
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value.replace(/[^\d+\s-]/g, ''))
                        setPhoneError('')
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitPhone()
                      }}
                      inputMode="tel"
                      dir="ltr"
                      placeholder={t('phone.placeholder')}
                      className="w-full rounded-xl bg-slate-50 px-4 py-3 text-lg font-bold tracking-wide ring-1 ring-slate-300 placeholder:font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </label>
                  {phoneError && (
                    <p className="mt-2 text-sm font-semibold text-rose-600" role="alert">
                      {phoneError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={submitPhone}
                    className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700"
                  >
                    {t('phone.submit')}
                  </button>
                </div>
              )}

              {stage === 'otp' && (
                <div>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                    <LockKey size={28} weight="bold" />
                  </span>
                  <h2 className="mt-4 text-2xl font-extrabold tracking-tight">{t('otp.title')}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {t('otp.sentTo')}{' '}
                    <span dir="ltr" className="font-bold text-slate-800">
                      {saved.phone}
                    </span>{' '}
                    <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                      <ChannelIcon size={16} weight="bold" />
                      {channelLabel(channel)}
                    </span>
                  </p>

                  {/* 6 OTP boxes */}
                  <div
                    key={shakeKey}
                    className={`mt-6 flex justify-between gap-2 ${shakeKey > 0 && error ? 'animate-shake' : ''}`}
                    dir="ltr"
                  >
                    {digits.map((d, i) => (
                      <input
                        key={i}
                        ref={(el) => {
                          inputRefs.current[i] = el
                        }}
                        value={d}
                        onChange={(e) => handleDigitChange(i, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(i, e)}
                        onPaste={handlePaste}
                        inputMode="numeric"
                        autoComplete={i === 0 ? 'one-time-code' : 'off'}
                        maxLength={1}
                        aria-label={`Digit ${i + 1} of 6`}
                        className={`h-14 w-full rounded-xl border-2 bg-slate-50 text-center text-2xl font-extrabold transition focus:bg-white focus:outline-none ${
                          error
                            ? 'border-rose-400 text-rose-700 focus:border-rose-500'
                            : d
                              ? 'border-indigo-500 text-indigo-700 focus:border-indigo-600'
                              : 'border-slate-200 text-slate-900 focus:border-indigo-500'
                        }`}
                      />
                    ))}
                  </div>

                  {error ? (
                    <p className="mt-3 text-sm font-semibold text-rose-600" role="alert">
                      {error}
                    </p>
                  ) : (
                    <p className="mt-3 text-sm text-slate-400">
                      {verifying ? '…' : '\u00A0'}
                    </p>
                  )}

                  {/* Demo hint — clearly labeled, the only working code */}
                  <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
                    <Key size={18} className="mt-0.5 shrink-0 text-amber-600" weight="bold" />
                    <p className="text-sm text-amber-900">
                      <span className="font-extrabold">{t('otp.demoHintLabel')}: </span>
                      <span dir="ltr" className="font-extrabold tracking-[0.2em]">
                        {code}
                      </span>{' '}
                      <span className="text-amber-700">
                        — {t('otp.demoHintVia')} {channelLabel(channel)}
                      </span>
                    </p>
                  </div>

                  {/* Timer + resend */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-bold text-slate-600">
                      {secondsLeft > 0 ? (
                        <>
                          {t('otp.resendIn')}{' '}
                          <span dir="ltr" className="font-extrabold text-indigo-700">
                            {formatTimer(secondsLeft)}
                          </span>
                        </>
                      ) : (
                        <span className="text-emerald-700">✓</span>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={resend}
                      disabled={secondsLeft > 0 || resends >= MAX_RESENDS}
                      className="flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition enabled:hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      <ArrowCounterClockwise size={16} weight="bold" />
                      {t('otp.resend')}
                    </button>
                  </div>
                  {resends >= MAX_RESENDS && (
                    <p className="mt-2 text-xs font-semibold text-rose-600">{t('otp.resendLimit')}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                    <span>
                      {t('otp.resendsUsed')}: {resends} / {MAX_RESENDS}
                    </span>
                    <span>
                      {t('otp.attempts')}: {attempts}
                    </span>
                  </div>

                  <div className="mt-5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDigits(Array(OTP_LENGTH).fill(''))
                        setError('')
                        inputRefs.current[0]?.focus()
                      }}
                      className="flex-1 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                    >
                      {t('otp.clear')}
                    </button>
                    <button
                      type="button"
                      onClick={changeNumber}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                    >
                      <PencilSimple size={16} />
                      {t('otp.changeNumber')}
                    </button>
                  </div>
                </div>
              )}

              {stage === 'success' && (
                <div className="py-4 text-center">
                  <div className="animate-pop mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100">
                    <svg viewBox="0 0 52 52" className="h-14 w-14" aria-hidden="true">
                      <circle cx="26" cy="26" r="24" fill="none" stroke="#059669" strokeWidth="3" className="check-circle" />
                      <path fill="none" stroke="#059669" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" d="M14 27l8 8 16-17" className="check-mark" />
                    </svg>
                  </div>
                  <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-emerald-700">
                    {t('success.title')} ✓
                  </h2>
                  <p className="mx-auto mt-2 max-w-xs text-sm text-slate-500">{t('success.subtitle')}</p>
                  <p className="mt-4 inline-block rounded-full bg-indigo-50 px-4 py-2 text-sm font-extrabold text-indigo-700 ring-1 ring-indigo-200">
                    {t('success.reference')}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-slate-600">
                    {t('success.verifiedVia')} {channelLabel(channel)} ·{' '}
                    <span dir="ltr">{saved.phone}</span>
                  </p>
                  <button
                    type="button"
                    onClick={resetDemo}
                    className="mt-6 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700"
                  >
                    {t('success.back')}
                  </button>
                </div>
              )}
            </div>

            {/* Live status strip */}
            <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white px-2 py-3 ring-1 ring-slate-200">
                <p className="flex items-center justify-center gap-1 text-xs font-bold text-slate-500">
                  <CheckCircle size={14} className="text-emerald-600" />
                  {t('success.title')}
                </p>
                <p className="mt-1 text-lg font-extrabold">{stage === 'success' ? '✓' : '—'}</p>
              </div>
              <div className="rounded-xl bg-white px-2 py-3 ring-1 ring-slate-200">
                <p className="text-xs font-bold text-slate-500">{t('otp.attempts')}</p>
                <p className="mt-1 text-lg font-extrabold">{attempts}</p>
              </div>
              <div className="rounded-xl bg-white px-2 py-3 ring-1 ring-slate-200">
                <p className="text-xs font-bold text-slate-500">{t('otp.resendsUsed')}</p>
                <p className="mt-1 text-lg font-extrabold">
                  {resends} / {MAX_RESENDS}
                </p>
              </div>
            </div>
          </section>

          {/* Flow steps + delivery settings */}
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-extrabold">{t('flow.title')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('flow.subtitle')}</p>
              <ol className="mt-5 space-y-3">
                {steps.map((step, i) => {
                  const active = activeStep === i
                  return (
                    <li key={step.title}>
                      <button
                        type="button"
                        onClick={() => setActiveStep(i)}
                        className={`flex w-full items-start gap-3 rounded-xl p-3 text-start ring-1 transition ${
                          active
                            ? 'bg-indigo-50 ring-indigo-300'
                            : 'bg-white ring-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <step.icon size={20} weight="bold" />
                        </span>
                        <span>
                          <span className="flex items-center gap-2 text-sm font-extrabold">
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                                active ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {i + 1}
                            </span>
                            {step.title}
                          </span>
                          {active && <span className="mt-1 block text-sm text-slate-600">{step.desc}</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-extrabold">{t('settings.title')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('settings.subtitle')}</p>
              <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label={t('settings.title')}>
                {channels.map((c) => {
                  const Icon = CHANNEL_ICONS[c]
                  const selected = channel === c
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setChannel(c)}
                      aria-pressed={selected}
                      className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-sm font-bold ring-1 transition ${
                        selected
                          ? 'bg-indigo-600 text-white ring-indigo-600 shadow-lg shadow-indigo-200'
                          : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Icon size={22} weight="bold" />
                      {channelLabel(c)}
                    </button>
                  )
                })}
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500">{t('settings.note')}</p>
            </section>
          </div>
        </div>

        <footer className="mt-10 border-t border-slate-200 pt-4 pb-2 text-center text-xs text-slate-500">
          <p>{t('footer.demo')}</p>
          <p className="mt-1">{t('footer.madeWith')}</p>
        </footer>
      </main>
    </div>
  )
}
