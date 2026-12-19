# JDG presentation and viva guide

## Seven-minute rehearsal

- **0–1 minute, slides 1–2.** Ask the audience to imagine describing an earring before sketching it. Show how removing 26 duplicate images left 2,579 pairs. Explain that visually similar items can still cross the split.
- **1–3 minutes, slides 3–5.** Point to the same design at different strengths. Explain what stayed fixed and why training longer did not guarantee better prompt matching. Describe how the final two adapters were compared.
- **3–4 minutes, slides 6–7.** Ask the audience to count the green hearts. Trace one request from browser to database using the sequence diagram if asked.
- **4–6 minutes, slide 8.** Run the demonstration below.
- **6–7 minutes, slides 9–10.** Distinguish server time from user wait time. Close with one measurable improvement, such as evaluating stone count on unseen design families.

## Two-minute demonstration

Before presenting, use a test account, close developer tools, and check which inference mode is active. Keep a previous live result and the mock video available offline.

1. **0–20 seconds.** Open the gallery and select a sample. Show how its description transfers into the studio.
2. **20–40 seconds.** Enter “A pair of gold-tone drop earrings with white pearl-like teardrop beads.” Show the seed and adapter strength. Generate once.
3. **40–90 seconds.** Explain how the backend authenticates the request and saves the image with its settings. If the worker is still starting, show a previous result in another tab and identify it as such. Avoid submitting duplicate requests.
4. **90–120 seconds.** Favourite the result, reopen it from History and show the download option. Point out one detail that matches and one that needs refinement.

The silent backup walkthrough uses a fixed gallery image and disposable account. It demonstrates the interface only. Use the recorded evaluation figures for model evidence.

## Questions to practise

**What did you train?** A rank-8 LoRA adapter for the U-Net of Stable Diffusion 1.5. The base weights remained frozen. This reduced the number of parameters updated during training.

**Does 1,200 mean epochs?** It counts optimiser updates. An epoch is a pass through the training set. Batch size and gradient accumulation affect how many updates fit into one epoch.

**What does strength 0.8 control?** It scales the adapter contribution during generation. It is separate from guidance scale, which controls the influence of text conditioning.

**Why keep the original 1,200-step model?** Across 20 prompts and three seeds, it retrieved the intended prompt first in 47 of 60 cases versus 44 for the tuned candidate. AI-assisted visual means were 3.996 and 3.958 out of five. The small lead supported a practical default. It does not establish statistical superiority.

**Was this a human evaluation?** No. AI-assisted scores and CLIP retrieval address different questions. Neither measures jeweller preference. A future study could randomise paired outputs for independent reviewers and measure agreement.

**Why can an attractive image still fail?** The model can reproduce gold and green colours while missing a requested count, shape or fastening. A jeweller would still need to check geometry, dimensions and feasibility.

**Why split inference from the backend?** The Python worker runs the diffusion pipeline on a GPU. The Bun API manages sessions, ownership, limits and storage. The browser does not need the inference key.

**How fast is it?** After the Hub integration, a single smoke test reported 27.817 seconds of service time. The earlier deployment had a 106-second smoke test. The startup conditions varied, so the difference cannot be attributed to the change in hosting. The last two benchmark requests averaged 5.68 seconds on the server and 14.59 seconds at the client. These are individual observations from a small run, not guaranteed latency.

**How would you test generalisation?** Group similar designs before splitting, hold out entire families and use several seeds per prompt. Report exact attribute matches and uncertainty across prompts.

**Why do both repositories say v1.0.0?** The GitHub tag identifies the original application release. The Hugging Face tag identifies the trained adapter. The application release uploaded a local file. A later code change at `10b3cf9` made Modal retrieve the same weights from the Hub.

**Does Hugging Face generate the image?** Hugging Face stores the weights. Modal caches the file, verifies its digest and runs the model on a T4. A mismatch stops loading. A warm worker can reuse its pipeline.

**How would you roll back a model change?** Restore the previous Hub commit and matching digest in the inference configuration, redeploy and verify a known prompt and seed. The version manifest documents the selection. Editing the manifest alone has no effect on a running worker.

## Production questions for v1.2.1

**What happens when I leave Studio during generation?** The client keeps the request and draft across page navigation. The server saves successful designs to History. Closing the app is a separate case. The interface does not guarantee that an interrupted request will finish.

**Why use two storage services?** Neon supports queries by owner, date and favourite status. R2 holds the larger image files. Before upload, the backend records a temporary key. A successful database transaction saves the design and clears that key. Cleanup can recover abandoned uploads after a grace period.

**What did you verify on the live site?** At desktop and phone browser widths, all 12 gallery images loaded and the selected sample survived a sign-in page reload. That check ended before login. The backend passed readiness. Neither test measures model quality or proves that backups can be restored.

**What does application rollback restore?** The previous Docker image. Applied schema migrations remain, so a safe rollout requires backward-compatible changes and a database recovery plan.
