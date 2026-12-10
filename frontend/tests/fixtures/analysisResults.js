export const fixtureMarker = 'Illustrative campus transit bulletin, prepared for dashboard testing.'

const sourceContent = `${fixtureMarker} The October pilot report says that the Saturday shuttle reduced average wait time by 8% for riders at three central stops. The pilot did not test weekday service or measure outcomes at outer stops. The report attributes the comparison to a short survey period and notes that more observations would be needed before applying it to the full route.`

const pilotReport = {
  evidence_id: 'example-passage-1',
  source_id: 'example-pilot-report',
  title: 'Saturday Shuttle Pilot Report',
  publisher: 'Illustrative Campus Transit Office',
  url: 'https://example.org/transit/pilot-report',
  publication_date: '2026-10-16',
  source_type: 'Pilot report',
  source_role: 'confirmed_original',
  passage: 'Average wait time fell by 8% for riders at three central stops during the Saturday pilot. The report did not test weekday service or collect observations at outer stops. The pilot team asked for more observations before extending the trial. The 8% estimate reflects the monitored portion of the route.',
  stance: 'opposes',
  relevance_score: 0.96,
  credibility_score: 0.9,
  credibility_assessment: 'Primary report for the sample observation period.',
  credibility_reasons: ['The report describes where the pilot operated and what it measured.'],
  source_authority: 'Prepared by the office running the pilot.',
  publisher_reputation: 'The example publisher maintains the sample route and schedule.',
  limitations: ['Only three stops were monitored.'],
  semantic_similarity: 0.79,
  nli: { label: 'neutral', entailment: 0.18, neutrality: 0.72, contradiction: 0.1 },
}

const secondaryReport = {
  evidence_id: 'example-supporting',
  source_id: 'example-campus-review',
  title: 'Campus Mobility Review',
  publisher: 'Illustrative Student News',
  url: 'https://example.net/news/campus-mobility-review',
  publication_date: '2026-11-02',
  source_role: 'related_retrieved',
  passage: 'The Saturday pilot reduced average wait time by 8% at the three recorded stops.',
  stance: 'supports',
  relevance_score: 0.8,
  credibility_score: 0.74,
  semantic_similarity: 0.71,
}

const timingPassage = {
  ...pilotReport,
  evidence_id: 'example-passage-2',
  url: 'https://example.org/transit/pilot-report#timing',
  passage: 'The wait-time comparison used a short survey period. The report notes that more observations would be needed before applying the figure to the full route.',
  stance: 'mixed',
  relevance_score: 0.88,
  distortion_ids: ['example-time-frame'],
}

const unclearSource = {
  evidence_id: 'example-unclear',
  title: 'Shuttle timetable note',
  url: 'https://example.com/timetable',
  source_role: 'user_provided_original',
  passage: 'The timetable specifies the pilot departure time but gives no observations of average waiting time.',
  stance: 'inconclusive',
  relevance_score: 0.24,
}

