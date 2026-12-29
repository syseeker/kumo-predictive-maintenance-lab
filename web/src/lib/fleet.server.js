import {
  readFileSync,
  existsSync,
  globSync,
  accessSync,
  constants,
} from "node:fs";
import { parseEnv } from "node:util";
import { env } from "node:process";
import { error } from "@sveltejs/kit";

const read = (file) => JSON.parse(readFileSync("../" + file, "utf8"));
const recording = read("recordings/microsoft.json");
const dataset = read("data/microsoft/overview.json");
const cutoff =
  (Date.parse(recording.cutoff + "Z") - Date.UTC(2015, 0, 1)) / 3600000;
if (cutoff !== 108 * 24 + 6 || recording.horizonHours !== 24) {
  throw new Error("Rebuild the Microsoft example for 19 April 2015 at 06:00.");
}
const { machines, events, days, cutoffMeans } = dataset;
export const overview = JSON.stringify({ machines, events, days });
export const history = JSON.stringify({
  machines,
  events: events.filter(([hour]) => hour <= cutoff),
  days: days.map((series, index) => [
    ...series.slice(0, Math.floor(cutoff / 24)),
    cutoffMeans[index],
  ]),
});
export const historyLength = cutoff - 6 + 1; // Hourly measurements start at 06:00 on 1 January.

export function requireMachine(machine) {
  if (
    !Number.isInteger(machine) ||
    machine < 1 ||
    machine >= dataset.machines.length
  )
    error(400, "Choose a machine from 1 through 100.");
  return machine;
}

// Keep each lesson's information boundary separate from the open dataset explorer.
function buildCase(id) {
  const [model, age] = dataset.machines[id];
  const past = dataset.events.filter(
    ([hour, machine]) => machine === id && hour <= cutoff,
  );
  const warnings = past.filter(
    ([hour, , kind]) => kind === 2 && hour > cutoff - 24,
  );
  const [means, , vibration] = dataset.samples[id - 1];
  const features = recording.features[id];
  if (
    features[0] !== age ||
    features[5] !== warnings.length ||
    means.some((v, i) => Math.abs(features[i + 1] - v) > 0.00501)
  ) {
    throw new Error(
      "The lab recording and dataset disagree. Rebuild both before starting.",
    );
  }
  const score = recording.scores[id];
  return {
    id,
    model,
    age,
    means,
    warnings: warnings.length,
    history: past.slice(-3),
    service: past.filter((row) => row[2] !== 4).slice(-3),
    // Mirror the 60-day window used by both training examples, including ties.
    events: past.filter(([hour]) => hour > cutoff - 60 * 24),
    vibration: vibration.slice(0, 24),
    eventCount: past.length,
    peers: dataset.machines.filter((row) => row?.[0] === model).length,
    score,
    rank:
      1 +
      Object.values(recording.scores).filter((value) => value > score).length,
  };
}
export const cases = dataset.machines
  .slice(1)
  .map((_, index) => buildCase(index + 1));
export function outcome(id) {
  const [, miss, values] = dataset.samples[id - 1];
  return {
    miss,
    values,
    failures: dataset.events.filter(
      ([hour, machine, kind]) =>
        machine === id && kind === 4 && hour > cutoff && hour <= cutoff + 24,
    ),
  };
}

function evaluate() {
  const summary = {
    caught: 0,
    missed: 0,
    falseAlarms: 0,
    days: recording.backtest.length,
    total: 0,
  };
  for (const day of recording.backtest) {
    for (const [id, score] of Object.entries(day.scores)) {
      const failure = day.machinesWithFailure.includes(Number(id));
      if (failure) summary[score >= 0.5 ? "caught" : "missed"]++;
      else if (score >= 0.5) summary.falseAlarms++;
      summary.total++;
    }
  }
  return summary;
}
export const baseline = {
  evaluation: evaluate(),
  version: recording.version,
  examples: recording.contextRows,
  positives: recording.positiveRows,
};
// A credential file stays outside the web project. Only the selected runner receives its own key.
const publicModels = { tabular: "KUMO", relational: "KUMO_RELATIONAL" };
const training = ["transaction", "engine"];
function settings() {
  const file =
    existsSync("../.env") && env.KUMO_IGNORE_ENV_FILE !== "1"
      ? parseEnv(readFileSync("../.env", "utf8"))
      : {};
  return (key) => env[key] ?? file[key];
}

export function runnerEnvironment(lesson, hosted) {
  const get = settings();
  const result = Object.fromEntries(
    [
      "PATH",
      "HOME",
      "LANG",
      "LC_ALL",
      "LD_LIBRARY_PATH",
      "CUDA_VISIBLE_DEVICES",
      "TMPDIR",
      "SSL_CERT_FILE",
      "HTTPS_PROXY",
      "NO_PROXY",
    ]
      .filter((key) => env[key] !== undefined)
      .map((key) => [key, env[key]]),
  );
  const prefix = publicModels[lesson];
  if (hosted && prefix) {
    if (get(prefix + "_ENDPOINT") !== undefined) {
      result[prefix + "_ENDPOINT"] = get(prefix + "_ENDPOINT");
      result[prefix + "_API_KEY"] = get(prefix + "_API_KEY") || "";
    } else result.NVIDIA_API_KEY = get("NVIDIA_API_KEY") || "";
  }
  if (training.includes(lesson)) {
    const key = "KUMO_" + lesson.toUpperCase() + "_RUNNER";
    result[key] = get(key) || "";
  }
  return result;
}
const checkpoints = {
  tabular: [
    "kumo",
    "huggingface/hub/models--nvidia--Kumo-Tabular/snapshots/*/small/classifier.pt",
  ],
  relational: [
    "kumo",
    "huggingface/hub/models--nvidia--Kumo-Relational/snapshots/*/classifier.pt",
  ],
  anomaly: [
    "anomaly",
    "weights/final_model.pth",
    "weights/curriculum_medium.yaml",
  ],
  forecast: [
    "forecast",
    "weights/run8_best_model_cr.pt",
    "weights/model.safetensors",
    "weights/config.json",
    "weights/standardizer.pkl",
  ],
  "tabular-language-predictor": [
    "language",
    ...[
      "lm/model.safetensors",
      "tokenizer/config.json",
      "tabular.safetensors",
    ].map(
      (name) =>
        "huggingface/hub/models--nvidia--Kumo-Labs-Tabular-Language-Predictor/snapshots/*/" +
        name,
    ),
  ],
};
export function capabilities(lesson) {
  const get = settings();
  const prefix = publicModels[lesson];
  const custom = Boolean(prefix && get(prefix + "_ENDPOINT") !== undefined);
  const hosted = Boolean(
    prefix && (custom ? get(prefix + "_API_KEY") : get("NVIDIA_API_KEY")),
  );
  let local = false;
  if (training.includes(lesson)) {
    const path = get("KUMO_" + lesson.toUpperCase() + "_RUNNER");
    if (path?.startsWith("/")) {
      try {
        accessSync(path, constants.X_OK);
        local = true;
      } catch {
        local = false;
      }
    }
  } else {
    const [runtime, ...files] = checkpoints[lesson];
    const base = "../.venv-" + runtime + "/";
    local =
      existsSync(base + "bin/python") &&
      files.every((file) => globSync(base + file).length > 0);
  }
  return { custom, hosted, local };
}
export function connection() {
  const runners = Object.fromEntries(
    [...Object.keys(checkpoints), ...training].map((kind) => [
      kind,
      capabilities(kind),
    ]),
  );
  return {
    custom: runners.tabular.custom,
    configured: runners.tabular.hosted,
    runners,
  };
}
