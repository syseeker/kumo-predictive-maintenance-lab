# Kumo Predictive Maintenance Lab

## 1. What the lab teaches

Teach developers to build predictive applications with NVIDIA Kumo by matching a question to a model or tool, preparing the records it needs and testing it against a traditional approach.

Every lesson must answer eight questions. The seven stops on the journey are Kumo capabilities. These steps guide the learner through each stop.

1. What decision are we making?
2. Which records can we use?
3. Why this Kumo model or tool?
4. How does it turn inputs into an answer?
5. What does it return?
6. How do we check the result?
7. Where is the code?
8. How would I use my own data?

## 2. The demo we are building

A planner wants to prioritize inspections across a fleet of 100 machines. At 06:00 on 19 April 2015, Machine 1 reports two warnings. A technician can use the same information to ask whether the readings are unusual or how they might change tomorrow. The [Microsoft simulation](README.md#what-the-records-tell-us) supplies all five tables.

**Why Kumo** introduces the family and the journey. **Integration Map** explains a question with an illustrated flow and a separate lesson panel. **Datasets** lets the learner explore all five tables and explicitly carry another machine into the journey. **Developer resources** links to documentation, GitHub examples and available agent skills.

## 3. Chapters 1–7 — Learn Kumo through business questions

The lesson order follows what a developer learns. Each example can stand alone. Step 8 offers a file-based experiment for each question. Tabular and Relational also support hosted inference.

| Chapter | Question | Kumo model or tool | What changes | Comparison |
| --- | --- | --- | --- | --- |
| 1 | Which machines might fail within 24 hours? | Tabular | A summary row becomes a failure score. | Train XGBoost on identical rows. |
| 2 | Would the service history change that warning? | Relational | Keep the target and follow the links to individual events. | Join records and summarize them manually. |
| 3 | Which hours look unusual? | Anomaly | Set aside failure labels and look for unusual combinations of readings. | Use a rolling threshold. |
| 4 | How might vibration change tomorrow? | Forecast | Predict the next 24 hourly readings and compare them with observations. | Repeat the previous day’s average. |
| 5 | Can the order of repairs help with several questions? | Transaction | Learn reusable patterns from event histories. | Fit separate sequence models and test whether order matters. |
| 6 | Would column descriptions help when examples are scarce? | Tabular Language Predictor | Return to the failure question and add documented meanings. | Hold the rows fixed and remove the descriptions. |
| 7 | When should we train a fleet model? | Engine | Assemble connected records into training batches for a custom graph model. | Compare with a model trained on summary rows. |

## 4. How to deepen the lessons

**Step 4 · Detailed architecture.** Each lesson opens with the original NVIDIA diagram. Choose **Walkthrough** to follow the selected machine through the [animated scenes](web/src/lib/algorithm). Zoom in and drag to inspect a calculation. **How it’s implemented** starts collapsed for each scene and pauses playback when expanded. Step 8 handles model runs and their results.

**Step 7 · Implementation.** The public code links point to specific symbols and revisions. The diagrams explain how an implementation works. To document an actual run, pair the input, call, revision, settings and output from that execution. Stop at the client boundary when a hosted service does not expose its internals.

**Step 8 · Bring your own data.** Check an actual file against the lesson’s requirements. Run inference on that file or submit it to a configured training job. Keep local validation, hosted prediction and training submission distinct.

| Topic | Evidence to collect for an actual run |
| --- | --- |
| Tabular | Feature construction, labeled context, query, request and returned class scores |
| Relational | Target, keys, eligible linked records and prediction identity |
| Anomaly | Ordered signal window, score and flag tied to a specific hour |
| Forecast | Last observation, forecast horizon, returned timestamps and errors |
| Transaction | Event grouping, ordering, training recipe and use in a downstream task |
| Tabular Language Predictor | Column descriptions, example selection and class probabilities |
| Engine | Sampling, batch construction, training, saved model and inference |

## 5. How I suggest we build it

### V0.1 — A complete first scenario and the seven-lesson journey

- [x] Show the package version at the top right, keep the tabs below the title and remember the selected theme. Start in dark mode on the first visit.

#### Prepare the worked example

- [x] Verify all five Microsoft source files. Build full hourly profiles, daily summaries and an isolated view of the past. [Data preparation](source/maintenance_data.py)
- [x] Establish one fixed hour and a reproducible label for failure in the following 24 hours. Exclude all later readings from the inputs. [Time boundary tests](tests/test_lab.py)
- [x] Record XGBoost results for 100 machines and test on 14 successive earlier mornings. [Reproduction instructions](README.md#reproduce-the-local-comparison)

#### Build the interactive lessons

- [x] Connect the seven learning stops to the simplified two-panel [Integration Map](web/src/lib/IntegrationMap.svelte). Keep the eight questions separate from the optional comparison.
- [x] Reveal the recorded outcome after an inspection choice. Label scores, observations and proposed experiments separately. [Browser checks](web/lab.spec.js)
- [x] Add the [dataset explorer](web/src/lib/Datasets.svelte) with machine profiles, sensor comparisons, source links, filters, sorting and paging. Keep free exploration separate from changing the lesson machine.
- [x] Show a calculated flat forecast and its observed error. Explain the limits of anomaly labels, equipment event sequences, column descriptions and fleet scale. [Lesson content](web/src/lib/lessons.js)

#### Teach the algorithm and adapt the lesson

- [x] Add [eight learner questions](web/src/lib/lessonSteps.js) to each of the seven lessons. Keep the algorithm between model choice and the expected output.
- [x] Show [official NVIDIA figures](web/src/lib/figures.json) for all seven capabilities with an enlarged view and source links.
- [x] Animate each model’s algorithm using the same equipment history. Include scene navigation, optional playback, reduced motion and implementation notes. Distinguish observed inputs, illustrative calculations and proposed training.
- [x] Keep [pinned implementation references](web/src/lib/implementation.js) separate from the architecture.
- [x] Add [file input, validation and execution](web/src/lib/BringData.svelte) with downloadable public examples. Require authorization before sending records to a hosted service.
- [x] Run local Tabular and Relational using the public examples. Test a Tabular upload with a different set of features.
- [x] Run local Anomaly and Forecast on Machine 1. [Time series setup](docs/time-series.md)
- [x] Run [Tabular Language Predictor](docs/language.md) on 100 public labeled rows, one query and an engineering description.
- [ ] Connect trusted [Transaction and Engine training runners](docs/training.md) and verify submitted jobs through completion.

#### Connect and verify hosted inference

- [x] Add an explicit server-side [Kumo Tabular request](source/lab.py) using the same 3,000 examples as XGBoost. Keep the credential on the server. Support a configurable HTTPS endpoint.
- [x] Test request structure, failed calls, isolation of credentials and responses that arrive after changing machines. [Verification](README.md#verification)
- [x] Test hosted Tabular and Relational with the public examples. Show service errors separately from local results.
- [ ] Verify successful responses from both hosted services after the degraded endpoints recover. Confirm model, request identifier, limits and score.
- [ ] Evaluate both methods across later mornings at equal inspection capacity. Count missed failures and false alarms. Report how scores change for machines excluded from training.

### V0.2 — Connected histories

- [ ] Run Kumo Relational on the same 3,000 labeled cases and information boundary as Tabular. Retain simultaneous errors and distinguish component types from unique parts.
- [ ] Compare against manually joined histories. Measure preparation time and predictive performance separately.
- [ ] Attach actual execution records to the first two architecture diagrams when the corresponding calls are available.

### V0.3 — Unusual hours and future readings

- [ ] Run Kumo Anomaly and compare its flags with a rolling threshold. Report lead time and false alarms separately from anomaly detection quality.
- [ ] Run Kumo Forecast and compare hourly errors against the flat average and last observed value. Trace individual hours back to the source file.

### V0.4 — Event histories, language and custom training

- [ ] Establish whether these short histories support a useful Transaction experiment. Preserve same-hour ties and test against shuffled histories.
- [ ] Evaluate the Tabular Language Predictor with and without documented descriptions on fixed samples. Avoid post-failure explanations.
- [ ] Use Kumo Engine to select records, train and reload a graph model. Reserve machines for testing. Report compute cost and limitations.

### V0.5 — Run the lab on your own equipment data

- [ ] Map equipment identity, sensor units, timestamps, event types and labels to the same questions. Validate the warning window and missing records.
- [ ] Support local and remote graphics processor execution with explicit data boundaries. Compare inputs, settings, timings and results.
- [ ] Publish a reproducible, public-data-only guide for adapting the lessons to another fleet.
