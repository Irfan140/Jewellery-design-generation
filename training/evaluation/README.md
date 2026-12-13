# RingFIR checkpoint and strength comparison

**Recommended starting setting** — SD 1.5 with the 1,200-step adapter at 0.7, guidance 7 and 25 inference steps. This setting scored 4.24/5, tying 1,200 at 1.0. The lower strength had a small prompt-match advantage (3.90 versus 3.83). The higher strength had better pair symmetry (4.70 versus 4.47). Neither consistently won.

| Compared with 1,200 at 0.7 | Wins for 0.7 | Ties | Losses |
|---|---:|---:|---:|
| Base SD 1.5 | 22 | 3 | 5 |
| 1,200 at 1.0 | 11 | 9 | 10 |
| 2,400 at 0.8 | 13 | 9 | 8 |

Each row compares overall scores on 30 matched prompt and seed combinations. The 2,400-step run had lower validation denoising loss, but that metric measures a different task from prompt adherence. Its best visual average was 4.15 at 0.8.

## What to inspect

- Jhumkas scored 4.83 at 2,400 and 1.0. Check for missing red accents and cropped tops even in otherwise detailed designs.
- Hoops scored 3.08 at the default. At seed 123 many versions omit the black beads. At seed 789 several replace the requested bead row with chains. Compare 1,200 at 1.0, which scored 3.92.
- Butterfly seed 123 often gives one large butterfly and a much smaller second piece. Crescent seed 789 repeatedly yields teardrops or geometric pendants. A high symmetry score can coexist with a poor prompt match.

## Method

The two archives have identical generation settings apart from adapter path. Seeds were 44, 123 and 789. Each prompt and seed had nine outputs after confirming the two base renders were pixel-identical. All 270 remaining images were pixel-distinct. Adapter identities come from the supplied folder names and manifests. No weights were inspected.

One AI reviewer scored 178-pixel thumbnails in randomized order within each prompt and seed, with setting labels hidden. Each four-digit entry in ratings.txt follows the order below. Each line contains nine ratings. Every three lines correspond to one prompt. Each criterion ranges from 1 to 5 with intermediate scores for partial matches.

| Criterion | 1 | 3 | 5 |
|---|---|---|---|
| Prompt match | Wrong motif | Main motif with missing attributes | Requested design and accents evident |
| Pair symmetry | Strong mismatch | Noticeable differences | Coherent matching or mirrored pair |
| Detail | Indistinct | Readable basic forms | Clean, well-resolved features appropriate to the design |
| Geometry | Broken structure | Visible structural issues | Plausible continuous forms and joins |

Overall scores equally weight all four criteria. The final summary column counts images scoring 4 or 5 on every criterion. The scores are subjective, exploratory AI judgements. They are neither independent human ratings nor physical manufacturability checks. Small gaps should be treated cautiously. For an FYP, disclose this method and seek independent blinded ratings on additional prompts before claiming superiority.

## Reproduce

From `training/`, run `python3 evaluation/review.py` with Pillow installed and both original ZIPs in ../data/. Set REVIEW_SHEETS=1 to regenerate the anonymous review sheets. The script applies saved ratings in their original order. Use the original archives only. The per-run CSVs include the shared base. Use scores.csv for pooled analysis to avoid counting it twice. Open compare.html offline to inspect all nine settings for each prompt and seed.
