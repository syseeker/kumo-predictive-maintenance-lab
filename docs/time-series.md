# Run Kumo Forecast and Kumo Anomaly locally

Start with the [lab setup](../README.md) to prepare Microsoft's simulated readings. Run the commands below from the repository root. Each model has its own optional Python 3.12 environment because both [NVIDIA Kumo-TS packages](https://github.com/NVIDIA/Kumo-TS/tree/ad459475d1302fc8365e7117e39837a8ecb6a7e3) expose a module called `sdk`.

## Step 1. Install the model you want

These setup commands use the network to download public software and weights. The CPU builds require no GPU. The runner stores each model in the corresponding environment's `weights/` directory, verifies the published files against pinned SHA-256 checksums and disables Hugging Face downloads during inference.

### Anomaly

The [NVIDIA Kumo Anomaly checkpoint and configuration](https://huggingface.co/nvidia/Kumo-Anomaly/tree/5724bc9d0459c1cc8b114a67288925298ed380c8) require about 30 MB in addition to PyTorch and the other dependencies.

```sh
uv venv --python 3.12 .venv-anomaly
uv pip install --python .venv-anomaly/bin/python --torch-backend cpu \
  'kumo-anomaly @ git+https://github.com/NVIDIA/Kumo-TS.git@ad459475d1302fc8365e7117e39837a8ecb6a7e3#subdirectory=Kumo-Anomaly'
.venv-anomaly/bin/python source/time_series.py anomaly --prepare
```

### Forecast

Allow about 2.8 GB for the [NVIDIA Kumo Forecast checkpoint and standardizer](https://huggingface.co/nvidia/Kumo-Forecast/tree/402caa11b7ff585141e912c6743026141f648892) and [MOMENT backbone](https://huggingface.co/AutonLab/MOMENT-1-large/tree/ca58581bc7bea2ebed4e80dc0a3e4b8b609c6ecc), plus space for PyTorch and the other dependencies.

```sh
uv venv --python 3.12 .venv-forecast
uv pip install --python .venv-forecast/bin/python --torch-backend cpu \
  'kumo-forecast @ git+https://github.com/NVIDIA/Kumo-TS.git@ad459475d1302fc8365e7117e39837a8ecb6a7e3#subdirectory=Kumo-Forecast' \
  'transformers==5.5.3' 'huggingface-hub==1.10.1' 'pandas==2.3.3'
.venv-forecast/bin/python source/time_series.py forecast --prepare
```

## Step 2. Try Machine 1

Each example ends at 06:00 on 19 April 2015. Run the command for the model you installed. It validates the readings, prints a JSON object with a `result` array and writes diagnostics to standard error. Both commands run locally after setup.

```sh
.venv-anomaly/bin/python source/time_series.py anomaly --example
.venv-forecast/bin/python source/time_series.py forecast --example
```

### What happened in the example

With Kumo-TS 1.0.1 on CPU, Anomaly flagged 16 April at 19:00 and 17 April at 14:00 among 100 observed hours. It left the final hour unflagged. Each flag depends on the full window. This run cannot establish when a live alert would first have fired.

Forecast used the last 512 readings. To check it, match each estimate by timestamp to Machine 1's `vibration` in `data/microsoft/readings.csv`, lines 2,595–2,618 including the header. These 24 observations start at 07:00 on 19 April. The comparison uses the full precision of each reading.

| Estimate for each hour | Mean absolute error over 24 hours |
| --- | ---: |
| Kumo Forecast | 3.56 |
| Repeat the previous 24-hour mean | 3.73 |
| Repeat the last reading | 4.41 |

Forecast was closer than the previous day's mean in 15 of the 24 hours. One day on one machine cannot establish which method works best across the fleet.

## Step 3. Check your readings

Use a single machine and strictly consecutive hourly samples. Keep the original clock with timestamps like `2015-04-19 06:00:00`. Use finite numbers in every sensor field. The command line accepts up to 4,096 rows and 1 MiB of CSV text. The application's upload limit is 350 KiB. Include the exact header below for the chosen runner. Exclude failure labels and observations after the decision time.

For Anomaly, start with 100 rows. Even that example took over a minute on a four-thread CPU run. Longer histories may exceed the application's timeout.

| Model | CSV header | History | Result |
| --- | --- | --- | --- |
| Forecast | `timestamp,vibration` | At least 512 rows. The latest 512 go into the model. | Each of the next 24 hours has a `timestamp` and a `forecast` in the input units. |
| Anomaly | `timestamp,voltage,rotation,pressure,vibration` | At least 100 rows, one complete window in the lab. | Each observed hour has a `timestamp`, a reconstruction `score` and a Boolean `flagged` value. |

For example, send your own hourly vibration CSV through the same validator.

```sh
.venv/bin/python -c 'import json, sys; from source.time_series import prepare; print(json.dumps(prepare("forecast", sys.stdin.read())[0]))' < vibration.csv | \
  .venv-forecast/bin/python source/time_series.py forecast
```

[Forecast](https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Forecast/sdk/forecasting.py#L2542-L2558) estimates vibration. To measure its error, compare the 24 estimates with observations held back from the input. [Anomaly](https://github.com/NVIDIA/Kumo-TS/blob/ad459475d1302fc8365e7117e39837a8ecb6a7e3/Kumo-Anomaly/sdk/anomaly_analysis.py#L230-L290) uses 15 diffusion samples and the SDK's SCS threshold. It sees only the four numeric sensors. A larger score indicates a larger reconstruction error on the scaled signals. A flag suggests review. Later readings can change earlier scores, so rerun with the appropriate cutoff for each historical decision. Neither result estimates failure probability.