const classifiedClaims = [
  {
    claim_id: 'sample-omitted',
    claim_text: 'The Saturday shuttle reduced average wait time by 8%.',
    verdict: {
      status: 'classified',
      category: 'omitted',
      collapse_score: 46,
      confidence: 0.91,
      explanation: 'The claim retains the reported improvement but leaves out which stops were studied and how long the survey ran. Those details limit how widely readers can apply the result.',
      evidence_ids: ['example-passage-1'],
    },
    distortions: [
      { distortion_id: 'example-scope', type: 'Missing scope', description: 'The claim leaves out the three-stop limit.', source_fragment: 'for riders at three central stops', evidence_ids: ['example-passage-1'] },
      { distortion_id: 'example-time-frame', type: 'Missing time frame', description: 'The evidence limits the comparison to the survey period.', source_fragment: 'a short survey period' },
    ],
    evidence: [
      pilotReport, timingPassage, secondaryReport, unclearSource,
      { evidence_id: 'example-unknown', title: '<img src="https://example.org/illustrative.svg">', url: 'javascript:alert(1)', publication_date: '2026-02-30', stance: 'undetermined', credibility_score: 1.5, relevance_score: '0.8', passage: 'Example source with unspecified stance and provenance.' },
      { evidence_id: 'example-meta-only', title: 'Pilot report index entry', source_id: 'example-pilot-report', url: pilotReport.url, source_role: 'related_retrieved', passage: ' ' },
    ],
    entities: [{ text: 'Saturday shuttle', type: 'Program' }, 'three central stops'],
    numbers: [{ value: 8, unit: '%', label: 'Wait-time decrease' }],
    claim_strength: 'Descriptive',
    distortion_features: { 'Scope condition omitted': true, 'Date change reported': false, 'Backend feature value': 0 },
    limitations: ['Only the pilot report contains primary measurements for this sample.'],
  },
  {
    claim_id: 'sample-preserved',
    claim_text: 'Average wait time fell by 8% at three central stops during the Saturday pilot.',
    evidence: [secondaryReport],
    verdict: { status: 'classified', category: 'preserved', collapse_score: 0, confidence: 1, explanation: 'The claim preserves the day, measured change, and scope.' },
  },
  {
    claim_id: 'sample-exaggerated',
    claim_text: 'The Saturday shuttle pilot proved that waits would be shorter everywhere.',
    verdict: { status: 'classified', category: 'exaggerated', collapse_score: 71.4, confidence: 0.8735, explanation: 'The claim presents a limited measurement as a general conclusion.' },
    evidence: [timingPassage],
    distortions: [{ type: 'Overstated certainty', description: 'The sample claim turns a limited observation into a guarantee.', claim_fragment: 'proved', source_fragment: 'more observations would be needed', evidence_ids: ['example-passage-2'] }],
  },
  {
    claim_id: 'sample-contradicted',
    claim_text: 'The report tested weekday service across the full route.',
    verdict: { status: 'classified', category: 'contradicted', collapse_score: 100, confidence: 0.96, explanation: 'The report explicitly excludes weekday service.' },
    evidence: [{ ...pilotReport, nli: { label: 'contradiction', contradiction: 0.92 } }],
    distortions: [{ type: 'Reversed meaning', claim_fragment: 'tested weekday service', source_fragment: 'did not test weekday service', evidence_ids: ['example-passage-1'] }],
  },
  {
    claim_id: 'sample-numerical',
    claim_text: 'The shuttle shortened waits by 80% at the three pilot stops.',
    verdict: { status: 'classified', category: 'numerical_distortion', collapse_score: 79, confidence: 0.934, explanation: 'The reported change is 8%. The claim changes it to 80%.' },
    evidence: [pilotReport],
    numbers: [{ value: 80, unit: '%' }],
    distortions: [{
      type: 'Changed percentage',
      claim_fragment: '80%',
      source_fragment: '8%',
      evidence_ids: ['example-passage-1'],
      spans: [{ field: 'passage', evidence_id: 'example-passage-1', start: pilotReport.passage.lastIndexOf('8%'), end: pilotReport.passage.lastIndexOf('8%') + 2, fragment: '8%' }],
      numerical_change: { claim: { value: 80, unit: '%' }, source: { value: 8, unit: '%' }, explanation: 'The reported percentage is 8%.' },
    }],
  },
]

export const multiClaimResponse = {
  analysis_id: 'illustrative-campus-transit',
  status: 'completed',
  result: {
    input_type: 'text',
    submitted_content: sourceContent,
    normalized_text: 'Saturday shuttle pilot: 8% decrease in mean wait at three central stops.',
    source_url: 'https://example.org/transit/pilot-report',
    analyzed_at: '2026-11-14T09:30:00+05:30',
    model_version: 'illustrative-model-04',
    claims: classifiedClaims,
  },
}

const insufficient = {
  claim_id: 'sample-insufficient',
  claim_text: 'The pilot waited less at every stop.',
  verdict: {
    status: 'insufficient_evidence', category: 'exaggerated', collapse_score: 44, confidence: 0.7,
    explanation: 'The available report covers only three stops. It gives no measurements for stops outside the pilot.',
    evidence_ids: ['example-passage-3'],
  },
  limitations: ['The original post could not be confirmed from this example submission.'],
  evidence: [{ ...unclearSource, evidence_id: 'example-passage-3' }],
}

