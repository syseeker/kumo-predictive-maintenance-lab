# Kumo Predictive Maintenance Lab

Explore seven Kumo capabilities using one simulated equipment fleet. Eight questions guide each lesson from the maintenance decision through the algorithm to adapting it for your own data. The [learning journey and milestones](todo.md) explain which comparisons you can run and what each one can establish.

## Start the application

From the repository root on Linux, use Node.js 22.17 or later, npm and Python 3.14. The first setup downloads and verifies [Microsoft’s five workshop tables](https://github.com/microsoft/sqlworkshops/tree/master/SQLServerAndAzureMachineLearning/ML%20Services%20for%20SQL%20Server/data). The data preparation command uses only the Python standard library.

```sh
uv venv --python 3.14
.venv/bin/python source/maintenance_data.py prepare
.venv/bin/python source/cache_figures.py
npm --prefix web ci
npm --prefix web run build
npm --prefix web start
```

Open [Why Kumo](http://127.0.0.1:3000/). The SvelteKit server provides both the application and the data routes. Keep it on loopback because there is no sign-in. After setup the walkthrough runs offline using the local data and [recorded XGBoost results](recordings/microsoft.json). See the [data and software notices](NOTICE.md) for attribution. A graphics processor and hosted credentials are optional.

The lab opens in dark mode on your first visit. Use the sun or moon beside the version in the upper right to switch themes. Your browser remembers your selection.

1. **Why Kumo** introduces the family. Start with a planner deciding which machines to inspect.
2. **[Integration Map](http://127.0.0.1:3000/#integration-map/tabular/1)** shows how the records become an answer. Follow the three blocks, decide whether to inspect Machine 1, then reveal what happened. Open Relational to see what a warning count leaves out. Each lesson has its own comparison.
3. **[Datasets](http://127.0.0.1:3000/#datasets)** lets you browse all five tables, compare daily readings, inspect original hourly values and match events by machine, timestamp and component type. Only **Use this machine** changes the example. Opening the records from a lesson gives you a time-limited view.
4. **[Developer resources](http://127.0.0.1:3000/#developer-resources)** links to NVIDIA documentation, GitHub examples and available agent skills.
5. **[Model cards & GPUs](http://127.0.0.1:3000/#model-cards)** lists model cards and Brev sizing guidance. Start with Kumo Transaction for event histories. The notes on the original blueprint are for developers reproducing its notebooks.

## Explore an algorithm

[Step 4](http://127.0.0.1:3000/#integration-map/tabular/1/algorithm) opens on the **NVIDIA diagram** for each lesson. Enlarge the figure or open the NVIDIA guide to study the architecture.

Choose **Walkthrough** to follow the selected machine through the algorithm. Play all scenes or choose one. Zoom in and drag to examine the details. Click the zoom percentage to fit the scene again. Switching between the diagram and walkthrough keeps your place in the lesson.

**How it’s implemented** starts collapsed in every scene. Expand it to pause playback and inspect the explanation and source links. Step 7 collects the [implementation references](web/src/lib/implementation.js).

| Open a diagram, then choose Walkthrough | What to follow |
| --- | --- |
| [Tabular](http://127.0.0.1:3000/#integration-map/tabular/1/algorithm) | Watch one vibration value become part of a row the model can compare with labeled examples. |
| [Relational](http://127.0.0.1:3000/#integration-map/relational/1/algorithm) | Follow both warning codes into the same machine’s representation, then compare linked histories. |
| [Anomaly](http://127.0.0.1:3000/#integration-map/anomaly/1/algorithm) | Hide blocks of readings, reconstruct them and work out which gaps cross a threshold. |
| [Forecast](http://127.0.0.1:3000/#integration-map/forecast/1/algorithm) | Track the last eight readings through a transformer to the next day’s forecast slots. |
| [Transaction](http://127.0.0.1:3000/#integration-map/transaction/1/algorithm) | Preserve simultaneous events, predict the next token and test whether a history embedding helps two tasks. |
| [Tabular Language Predictor](http://127.0.0.1:3000/#integration-map/tabular-language-predictor/1/algorithm) | See how a column definition and eight numerical summaries enter one prompt. |
| [Engine](http://127.0.0.1:3000/#integration-map/engine/1/algorithm) | Trace the time filter, graph sampling, training batch and later inference. |

The animated scenes use historical Microsoft records through 06:00 on 19 April 2015. Internal vectors, attention paths and example reconstructions illustrate the algorithms. They do not expose a real execution trace. Step 8 runs separately. [Transaction and Engine](docs/training.md) require training programs to be configured before submitting jobs.

[The figure manifest](web/src/lib/figures.json) lists the source URLs and checksums. The optional cache command needs curl. Original files stay in the ignored `data/figures/` directory. If a verified local image is missing, the browser requests it from NVIDIA. Viewing a diagram never runs a model.

## Bring your own data

Open [Step 8](http://127.0.0.1:3000/#integration-map/tabular/1/adapt). Select **Use Microsoft example** or download the file and replace the values with your own records. The samples use a fixed Machine 1 case or a fleet history. The worked example in steps 1–7 keeps its own selection.

**Check the file.** Choose a UTF-8 file up to 350 KiB. The browser sends it to the lab server for in-memory validation. Review row counts, target and time range. The lab does not save the upload. Clearing the file or leaving the step clears the browser view.

**Run the model.** Choose Local when available. Hosted runs for Tabular and Relational require a separate explicit approval before transmission. Each run validates the file again. The result belongs to that file and execution mode. A failed run never substitutes a recorded score. Training runners and external services control their own retention.

| Lesson | What to supply | Execution |
| --- | --- | --- |
| [Tabular](http://127.0.0.1:3000/#integration-map/tabular/1/adapt) | CSV with 1–32 numeric features and a final `target` column. Use up to 3,000 labeled rows containing both yes and no, or 1 and 0. Leave one target blank. | Local classifier or hosted prediction |
| [Relational](docs/relational.md) | One JSON request with a labeled history, one query, entity records and directly linked events | Local classifier or hosted prediction |
| [Anomaly](docs/time-series.md) | Consecutive hourly values for four sensors | Local reconstruction scores and flags |
| [Forecast](docs/time-series.md) | At least 512 hourly vibration readings | Local estimates for the next 24 hours |
| [Transaction](docs/training.md) | Timestamped machine events, grouped by machine with ties preserved | Configured training job |
| [Tabular Language Predictor](docs/language.md) | A Tabular file and a description of the task and columns | Local classifier with language context |
| [Engine](docs/training.md) | Equipment identities, model types and events with separate failure labels | Configured graph training job |

For the Tabular classifier, run these commands in the project root, then reload the lab. Python 3.12 runs the official model in an environment separate from the lab server. Initial preparation needs internet access. Subsequent model runs use the verified local checkpoint.

```sh
uv venv --python 3.12 .venv-kumo
uv pip install --python .venv-kumo/bin/python --torch-backend cpu -r requirements-kumo.txt
.venv-kumo/bin/python source/local_kumo.py --prepare
```

The downloadable sample uses six features. For your own CSV, use column names beginning with a letter and containing letters, digits or underscores. Reserve `row_id` and `target_col` for the service. The following small file illustrates the shape. Useful predictions require representative historical cases.

```csv
temperature,pressure,target
75,101,no
90,87,yes
77,98,
```

The local runner supports one prediction at a time. The time limit is eight minutes. Long time series can exceed that limit on a CPU. The training lessons require a trusted executable that submits a real job and returns its identifier. Without one, the lab validates training data and stops there.

## What the records tell us

The simulation includes 100 machines, 876,100 hourly readings, 3,919 errors, 3,286 replacements and 761 component failures. An error records a warning. A replacement may be preventive. Only the failure table supplies the answer to the first question. The source gives no time zone. The application preserves the recorded clock.

At 06:00 on 19 April 2015 Machine 1 has just logged Error 2 and Error 3. The task is to predict whether **any component will fail in the next 24 hours**. The example uses the machine’s age, four sensor averages and the number of errors. The averages and count include the preceding 24 hours ending at 06:00. The target excludes that instant and includes 06:00 on 20 April. Simultaneous warnings remain separate records. A day with several failed components still counts as one positive example.

[Data preparation](source/maintenance_data.py) verifies checksums after normalizing line endings, validates the hourly sequence and builds the local explorer under `data/microsoft/`. The [lesson service](web/src/lib/fleet.server.js) checks the summary values against the recording. Its history view stops at the morning in question, including only seven readings in the final calendar day. The outcome is requested separately.

## Reproduce the local comparison

```sh
.venv/bin/python source/lab.py replay --machine 1
uv pip install -r requirements.txt
.venv/bin/python source/lab.py prepare
```

The first command reads a saved score. The last one replaces the recording using XGBoost. Restart the app after rebuilding data or scores.

- **One prediction.** Both methods use 3,000 examples from 100 machines at 06:00 each day from 19 March to 17 April. Of these, 67 have a failure in the following day. All labels were known by 06:00 on 18 April. Machine 1’s XGBoost score is 0.815037, third highest in the fleet. The ranking score is uncalibrated.
- **An earlier test.** On 4–17 April the lab refits XGBoost each morning using the previous 30 eligible days. At a teaching threshold of 0.5, the model caught 24 of 28 machine-days with failures, missed four and raised six false alarms over 1,400 machine-days. The same machines appear on different dates. This exercise cannot establish performance on a new fleet.
- **A different question.** Forecast uses the preceding 24-hour vibration mean as a flat estimate for the next 24 hours. For Machine 1 that estimate is 38.99 and its mean absolute error is 3.73. The calculation uses full precision before rounding.

The walkthrough uses observed records and a saved XGBoost comparison. Step 8 runs separately. A score on one machine cannot establish comparative accuracy. The simulation is for learning and cannot establish the safety of a maintenance decision.

## Run Kumo Tabular

Generate a key in [NVIDIA Build settings](https://build.nvidia.com/settings/api-keys). Set `NVIDIA_API_KEY` in the server environment or an ignored, owner-only `.env` in the project root to use the [NVIDIA prediction service](https://build.nvidia.com/nvidia/kumo-tabular/apireference). For a compatible service on your own host, set `KUMO_ENDPOINT` to its full HTTPS prediction URL and provide `KUMO_API_KEY`. For [Kumo Relational](https://build.nvidia.com/nvidia/kumo-relational/apireference), the public service uses the same NVIDIA key. The private settings are `KUMO_RELATIONAL_ENDPOINT` and `KUMO_RELATIONAL_API_KEY`. Each model uses only its configured service credential. Redirects and automatic fallback are disabled. A configured key enables the control. Successful execution requires an available service and the right access. Keep credentials out of source files and browser code.

Open [the Tabular comparison](http://127.0.0.1:3000/#integration-map/tabular/1/comparison) and select **Run Kumo Tabular**. Each explicit request sends the 3,000 labeled rows and one unlabeled row, about 194 kilobytes. Check access and quota before calling. To send a separate request from the command line with the credential exported in the shell, run the following command. The standalone command does not read `.env`.

```sh
.venv/bin/python source/lab.py predict --machine 1
```

The [prediction adapter](source/lab.py) reads the positive-class score. Successful calls from the worked comparison or command line save a separate record in `runs/` with the machine, reference hour, input features, context dates, model, request identifiers and request checksum. A failed call leaves the local comparison intact. Compare the returned scores and request records for the same machine and endpoint. A single live response cannot measure comparative accuracy.

## Verification

After installing the Python requirements and building the application, run the following from the repository root.

```sh
.venv/bin/python -m unittest discover -s tests -v
(cd web && npx playwright install chromium)
npm --prefix web test
```

The [Python tests](tests/test_lab.py) check time boundaries, byte-for-byte reproduction, request construction, response validation and credential isolation. [Data tests](tests/test_maintenance_data.py) check the source files and partial days. [Playwright tests](web/lab.spec.js) use local ports 4397 and 4398 to check all eight steps, animated scenes, original figures, source links, file validation, transmission consent, disclosure of outcomes, the explorer, mobile layouts and failure handling. The browser tests isolate credentials and use fixtures for successful hosted responses. Test actual access separately with the public example.

With all five local environments prepared, run `KUMO_RUN_LOCAL_MODELS=1 npm --prefix web test -- --grep "live local model"` to repeat the public model runs in a browser. This can take several minutes. For each model the lab displays a result and offers a JSON download. When using the built-in example, **Check against Machine 1’s next 24 hours** reveals the observed failure or compares forecast errors. The simulation has no verified labels for anomalous hours.
