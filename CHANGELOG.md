# JDG changelog

## v1.2.1 — 2026-12-20

- Studio keeps your draft and background generation result when you navigate between screens on web and mobile. On the web, you can start another design after generation finishes. Opening a different gallery sample keeps the previous result in History and out of the new preview.
- Added the JDG flower to the native splash screen and a manual GitHub Actions workflow for signed Android builds.
- Added recovery for interrupted R2 uploads. Cleanup checks for abandoned uploads after a one-hour grace period and polls hourly when idle. Deleting a design still triggers immediate cleanup.
- Added scheduled uptime checks and a Lightsail resource monitor. Backend checks now run before Docker publishing, and unrelated merges no longer block deployment.
- The updated Lightsail script retains three local backend tags, including the current and rollback versions, and protects additional images used by containers.
- **Upgrade:** Apply the `20261220000000_image_upload` migration before starting the backend. Existing Lightsail installations need the [updated deployment script](https://github.com/Irfan140/Jewellery-design-generation/blob/v1.2.1/application/backend/README.md#jdg-image-retention-on-lightsail) for image retention.
- The [LoRA adapter](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0) remains at v1.0.0. Model weights and dataset metadata are unchanged.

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
