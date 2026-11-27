// Pure OTP helpers — no React, no DOM, so they can be smoke-tested with node.
export const OTP_LENGTH = 6
export const RESEND_SECONDS = 60
export const MAX_RESENDS = 5
export const INITIAL_CODE = '471902'

export function generateCode(): string {
  let code = ''
  for (let i = 0; i < OTP_LENGTH; i++) code += String(Math.floor(Math.random() * 10))
  // Never regenerate the exact initial demo code by accident of chance is fine,
  // but avoid a leading run that looks like a placeholder; any 6 digits are valid.
  return code
}

export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export function digitsToString(digits: string[]): string {
  return digits.join('')
}

export function isComplete(digits: string[]): boolean {
  return digits.length === OTP_LENGTH && digits.every((d) => /^\d$/.test(d))
}

export function extractDigits(text: string, max = OTP_LENGTH): string[] {
  return text.replace(/\D/g, '').slice(0, max).split('')
}

export function verifyCode(digits: string[], code: string): boolean {
  return isComplete(digits) && digitsToString(digits) === code
}

export function isValidPhone(phone: string): boolean {
  return /^\d+$/.test(phone) && phone.length >= 9
}
