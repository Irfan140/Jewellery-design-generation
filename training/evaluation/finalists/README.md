# Final adapter selection

Use original_1200 at strength 0.8. It narrowly led the anonymous visual review and CLIP retrieval. Trial 2 had slightly higher detail ratings. The gap is small enough to keep both in the studio.

| Adapter | Visual mean / 5 | CLIP top-1 | Pair wins |
|---|---:|---:|---:|
| Original 1200 | 3.996 | 47/60 | 17 |
| Trial 2 1200 | 3.958 | 44/60 | 15 |

There were 28 ties. Each adapter used the same 20 prompts and seeds 137, 519 and 902 with SD 1.5 at 512 pixels, 25 steps and guidance 7. CLIP top-1 measures retrieval among these 20 descriptions. It cannot verify individual requested features. The earlier 10-prompt benchmark used a different candidate set.

Both adapters produced recognizable textured starfish and ornate jhumkas. Both struggled with exact bead arrangements and component placement. The green heart hoop prompt produced convincing hearts at seed 519 but incomplete green accents at 902. Use several seeds and inspect connections before treating an image as a design reference.

## Audit trail

AI-assisted review used 180-pixel thumbnails with randomized A/B positions before opening the key and exported CLIP scores. Each line of ratings.txt follows one prompt in settings order, with A then B for each seed. Digits rate prompt match, symmetry, detail and apparent physical plausibility equally from 1 to 5. This single review cannot establish manufacturing feasibility or a statistically reliable advantage.

From `training/`, run `python3 evaluation/finalists/report.py` with ../data/ringfir_final_ad6iby5m.zip present to join the saved ratings and Kaggle scores and reproduce [individual results](images.csv) and [summary](summary.csv). CLIP inference is not repeated locally.