const conflicting = {
  claim_id: 'sample-conflicting',
  claim_text: 'The shuttle ran on the first Saturday of the month.',
  verdict: {
    status: 'conflicting_evidence',
    explanation: 'The sample timetable and service update give different dates for the first run.',
    evidence_ids: ['example-passage-4', 'example-passage-5'],
  },
  limitations: ['The dates could not be reconciled from the materials provided.'],
  evidence: [
    { ...unclearSource, evidence_id: 'example-passage-4', title: 'Published sample timetable', passage: 'The shuttle begins on the first Saturday.', stance: 'supports' },
    { ...secondaryReport, evidence_id: 'example-passage-5', title: 'Sample service update', passage: 'The shuttle begins on the second Saturday.', stance: 'opposes' },
  ],
}

const partial = {
  claim_id: 'sample-missing',
  claim_text: 'The shuttle route included three stops.',
  verdict: { status: 'classified', category: 'preserved' },
}

const partialEvidence = {
  ...partial,
  claim_id: 'sample-partial-evidence',
  claim_text: 'The schedule says Saturday. The update also says Saturday.',
  evidence: [
    { evidence_id: 'example-partial', title: 'Incomplete sample note', url: 'data:text/html,blocked', passage: 'Saturday appears twice. Saturday service is listed in the sample.', publication_date: 'pending', nli: { label: 'neutral', entailment: 1.2, neutrality: 0.84 }, semantic_similarity: -0.35 },
    { evidence_id: 'example-duplicate', title: 'Duplicate record one', passage: 'Record one.' },
    { evidence_id: 'example-duplicate', title: 'Duplicate record two', passage: 'Record two.' },
  ],
  distortions: [
    { type: 'Ambiguous fragment', description: 'The sample report supplied a repeated fragment without an offset.', claim_fragment: 'Saturday', source_fragment: 'Saturday', evidence_ids: ['example-partial'] },
    {
      type: 'Invalid source offset',
      description: 'The example offset and quoted wording disagree.',
      source_fragment: 'service is listed',
      spans: [{ field: 'passage', evidence_id: 'example-partial', start: 0, end: 17, fragment: 'service is listed' }],
      evidence_ids: ['example-partial', 'example-duplicate', 'example-missing-passage'],
    },
  ],
  limitations: ['An original source was not confirmed for this example.'],
}

export const resultsFixtures = [
  { id: 'categories', label: 'Five categories · multiple claims', lookup: { status: 'received', response: multiClaimResponse } },
  { id: 'insufficient', label: 'Insufficient evidence', lookup: { status: 'received', response: { input_type: 'headline', claims: [insufficient] } } },
  { id: 'conflicting', label: 'Conflicting evidence · image text', lookup: { status: 'received', response: {
    input_type: 'image', submitted_content: 'Sample screenshot of a shuttle timetable', ocr_text: 'First Saturday service, 9 a.m.', claims: [conflicting],
  } } },
  { id: 'partial', label: 'Missing data and unsupported verdict', lookup: { status: 'received', response: { claims: [
    partial,
    { ...partial, claim_id: 'sample-invalid-optional', verdict: { ...partial.verdict, collapse_score: -2, confidence: '0.9' } },
    { ...partial, claim_id: 'sample-unknown', verdict: { ...partial.verdict, category: 'unrecognized', collapse_score: 10 } },
  ] } } },
  { id: 'partial-evidence', label: 'Partial evidence and unsafe references', lookup: { status: 'received', response: { claims: [partialEvidence] } } },
  { id: 'empty', label: 'No analysis submitted' },
  { id: 'loading', label: 'Loading', lookup: { status: 'loading' } },
  { id: 'queued', label: 'Queued', lookup: { status: 'received', response: { analysis_id: 'illustrative-queued', status: 'queued' } } },
  { id: 'processing', label: 'Processing · reported stage', lookup: { status: 'received', response: { analysis_id: 'illustrative-processing', status: 'processing', stage: 'evidence_retrieval' } } },
  { id: 'failed', label: 'Failed', lookup: { status: 'received', response: { status: 'failed' } } },
  { id: 'cancelled', label: 'Cancelled', lookup: { status: 'received', response: { status: 'cancelled' } } },
  { id: 'unavailable', label: 'Backend unavailable', lookup: { status: 'unavailable' } },
  { id: 'invalid', label: 'Invalid response', lookup: { status: 'received', response: { status: 'completed', result: { claims: [null] } } } },
  { id: 'not-found', label: 'Not found', lookup: { status: 'not_found' } },
]
