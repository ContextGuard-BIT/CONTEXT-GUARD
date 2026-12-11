import assert from 'node:assert/strict'
import { File } from 'node:buffer'
import { test } from 'node:test'
import { analyzerLimits, emptyAnalyzerDraft } from '../src/constants/analyzer.js'
import {
  hasImageSignature, prepareAnalysisRequest, validateAnalysisDraft, validateImageFile, validateWebUrl,
} from '../src/schemas/analysisRequest.js'

const draft = (values) => ({ ...emptyAnalyzerDraft, ...values })
const pngBytes = [137, 80, 78, 71, 13, 10, 26, 10]
const png = new File([Uint8Array.from(pngBytes)], 'claim.png', { type: 'image/png' })

test('prepares only the active text or headline and omits an automatic source', () => {
  const inputs = draft({ text: '  The plain text claim. ', headline: ' A headline! ', sourceUrl: 'https://example.org/original' })
  assert.deepEqual(prepareAnalysisRequest('text', inputs), { input_type: 'text', content: 'The plain text claim.' })
  assert.deepEqual(prepareAnalysisRequest('headline', inputs), { input_type: 'headline', content: 'A headline!' })
})

test('blocks empty inputs and supports configured text and headline limits', () => {
  const limits = { ...analyzerLimits, text: 5, headline: 8 }
  for (const mode of ['text', 'headline', 'url', 'image', 'unknown']) {
    assert.equal(prepareAnalysisRequest(mode, emptyAnalyzerDraft), null, mode)
  }
  assert.equal(prepareAnalysisRequest('text', draft({ text: '     ' }), limits), null)
  assert.equal(prepareAnalysisRequest('text', draft({ text: '123456' }), limits), null)
  assert.equal(prepareAnalysisRequest('headline', draft({ headline: '123456789' }), limits), null)
  assert.ok(prepareAnalysisRequest('text', draft({ text: '12345' }), limits))
  assert.ok(prepareAnalysisRequest('headline', draft({ headline: '12345678' }), limits))
})

test('accepts absolute HTTP(S) URLs and rejects other schemes and malformed values', () => {
  for (const url of ['https://example.org/a?b=c#h', '  http://example.org  ', 'HTTPS://example.org']) {
    assert.equal(validateWebUrl(url, 'a URL'), '', url)
  }
  for (const url of ['javascript:alert(1)', 'ftp://example.org', 'data:text/plain,a', 'file:///tmp/page', 'example.org', '//example.org', 'https:example.org', 'https://', 'https:///example.org', 'https://exa mple.org', 'https://example.org/my page']) {
    assert.notEqual(validateWebUrl(url, 'a URL'), '', url)
  }
})

test('separates the content URL and optional original source across input formats', () => {
  const inputs = draft({ url: 'https://example.org/share', sourceMode: 'provided', sourceUrl: '  https://example.org/original  ' })
  assert.deepEqual(prepareAnalysisRequest('url', inputs), {
    input_type: 'url',
    content: 'https://example.org/share',
    source_url: 'https://example.org/original',
  })
  assert.equal(prepareAnalysisRequest('url', { ...inputs, sourceUrl: '' }), null)
  assert.equal(prepareAnalysisRequest('url', { ...inputs, sourceUrl: 'ftp://example.org' }), null)
  assert.match(validateAnalysisDraft('text', { ...inputs, text: 'A claim', sourceUrl: '' }).source, /original source URL/)
})

test('rejects credential-bearing URLs at both input fields and preserves unusual public URLs', () => {
  const publicUrl = 'https://例え.example.org/café?q=one%20two#résumé'
  assert.deepEqual(prepareAnalysisRequest('url', draft({
    url: `  ${publicUrl}  `, sourceMode: 'provided', sourceUrl: 'https://example.org/notes%20and%20sources',
  })), {
    input_type: 'url', content: publicUrl, source_url: 'https://example.org/notes%20and%20sources',
  })
  for (const url of ['https://reader@example.org/paper', 'https://reader:sample@example.org/paper']) {
    const inputs = draft({ url, sourceMode: 'provided', sourceUrl: url })
    assert.match(validateAnalysisDraft('url', inputs).content, /without embedded credentials/)
    assert.match(validateAnalysisDraft('url', inputs).source, /without embedded credentials/)
    assert.equal(prepareAnalysisRequest('url', inputs), null)
  }
})

