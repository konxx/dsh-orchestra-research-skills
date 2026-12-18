### Route to Domain Skills

Domain skills are not individually installed in DSH's skill catalog. Use the `orchestra_skill` tool to find and load them:

- `{"action":"list"}` — all 23 categories and their skill names.
- `{"action":"search","query":"fine-tune LoRA","category":"03-fine-tuning"}` — find skills by task; `category` is optional.
- `{"action":"load","name":"<exact skill name>"}` — returns the skill's full instructions plus its resource directory.

Common starting categories:

| Research Activity | Category id |
|---|---|
| Data preparation | `05-data-processing` |
| Model training / fine-tuning | `01-model-architecture`, `03-fine-tuning`, `06-post-training` |
| Distributed training | `08-distributed-training` |
| Optimization (quantization, attention) | `10-optimization` |
| Evaluation / benchmarks | `11-evaluation` |
| Inference / serving | `12-inference-serving` |
| Interpretability analysis | `04-mechanistic-interpretability` |
| Experiment tracking | `13-mlops` |
| Cloud compute | `09-infrastructure` |

Load the relevant skill before starting a specialised task, and read its `references/...` files against the resource directory returned by `orchestra_skill load`. Library paths shown in reference tables (for example `05-data-processing/ray-data/`) are routing ids inside the bundled library, not files in the research workspace; use `orchestra_skill` to reach them. See the bundled `references/skill-routing.md` for the complete map.

