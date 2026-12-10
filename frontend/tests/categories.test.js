import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categories } from '../src/constants/categories.js'

test('the category explorer covers the five approved classes', () => {
  assert.deepEqual(categories.map(({ id }) => id), [
    'preserved',
    'omitted',
    'exaggerated',
    'contradicted',
    'numerical_distortion',
  ])
})

test('each category provides a complete before-and-after example', () => {
  for (const { label, summary, source, claim, change } of categories) {
    assert.ok([label, summary, source, claim, change].every((field) => field.trim()))
    assert.notEqual(source, claim)
  }
})