test('validates only the active Unicode or multiline draft, using the form counter units', () => {
  const text = 'Été 🌱\n“Claim” & notes <text>'
  const headline = 'Data & context — édition 🧪'
  const inputs = draft({ text: `  ${text}\n`, headline })
  const limits = { ...analyzerLimits, text: Array.from(text).length, headline: Array.from(headline).length }
  assert.deepEqual(prepareAnalysisRequest('text', inputs, limits), { input_type: 'text', content: text })
  assert.deepEqual(prepareAnalysisRequest('headline', inputs, limits), { input_type: 'headline', content: headline })
  assert.equal(prepareAnalysisRequest('text', inputs, { ...limits, text: limits.text - 1 }), null)
  assert.equal(prepareAnalysisRequest('headline', draft({ headline: ' \t\n' }), limits), null)
  assert.match(validateAnalysisDraft('text', draft({ text: 'a'.repeat(analyzerLimits.text + 1) })).content, /fewer/)
})

test('validates image metadata and file-size boundaries', () => {
  assert.equal(validateImageFile(png, png.size), '')
  assert.match(validateImageFile(png, png.size - 1), /no larger than/)
  assert.match(validateImageFile(new File([], 'empty.png', { type: 'image/png' })), /empty/)
  assert.match(validateImageFile(new File(['bad'], 'file.png', { type: 'text/plain' })), /PNG, JPEG, or WebP/)
  assert.equal(validateImageFile(new File(['content'], 'picked.WEBP')), '')
})

test('checks PNG, JPEG and WebP signatures and rejects spoofed metadata', async () => {
  const jpeg = new File([Uint8Array.of(255, 216, 255, 224)], 'claim.jpg', { type: 'image/jpeg' })
  const webp = new File(['RIFF', Uint8Array.of(0, 0, 0, 0), 'WEBP'], 'claim.webp', { type: 'image/webp' })
  assert.equal(await hasImageSignature(png), true)
  assert.equal(await hasImageSignature(jpeg), true)
  assert.equal(await hasImageSignature(webp), true)
  assert.equal(await hasImageSignature(new File([png], 'spoof.jpg', { type: 'image/jpeg' })), false)
  assert.equal(await hasImageSignature(new File(['RIFFshort'], 'bad.webp', { type: 'image/webp' })), false)
})

test('prepares an image request only after the preview has been validated', () => {
  const inputs = draft({ file: png, fileReady: true, text: 'Draft in another tab', sourceMode: 'provided', sourceUrl: 'https://example.org/source' })
  assert.deepEqual(prepareAnalysisRequest('image', inputs), {
    input_type: 'image',
    file: png,
    source_url: 'https://example.org/source',
  })
  assert.equal(prepareAnalysisRequest('image', { ...inputs, fileReady: false }), null)
  assert.equal(prepareAnalysisRequest('image', { ...inputs, file: null }), null)
})

for (const mode of ['text', 'headline']) {
  test(`${mode} counts trimmed Unicode code points at the API limit`, () => {
    const value = '🌱'.repeat(4000)
    const limits = { ...analyzerLimits, [mode]: 4000 }
    assert.equal(prepareAnalysisRequest(mode, draft({ [mode]: ' ' + value + '\n' }), limits)?.content, value)
    assert.equal(prepareAnalysisRequest(mode, draft({ [mode]: value + 'x' }), limits), null)
  })
}

test('validates visible claim and passage text without rejecting joined emoji or mixed scripts', () => {
  for (const value of ['\u200b\u200d', 'a\0b', '\ud800']) {
    assert.equal(prepareAnalysisRequest('text', draft({ text: value })), null)
    assert.equal(prepareAnalysisRequest('text', draft({ text: 'Claim', sourceMode: 'provided', sourcePassage: value })), null)
  }
  assert.ok(prepareAnalysisRequest('text', draft({ text: 'ಬೆಂಗಳೂರು 👩‍💻' })))
})

test('reports a passage error on the passage field and ignores hidden manual source drafts', () => {
  const fields = { text: 'Claim', sourceMode: 'provided', sourcePassage: '🌱'.repeat(30000) }
  assert.ok(prepareAnalysisRequest('text', draft(fields)))
  const over = { ...fields, sourcePassage: fields.sourcePassage + '🌱' }
  const errors = validateAnalysisDraft('text', draft(over))
  assert.match(errors.passage, /30,000/)
  assert.equal(errors.source, '')
  assert.deepEqual(prepareAnalysisRequest('text', draft({ ...over, sourceMode: 'automatic' })), { input_type: 'text', content: 'Claim' })
})
