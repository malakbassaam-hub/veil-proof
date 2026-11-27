// Dedicated, lazy LOCAL-ONLY SDK service, matching the genuine retained diagnostic.
// These declared synthetic identifiers are not credentials or Firebase project settings.
import { initializeApp, getApps } from 'firebase/app'
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai'
import { nanoTextOptions } from './nano-readiness.js'

export function createOnDeviceModel({ signal, responseConstraint }) {
  const name = 'veil-proof-local-only'
  const app = getApps().find(candidate => candidate.name === name) ?? initializeApp({
    apiKey: 'SYNTHETIC_NOT_A_REAL_KEY', projectId: 'nano-local-diagnostic',
    appId: '1:123456789012:web:0000000000000000000000',
  }, name)
  const ai = getAI(app, { backend: new GoogleAIBackend() })
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { createOptions: { ...nanoTextOptions(), signal }, promptOptions: { responseConstraint, signal } },
  })
  return { model, provenance: 'SDK_REPORTED' }
}
