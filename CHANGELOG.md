# JDG changelog

## v1.2.0 — 2026-12-19

- Launched the [web studio](https://jdg.irfan.bond) on Vercel with an Express API on AWS Lightsail behind Caddy. Direct links and sign-in redirects now resolve through React Router.
- Added an Expo SDK 55 mobile client with native Google sign-in, shared gallery and studio settings, and development, preview and production build profiles.
- Added prompt previews, generation progress, retry and variation controls on web and mobile. Live generation now has per-account and studio-wide daily limits.
- Added private Cloudflare R2 storage, WebP previews and cleanup retries. Production uses Neon PostgreSQL for application data. Existing PostgreSQL images remain supported.
- Automated Docker Hub publishing and VPS deployment with migration checks, readiness checks and application image rollback. Back up the database before schema changes. Image rollback leaves migrations in place.
- Kept the [LoRA adapter at v1.0.0](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0) with the same 1,200-step weights and checksum.

## v1.1.0 — 2026-12-17

- Modal now fetches the [v1.0.0 adapter](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0) by commit from Hugging Face and caches it on the GPU worker's persistent volume. Deployment no longer needs a local copy of the adapter. The weights and SHA-256 digest are unchanged.
- Added regression tests for the pinned download, worker reuse and rejection of corrupt weights.
- Added [versions.json](versions.json) to record the latest application release, selected model and local dataset metadata checksum.
- Updated the report, deployment diagram, slides and viva guide to explain independent model versioning and the live deployment check.

## [v1.0.0](https://github.com/Irfan140/Jewellery-design-generation/releases/tag/v1.0.0)

- Released the earring design studio with email and Google sign-in, design history, comparison, favourites and PNG downloads.
- Included local mock generation and live Modal inference using the original 1,200-step SD 1.5 LoRA adapter. This release uploaded the local weights during deployment.
- Included training and evaluation workflows, report sources and presentation materials.
