import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertInferenceClassification,
  ConsentError,
  ConsentRouter,
  InferenceClassification,
  InferenceClassificationError,
  RoutingState,
  StateTransitionError,
} from '../src/consent-router.js'

test('enforces strict state machine transitions and blocks bypass attempts', () => {
  const router = new ConsentRouter()
  assert.equal(router.state, RoutingState.IDLE)

  // Direct bypass attempt: IDLE to CLOUD_PENDING without consent
  assert.throws(
    () => router.transitionTo(RoutingState.CLOUD_PENDING),
    (err) => err instanceof StateTransitionError && err.fromState === RoutingState.IDLE,
  )

  // Valid local workflow
  router.transitionTo(RoutingState.LOCAL_PENDING)
  assert.equal(router.state, RoutingState.LOCAL_PENDING)

  // Cannot jump from LOCAL_PENDING to CLOUD_PENDING
  assert.throws(
    () => router.transitionTo(RoutingState.CLOUD_PENDING),
    (err) => err instanceof StateTransitionError,
  )

  router.transitionTo(RoutingState.LOCAL_COMPLETED)
  assert.equal(router.state, RoutingState.LOCAL_COMPLETED)
})

test('requires strict boolean true for informed consent', async () => {
  const router = new ConsentRouter()
  const payload = '{"nodes":[],"relationships":[]}'
  await router.requestConsent(payload)
  assert.equal(router.state, RoutingState.CONSENT_REQUIRED)

  // String truthy
  await assert.rejects(
    () => router.grantConsent({ approved: 'true', payload }),
    (err) => err instanceof ConsentError && err.code === 'EXPLICIT_APPROVAL_REQUIRED',
  )
  assert.equal(router.state, RoutingState.CONSENT_DENIED)

  // Reset to CONSENT_REQUIRED
  await router.requestConsent(payload)

  // Number truthy
  await assert.rejects(
    () => router.grantConsent({ approved: 1, payload }),
    (err) => err instanceof ConsentError && err.code === 'EXPLICIT_APPROVAL_REQUIRED',
  )

  // Reset and grant boolean true
  await router.requestConsent(payload)
  const token = await router.grantConsent({ approved: true, payload })
  assert.equal(router.state, RoutingState.CONSENT_GRANTED)
  assert.ok(token.tokenId)
  assert.equal(token.status, 'ACTIVE')
})

test('binds consent strictly to exact payload hash and rejects modifications', async () => {
  const router = new ConsentRouter()
  const payload = '{"query":"Find founder of Cedar Labs"}'
  await router.requestConsent(payload)
  const token = await router.grantConsent({ approved: true, payload })

  // Verify with exact payload succeeds
  assert.equal(await router.verifyConsentForTransmission({ consentToken: token, payload }), true)
  assert.equal(router.state, RoutingState.CLOUD_PENDING)

  // Reset for modification test
  router.reset()
  await router.requestConsent(payload)
  const token2 = await router.grantConsent({ approved: true, payload })

  // Modification attempt: adding a single space
  const alteredPayload = `${payload} `
  await assert.rejects(
    () => router.verifyConsentForTransmission({ consentToken: token2, payload: alteredPayload }),
    (err) => err instanceof ConsentError && err.code === 'PAYLOAD_HASH_MISMATCH',
  )
  assert.equal(router.state, RoutingState.CLOUD_BLOCKED)
})

test('expires and revokes consent tokens deterministically', async () => {
  const router = new ConsentRouter()
  const payload = '{"data":"abstract_001"}'

  // Test expiration
  await router.requestConsent(payload)
  const expiredToken = await router.grantConsent({ approved: true, payload, ttlMs: -100 }) // already expired
  await assert.rejects(
    () => router.verifyConsentForTransmission({ consentToken: expiredToken, payload }),
    (err) => err instanceof ConsentError && err.code === 'CONSENT_EXPIRED',
  )
  assert.equal(router.state, RoutingState.CONSENT_EXPIRED)

  // Test revocation
  router.reset()
  await router.requestConsent(payload)
  const activeToken = await router.grantConsent({ approved: true, payload, ttlMs: 60000 })
  router.revokeConsent(activeToken.tokenId)
  assert.equal(router.state, RoutingState.CONSENT_REVOKED)

  await assert.rejects(
    () => router.verifyConsentForTransmission({ consentToken: activeToken, payload }),
    (err) => err instanceof ConsentError && err.code === 'CONSENT_REVOKED',
  )
})

test('never permits simulated or mock inference to be labeled as REAL_ON_DEVICE', () => {
  // Mock inference attempting to claim REAL_ON_DEVICE
  assert.throws(
    () =>
      assertInferenceClassification({
        classification: InferenceClassification.REAL_ON_DEVICE,
        isNativePromptApi: false, // simulated or playground or fallback
        sdkSource: 'on_device',
      }),
    (err) => err instanceof InferenceClassificationError && err.code === 'SIMULATION_LABELED_AS_REAL',
  )

  // Prompt API present but SDK reported in_cloud
  assert.throws(
    () =>
      assertInferenceClassification({
        classification: InferenceClassification.REAL_ON_DEVICE,
        isNativePromptApi: true,
        sdkSource: 'in_cloud',
      }),
    (err) => err instanceof InferenceClassificationError && err.code === 'UNVERIFIED_ON_DEVICE_SOURCE',
  )

  // Genuine on-device inference
  assert.equal(
    assertInferenceClassification({
      classification: InferenceClassification.REAL_ON_DEVICE,
      isNativePromptApi: true,
      sdkSource: 'on_device',
    }),
    true,
  )

  // MOCK_LOCAL explicitly allowed
  assert.equal(
    assertInferenceClassification({
      classification: InferenceClassification.MOCK_LOCAL,
      isNativePromptApi: false,
      sdkSource: null,
    }),
    true,
  )
})
