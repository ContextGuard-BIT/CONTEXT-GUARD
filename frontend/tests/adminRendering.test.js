import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { build, createServer } from 'vite'
import { normalizeAdminSection, normalizeConfusionMatrix } from '../src/schemas/adminResponse.js'
import { decodeAnalysisResponse, resolveResultsState } from '../src/schemas/analysisResponse.js'
import { adminPreviewData } from './fixtures/adminPreviewData.js'
import { fixtureMarker, resultsFixtures } from './fixtures/analysisResults.js'

let server
before(async () => {
  server = await createServer({
    cacheDir: 'node_modules/.vite-admin-test',
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
})
after(() => server?.close())

async function render(path, name, props) {
  const components = await server.ssrLoadModule(path)
  return renderToStaticMarkup(createElement(components[name], props))
}

test('confusion matrix renders semantic axes, class labels and the supplied counts', async () => {
  const path = '/src/components/admin/AdminCharts.jsx'
  const matrix = normalizeConfusionMatrix(adminPreviewData.evaluation.runs[0].confusion_matrix)
  const markup = await render(path, 'ConfusionMatrix', { matrix })
  assert.match(markup, /<caption[^>]*>Confusion matrix\. predicted rows and actual columns\./)
  assert.match(markup, /<tbody><tr><th scope="row">Context Omitted<\/th><td[^>]*>1<\/td><td[^>]*>7<\/td>/)
  assert.equal((markup.match(/<td/g) ?? []).length, 25)
  assert.doesNotMatch(markup, /Insufficient evidence|Conflicting evidence/)
  assert.match(await render(path, 'ConfusionMatrix', { matrix: { status: 'invalid' } }), /dimensions are invalid/)
  assert.match(await render(path, 'ConfusionMatrix', {}), /No matrix was supplied/)
})

test('class counts stay separate from uncertain outcomes and zero stays visible', async () => {
  const markup = await render('/src/components/admin/AdminCharts.jsx', 'ClassDistributionChart', {
    values: { preserved: 0 }, uncertain: { conflicting_evidence: 2 },
  })
  assert.match(markup, /Context Preserved<\/dt><dd>.*?<span>0<\/span>/)
  assert.match(markup, /Context Omitted<\/dt><dd>.*?<span>Unavailable<\/span>/)
  assert.match(markup, /Uncertain outcomes.*Insufficient evidence.*Conflicting evidence/)
})

test('evaluation and retrieval keep missing values out of metric cards and preserve units', async () => {
  const path = '/src/pages/admin/AdminEvaluationPages.jsx'
  assert.match(await render(path, 'ModelEvaluationPage', { data: { runs: [] } }), /No evaluations supplied/)
  const markup = await render(path, 'RetrievalEvaluationPage', {
    data: normalizeAdminSection('retrieval', { runs: [{ id: 'a', recall_at: { 5: 0, 20: .78 }, latency_ms: 12.5 }] }),
  })
  assert.match(markup, /Recall@5<\/dt><dd>0%/)
  assert.match(markup, /Recall@20<\/dt><dd>78%/)
  assert.match(markup, /Retrieval latency<\/dt><dd>12\.5 ms/)
  assert.doesNotMatch(markup, /Recall@10|Mean reciprocal rank/)
})

test('destructive review renders a disabled action and a native cancel control', async () => {
  const markup = await render('/src/components/admin/AdminDialog.jsx', 'ConfirmationDialog', {
    title: 'Review removal', action: 'Remove source', children: 'This would remove the sample record.',
  })
  assert.match(markup, /<dialog[^>]*aria-labelledby="admin-dialog-title"/)
  assert.match(markup, /<button[^>]*disabled=""[^>]*aria-describedby="admin-mutation-note">Remove source/)
  assert.match(markup, /<form method="dialog">.*Cancel/)
})

test('analyzer exposes connected tab roles and allows validation of an empty draft', async () => {
  const { AnalyzerForm } = await server.ssrLoadModule('/src/components/analyzer/AnalyzerForm.jsx')
  const { AnalysisSession } = await server.ssrLoadModule('/src/contexts/AnalysisSession.jsx')
  const markup = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(AnalysisSession, null, createElement(AnalyzerForm))))
  for (const mode of ['text', 'headline', 'url', 'image']) {
    assert.match(markup, new RegExp(`id="tab-${mode}"[^>]*aria-controls="panel-${mode}"`))
    assert.match(markup, new RegExp(`id="panel-${mode}"[^>]*aria-labelledby="tab-${mode}"`))
  }
  assert.match(markup, /<button type="submit" class="button button--primary analyzer-submit-button">/)
  assert.doesNotMatch(markup, /aria-invalid="true"/)
})

