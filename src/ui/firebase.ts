import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type Auth,
  type ConfirmationResult,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
  )
}

let app: FirebaseApp | undefined
let auth: Auth | undefined
let recaptcha: RecaptchaVerifier | undefined
let confirmation: ConfirmationResult | undefined

function getFirebaseAuth(): Auth {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase Phone Auth is not configured')
  }
  if (!app) {
    app = getApps()[0] ?? initializeApp(firebaseConfig)
    auth = getAuth(app)
  }
  return auth!
}

export function resetOtpRecaptcha(): void {
  if (recaptcha) {
    recaptcha.clear()
    recaptcha = undefined
  }
  confirmation = undefined
}

export async function sendPhoneOtp(
  rawPhone: string,
  containerId = 'recaptcha-container'
): Promise<void> {
  const digits = rawPhone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new Error('Enter a valid 10-digit Indian mobile number')
  }
  const firebaseAuth = getFirebaseAuth()
  resetOtpRecaptcha()
  recaptcha = new RecaptchaVerifier(firebaseAuth, containerId, { size: 'invisible' })
  confirmation = await signInWithPhoneNumber(firebaseAuth, `+91${digits}`, recaptcha)
}

export async function verifyPhoneOtp(code: string): Promise<string> {
  if (!confirmation) {
    throw new Error('Please request an OTP first')
  }
  const cleaned = code.replace(/\D/g, '')
  if (cleaned.length !== 6) {
    throw new Error('Enter the 6-digit OTP')
  }
  const cred = await confirmation.confirm(cleaned)
  return cred.user.getIdToken()
}
