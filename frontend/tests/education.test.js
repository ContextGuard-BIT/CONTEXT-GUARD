import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categories, findEducationalExample } from '../src/constants/categories.js'
import { pipelineStages } from '../src/constants/pipeline.js'
import { pageTitle } from '../src/utils/pageTitle.js'

test('each educational category has complete examples and unambiguous highlight text', () => {
  for (const category of categories) {
    assert.equal(findEducationalExample(category.id), category)
    for (const key of ['definition', 'characteristics', 'use', 'change']) assert.ok(category[key].trim())
    for (const side of ['source', 'claim']) {
      for (const phrase of category[`${side}Focus`] ?? []) assert.equal(category[side].split(phrase).length, 2)
    }
  }
  assert.equal(findEducationalExample('omitted').claimFocus, undefined)
})

test('analyzer prefill accepts only known educational examples', () => {
  for (const id of [null, '', 'unknown', '<img src=x>', '__proto__']) assert.equal(findEducationalExample(id), undefined)
  assert.equal(findEducationalExample('numerical_distortion').claim.includes('80%'), true)
})

test('all ten proposed stages include a purpose, expected data, technologies, and handoff', () => {
  assert.equal(pipelineStages.length, 10)
  assert.equal(new Set(pipelineStages.map(({ title }) => title)).size, 10)
  for (const stage of pipelineStages) {
    for (const key of ['title', 'purpose', 'input', 'output', 'tools', 'next']) assert.ok(stage[key].trim())
  }
})

test('page titles identify educational and result routes and keep the preview development-only', () => {
  assert.equal(pageTitle('/categories/'), 'ContextGuard | Distortion categories')
  assert.equal(pageTitle('/HOW-IT-WORKS'), 'ContextGuard | How it works')
  assert.equal(pageTitle('/about'), 'ContextGuard | About the project')
  assert.equal(pageTitle('/history'), 'ContextGuard | Analysis history')
  assert.equal(pageTitle('/results/example'), 'ContextGuard | Analysis results')
  assert.equal(pageTitle('/dev/results', new Map([['/dev/results', 'Illustrative results preview']])), 'ContextGuard | Illustrative results preview')
  assert.equal(pageTitle('/dev/results'), 'ContextGuard | Page not found')
})
