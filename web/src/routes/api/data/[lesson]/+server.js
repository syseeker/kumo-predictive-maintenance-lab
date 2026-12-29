import { error, json } from "@sveltejs/kit";
import { execFile } from "node:child_process";
import { lessons } from "../../../../lib/lessons.js";
import {
  capabilities,
  runnerEnvironment,
} from "../../../../lib/fleet.server.js";

const headers = { "cache-control": "no-store" };
let running = false;
function check(lesson) {
  if (!lessons.some((item) => item.id === lesson)) error(404);
}
async function invoke(input) {
  const { kind, engine, action } = input;
  let result;
  try {
    const text = await new Promise((resolve, reject) => {
      const child = execFile(
        "../.venv/bin/python",
        ["../source/bring_data.py"],
        {
          timeout: action === "run" ? 500000 : 15000,
          maxBuffer: 2 * 1024 * 1024,
          env: runnerEnvironment(kind, action === "run" && engine === "hosted"),
        },
        (exception, stdout) =>
          exception ? reject(exception) : resolve(stdout),
      );
      child.stdin.on("error", reject);
      child.stdin.end(JSON.stringify(input));
    });
    result = JSON.parse(text);
  } catch {
    error(
      502,
      "The lab could not finish this request. Check the server setup.",
    );
  }
  if (result.error) error(action === "run" ? 502 : 400, result.error);
  return result;
}
export async function GET({ params, url }) {
  const kind = params.lesson;
  check(kind);
  const result = await invoke({ kind, action: "example" });
  if (url.searchParams.has("download")) {
    const extension = kind === "relational" ? "json" : "csv";
    return new Response(result.text, {
      headers: {
        ...headers,
        "content-type":
          extension === "json" ? "application/json" : "text/csv; charset=utf-8",
        "content-disposition":
          'attachment; filename="microsoft-' + kind + "." + extension + '"',
      },
    });
  }
  return json(result, { headers });
}
export async function POST({ request, params, url }) {
  const kind = params.lesson;
  check(kind);
  if (
    request.headers.get("origin") !== url.origin ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    error(403);
  const body = await request.json().catch(() => null);
  if (
    !body ||
    !["validate", "run"].includes(body.action) ||
    typeof body.text !== "string"
  )
    error(400, "Provide a file for validation or execution.");
  const { text, action, engine, description } = body;
  if (Buffer.byteLength(text) > 350 * 1024)
    error(413, "Use a file up to 350 KiB.");
  if (action === "validate")
    return json(await invoke({ kind, text, action, description }), { headers });
  if (!["hosted", "local"].includes(engine) || !capabilities(kind)[engine])
    error(503, "This runner is not configured on the lab server.");
  if (engine === "hosted" && body.authorizeHosted !== true)
    error(403, "Approve sending these records to the hosted model first.");
  if (running) error(429, "Another model is running. Wait for it to finish.");
  running = true;
  try {
    return json(await invoke({ kind, text, action, engine, description }), {
      headers,
    });
  } finally {
    running = false;
  }
}
