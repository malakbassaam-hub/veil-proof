import assert from 'node:assert/strict'
import test from 'node:test'
import {
  WORKSPACE_TABS,
  nextTabIndex,
  normalizeTabId,
  tabToneForState,
} from '../src/workspace-tabs.js'

test('workspace exposes the approved seven product areas in order', () => {
  assert.deepEqual(WORKSPACE_TABS, [
    'overview',
    'network',
    'workbench',
    'decision',
    'evidence',
    'verify',
    'engine',
  ])
})

test('normalizes hash aliases and rejects unknown tabs to overview', () => {
  assert.equal(normalizeTabId('#workbench'), 'workbench')
  assert.equal(normalizeTabId('network-v3'), 'network')
  assert.equal(normalizeTabId('#disclosure'), 'verify')
  assert.equal(normalizeTabId('not-a-tab'), 'overview')
  assert.equal(normalizeTabId(''), 'overview')
})

test('roving tab index wraps and supports Home and End', () => {
  assert.equal(nextTabIndex(0, 'ArrowRight'), 1)
  assert.equal(nextTabIndex(6, 'ArrowRight'), 0)
  assert.equal(nextTabIndex(0, 'ArrowLeft'), 6)
  assert.equal(nextTabIndex(3, 'Home'), 0)
  assert.equal(nextTabIndex(3, 'End'), 6)
  assert.equal(nextTabIndex(3, 'Enter'), 3)
  assert.equal(nextTabIndex(9, 'ArrowRight'), 0)
})

test('journey states map to presentation tones without upgrading evidence', () => {
  assert.equal(tabToneForState('REVIEW'), 'ready')
  assert.equal(tabToneForState('CLOUD_DONE'), 'pass')
  assert.equal(tabToneForState('LOCAL_AI_DONE'), 'pass')
  assert.equal(tabToneForState('CLOUD_ERROR'), 'fail')
  assert.equal(tabToneForState('CLOUD_RESPONSE_INVALID'), 'fail')
  assert.equal(tabToneForState('BLOCKED_BY_GUARD'), 'blocked')
  assert.equal(tabToneForState('SENDING'), 'active')
  assert.equal(tabToneForState('IDLE'), 'idle')
})
