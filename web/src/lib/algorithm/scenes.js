import { rowScenes } from "./rows.js";
import { graphScenes } from "./graphs.js";
import { signalScenes } from "./signals.js";
import { transactionScenes } from "./transaction.js";

const stories = {
  tabular: rowScenes,
  relational: graphScenes,
  anomaly: signalScenes,
  forecast: signalScenes,
  transaction: transactionScenes,
  "tabular-language-predictor": rowScenes,
  engine: graphScenes,
};

// Each story owns its sequence and optional references into Step 7.
export function scenesFor(id, current) {
  return stories[id](id, current);
}