test('results expose resolvable section links and a text alternative for evidence highlights', async () => {
  const { AnalysisResultsPage } = await server.ssrLoadModule('/src/pages/AnalysisResultsPage.jsx')
  const state = resolveResultsState({ lookup: resultsFixtures[0].lookup })
  const markup = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(AnalysisResultsPage, { state })))
  for (const id of ['results-verdict', 'results-findings', 'evidence-library-heading']) {
    assert.ok(markup.includes(`href="#${id}"`))
    assert.match(markup, new RegExp(`id="${id}" tabindex="-1"`))
  }
  assert.match(markup, /<mark>[^<]+<\/mark>/)
  assert.match(markup, /class="results-sr-only">Highlighted wording\./)
})

test('submitted, evidence, explanation, and public log text render harmless markup literally', async () => {
  const marker = '<em>Literal review text</em><script type="text/plain">Inert test text</script>'
  const escaped = '&lt;em&gt;Literal review text&lt;/em&gt;&lt;script type=&quot;text/plain&quot;&gt;Inert test text&lt;/script&gt;'
  const state = decodeAnalysisResponse({
    submitted_content: marker,
    source_url: 'https://reader:sample@example.org/article',
    claims: [{
      claim_id: 'test-claim',
      claim_text: marker,
      verdict: { status: 'classified', category: 'preserved', explanation: marker },
      evidence: [{ evidence_id: 'test-passage', passage: marker, url: 'https://example.org/reference' }],
    }],
  })
  const { AnalysisResultsPage } = await server.ssrLoadModule('/src/pages/AnalysisResultsPage.jsx')
  const results = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(AnalysisResultsPage, { state })))
  assert.match(results, /results-claim-text[^>]*>&lt;em&gt;/)
  assert.match(results, /results-explanation[\s\S]*?results-prose[^>]*>&lt;em&gt;/)
  assert.match(results, /evidence-passage[^>]*>&lt;em&gt;/)
  assert.ok(results.includes(`<p>${escaped}</p>`))
  assert.ok(!results.includes(marker))
  assert.ok(!results.includes('<script'))
  assert.ok(!results.includes('reader:sample'))
  assert.match(results, /href="https:\/\/example\.org\/reference" target="_blank" rel="noopener noreferrer"/)

  const { items: [log] } = normalizeAdminSection('logs', { items: [{
    id: 'log-01', public_message: marker, message: 'Private server detail for test only',
  }] })
  const renderedLog = await render('/src/components/admin/AdminDataTable.jsx', 'AdminFields', {
    values: log, fields: [['public_message', 'Message']],
  })
  assert.ok(renderedLog.includes(escaped))
  assert.ok(!renderedLog.includes(marker))
  assert.ok(!renderedLog.includes('Private server detail'))
})

test('an empty administrative catalog shows an explicit empty state and omits pagination', async () => {
  const markup = await render('/src/pages/admin/AdminCatalogPages.jsx', 'DatasetsPage', {
    data: normalizeAdminSection('datasets', { items: [null, { name: 'Missing identifier' }] }),
  })
  assert.match(markup, /0 records/)
  assert.match(markup, /No records were supplied/)
  assert.doesNotMatch(markup, /Missing identifier|admin-pagination|<table/)
})

test('production builds exclude both preview routes, fixtures and mock response code in either preview mode', async () => {
  for (const mode of ['production', 'admin-preview', 'results-preview']) {
    const output = await build({ mode, logLevel: 'silent', build: { write: false } })
    const bundles = (Array.isArray(output) ? output : [output]).flatMap((bundle) => bundle.output)
    const entry = bundles.find((item) => item.type === 'chunk' && item.isEntry)
    const moduleIds = bundles.filter((item) => item.type === 'chunk').flatMap((chunk) => chunk.moduleIds)
    assert.equal(moduleIds.some((id) => id.replaceAll('\\', '/').includes('/tests/')), false, mode)
    for (const page of ['AnalysisResultsPage', 'AdminRoute', 'HowItWorksPage']) {
      assert.ok(entry.dynamicImports.some((filename) => filename.startsWith(`assets/${page}-`)), `${mode} ${page}`)
    }
    const text = bundles.map((entry) => entry.type === 'chunk' ? entry.code : String(entry.source)).join('\n')
    assert.match(text, /Administration access unavailable/, mode)
    assert.equal(text.includes(fixtureMarker), false, mode)
    const previewMarker = text.match(/\/dev\/(admin|results)|Illustrative admin preview|Lakeside Mobility Register|sample-classification-protocol|ResultsPreviewPage|fictional evidence|mockFetch|results-preview-controls/i)?.[0]
    assert.equal(previewMarker, undefined, mode)
  }
})
