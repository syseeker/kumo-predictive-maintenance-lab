import { json, error } from "@sveltejs/kit";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  runnerEnvironment,
  requireMachine,
  connection,
  outcome,
  overview,
  history,
} from "../../../lib/fleet.server.js";

export function GET({ params, url }) {
  if (params.action === "overview" || params.action === "history")
    return new Response(params.action === "history" ? history : overview, {
      headers: { "content-type": "application/json" },
    });
  if (params.action === "outcome")
    return json(
      outcome(requireMachine(Number(url.searchParams.get("machine")))),
    );
  error(404);
}

let pending = false;
export async function POST({ request, params, url }) {
  if (params.action !== "predict") error(404);
  if (
    request.headers.get("origin") !== url.origin ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    error(403);
  const body = await request.json().catch(() => null);
  const machine = requireMachine(body?.machine);
  if (!connection().configured)
    error(503, "Configure a server credential before running Kumo Tabular.");
  if (pending)
    error(
      429,
      "A Kumo prediction is already in progress. Wait for it to finish.",
    );
  pending = true;
  try {
    const { stdout } = await promisify(execFile)(
      "../.venv/bin/python",
      ["../source/lab.py", "predict", "--machine", String(machine)],
      { timeout: 45000, env: runnerEnvironment("tabular", true) },
    );
    const {
      score,
      request: identifier,
      model,
      machine: id,
      cutoff,
    } = JSON.parse(stdout);
    if (
      id !== machine ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 1 ||
      model !== "kumo-tabular" ||
      !identifier
    )
      throw new Error();
    return json(
      { score, request: identifier, machine, cutoff, model },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (exception) {
    const reason = exception.stderr?.split("lab.py: error: ")[1]?.trim();
    error(
      502,
      /^(The hosted model is degraded and cannot be invoked\. Try again later\.|Prediction service returned HTTP \d{3}\. Check access and limits\.|Endpoint unavailable or incompatible with Kumo Tabular\. No fallback attempted\.|Configure an HTTPS endpoint and its own server credential\.)$/.test(
        reason,
      )
        ? reason
        : "The prediction could not be completed. Check the server environment.",
    );
  } finally {
    pending = false;
  }
}
