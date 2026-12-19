Jewellery design generation using Generative AI

Upload the ZIP as a new Overleaf project. Select main.tex as the main document
and pdfLaTeX as compiler. Edit details.tex before submission. The numbered
sections in chapters/ are loaded in order. The PDF preview was compiled
with pdfLaTeX. Recompile twice after changing the contents or page layout.

This preliminary report uses an independent A4 layout. Check your institutional
template, AI disclosure, data citation and image permissions before publishing.
The research references are in chapters/20.tex. No student identity, approval,
signature, participant ratings or dataset licence has been invented.

code/ contains the training source snapshot and Kaggle notebooks. The appendix
reads excerpts directly from code/src. Preserve paths when editing. Run Python
in a separate local or Kaggle environment, not in Overleaf. The included scripts
expect the original project directory layout. Copy evidence/evaluation into
code/evaluation and provide external data under code/data when recreating the
analysis. Some analysis scripts also require their original Kaggle ZIPs and
review files. Run audit_dataset.py from code/ with the two dataset folders.
The full dataset, checkpoints and original generation archives are excluded.
evidence/ includes prompt settings, final adapter hashes and score tables.
The final visual ratings belong to the original randomized assignment only.

For the ten-slide presentation, select presentation.tex as the main document
in Overleaf and compile with pdfLaTeX. Switch back to main.tex for the report.
Both documents read details.tex. The four editable TikZ figures are in diagrams/.
See viva.md for a rehearsal plan and questions.

diagrams/production.tex describes the v1.2.1 services and recovery process.
diagrams/deployment.tex explains the model hosting change after the GitHub
v1.0.0 release. evidence/versions.json is a copy of the release manifest at
10b3cf9. The local training code snapshot retains its original revision.
