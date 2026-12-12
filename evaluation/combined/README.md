# RingFIR checkpoint selection

Use the 1,200-step LoRA at 0.8 as a provisional default with guidance 7 and 25 inference steps. It achieved 28/30 top-1 prompt matches with a mean visual score of 4.21/5. Strengths 0.7 and 1.0 tied at 4.24/5 on the AI review. At 0.5, mean cosine was highest but top-1 retrieval was lowest. No single strength led every measure.

Each setting used the same ten prompts and three seeds. Top-1 measures whether CLIP ranked the assigned text first among those ten prompts. It cannot verify every detail. The 0.8 adapter missed the floral chandelier prompt for seeds 44 and 123. Inspect these outputs alongside their visual scores. The base model had a higher mean cosine and margin than the proposed default. Evidence supports a tentative choice for this application, not a general improvement in semantic alignment.

Visual scores are AI assessments of shuffled thumbnails. The same images were used for model selection, so reserve fresh prompts and seeds for a final blind human evaluation. Compare the base, 1,200 at 0.8 and 1,200 at 1.0 before spending more on training.

Run python3 evaluation/combine.py from the project root to regenerate the CSVs from data/ringfir_metrics.zip and the visual and structural evaluations. Checkpoint 0 denotes the shared base. Each CSV reports means except the sample and correct counts. images.csv contains individual ratings and metrics. settings.json records the CLIP revision and generation settings.
