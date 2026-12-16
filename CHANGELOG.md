# JDG changelog

## v1.1.0 — 2026-12-17

- Modal now fetches the [v1.0.0 adapter](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0) by commit from Hugging Face and caches it on the GPU worker's persistent volume. Deployment no longer needs a local copy of the adapter. The weights and SHA-256 digest are unchanged.
- Added regression tests for the pinned download, worker reuse and rejection of corrupt weights.
- Added [versions.json](versions.json) to record the latest application release, selected model and local dataset metadata checksum.
- Updated the report, deployment diagram, slides and viva guide to explain independent model versioning and the live deployment check.

## [v1.0.0](https://github.com/Irfan140/Jewellery-design-generation/releases/tag/v1.0.0)

- Released the earring design studio with email and Google sign-in, design history, comparison, favourites and PNG downloads.
- Included local mock generation and live Modal inference using the original 1,200-step SD 1.5 LoRA adapter. This release uploaded the local weights during deployment.
- Included training and evaluation workflows, report sources and presentation materials.
