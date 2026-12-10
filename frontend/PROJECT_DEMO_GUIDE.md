# ContextGuard academic demonstration

Use this walkthrough to present the completed frontend and the planned analysis pipeline. The normal site demonstrates education, navigation and request preparation. The development previews use illustrative records and metrics. Introduce those values as examples of the interface each time you switch to a preview.

## Prepare the demonstration

From the project root, open PowerShell and run the following. Use `npm.cmd ci` first for a fresh checkout or dependency restoration.

```powershell
Set-Location .\frontend
npm.cmd run dev
```

Open the address Vite prints. Before switching modes, stop the current development server with **Ctrl+C** in its terminal. Start the results preview with `npm.cmd run dev -- --mode results-preview` and open `/dev/results`. Start the admin preview with `npm.cmd run dev -- --mode admin-preview` and open `/dev/admin`. Both modes use the printed address. [Startup and troubleshooting](README.md#local-setup-on-windows)

## Walkthrough

| Step | Show | Explain |
| --- | --- | --- |
| 1. Project introduction | Open the homepage and choose **See what changed** in the walking-to-class example. | Context collapse can turn a qualified association into a stronger claim. Trace the difference back to the original wording and conditions. The home examples teach the comparison process. |
| 2. Claim Analyzer | Open **Analyze claim**. Try **Plain text**, **News headline**, **URL**, and **Screenshot or image**. Use nonsensitive sample input. Turn on **Provide an original source URL**, enter `https://example.org/source`, then return to automatic discovery. | Explain local draft retention, field validation and image preview. The submitted URL is the material being analyzed. The optional original URL points to its proposed source. With a valid draft, the current form explains that live analysis requires a backend connection. |
| 3. Distortion types and pipeline | Open **Distortion types**, switch through **Context Preserved**, **Context Omitted**, **Context Exaggerated**, **Context Contradicted**, and **Numerical Distortion**, then open an example in the analyzer. Open **How it works** and expand a glossary item. | Each example illustrates a different change. The example opens as an editable draft. Explain where future OCR, evidence retrieval, model inference and response validation fit in the proposed pipeline. |
| 4. Explainable results | Switch to `/dev/results` in results-preview mode. In the multiple-claim scenario, change **Extracted claims**, then inspect **Verdict and scores**, **Findings** and **Evidence library**. | The Context Collapse Score describes the backend-reported degree of context change on the proposed 0–100 scale. Confidence describes the model's confidence in its category assignment. The fixture values illustrate independent fields. Each claim owns its verdict and evidence. |
| 5. Trace evidence | Filter by stance, sort by available metadata, open a passage, and use **Compare passage** and **View evidence card**. Follow a finding reference and expand **Technical analysis**. | Stance describes how the passage relates to the current claim. Provenance identifies source roles, such as confirmed original, candidate original, or supporting context. Relevance concerns the passage and claim, while credibility describes the source. Highlighted wording aligns with the reported findings. Compare the source and claim wording and show an illustrative numeric difference. |
| 6. Explain uncertainty | Use **Preview scenario** to open insufficient evidence, conflicting evidence and partial evidence. | Each outcome says why the verdict remains unresolved. Supporting material and limitations can still be useful. Explain the difference between an uncertain verdict and an unavailable service. |
| 7. Admin overview and data | Switch to `/dev/admin` in admin-preview mode. Review the overview, trusted source search and filters, dataset details and class distribution, and model version comparison. Open a draft or confirmation dialog. | Counts, logs, dataset and model metadata are illustrative. Admin writes need real authorized APIs. The normal admin route shows the access-unavailable state. |
| 8. Evaluation and retrieval | In **Model evaluation**, choose a compatible comparison, inspect the per-class table and find the actual/predicted labels on the confusion matrix. In **Retrieval and index**, inspect Recall@5, Recall@10, other reported metrics and index metadata. | The confusion matrix keeps the supplied axis order and counts. Explain how model classification and evidence retrieval answer different questions. The example numbers and index state illustrate what received data could look like. |
| 9. Responsive presentation | Toggle light and dark themes and reduce the viewport to around 390 px in your browser. Open the mobile navigation and admin sections menu, and horizontally scroll the confusion matrix if needed. | Show how the main content fits a narrow viewport and how wide tables scroll independently. The theme remains selected across navigation. |

Close by identifying the completed frontend and the remaining integration steps. Mention that history, real results, and admin operations depend on authenticated and authorized backend capabilities. The production build includes the public learning pages, draft analyzer and availability states.

## Update the demo after integration

1. After Phase 5B, review which input formats, result states, evidence fields and operations have a confirmed live implementation. Prepare a harmless claim and approved demo account for the intended environment.
2. After Phase 9B verifies the live workflow, use that workflow for the relevant sections and label any remaining preview segments as illustrative. Introduce actual evaluation measurements with their reviewed model, dataset and run metadata.
3. Keep the development preview available as a repeatable way to explain uncertainty or partial evidence. Use the final [backend handoff](BACKEND_INTEGRATION_HANDOFF.md) and [test report](FRONTEND_TEST_REPORT.md) when describing readiness.
