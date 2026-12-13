# RingFIR model comparison

Use original_1200 at LoRA strength 0.8 as the default for prompt-driven generation. It retrieved the intended prompt most often (28/30). Trial2_1200 scored highest in the visual review (4.33/5), especially for hoops and pearl drops. Keep it as a second option. The tuning run's selected adapter was trial2_200. Use the identical best or final weights for trial2_1200.

## Method and limitations

Each model generated 10 designs with seeds 44, 123 and 789 at 512 × 512, guidance 7 and 25 inference steps. All adapters used strength 0.8. CLIP top-1 counts how often the intended prompt ranked first among the ten candidates. The summary uses exported CLIP scores. AI visual ratings were made on shuffled, unlabeled thumbnails and average prompt match, symmetry, detail and geometry equally on a 1–5 scale. Thumbnail size limits fine detail assessment.

These prompts were reused from earlier evaluation. Treat the results as exploratory. Before choosing a final model, have human reviewers compare both finalists on new prompts with identical seeds and randomized display order.

See [summary](summary.csv), [per-prompt results](prompts.csv), [individual scores](images.csv) and [hoop example](hoops.png).
