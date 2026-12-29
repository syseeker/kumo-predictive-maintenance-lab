import { readFile } from "node:fs/promises";
import { requireMachine, historyLength } from "../../../../lib/fleet.server.js";
export async function GET({ params, url }) {
  const machine = requireMachine(Number(params.machine));
  const readings = await readFile(
    "../data/microsoft/hourly/" + machine + ".csv",
    "utf8",
  );
  const rows =
    url.searchParams.get("history") === "1"
      ? readings.split("\n", historyLength).join("\n")
      : readings;
  return new Response(rows, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "cache-control": "private, max-age=3600",
    },
  });
}
