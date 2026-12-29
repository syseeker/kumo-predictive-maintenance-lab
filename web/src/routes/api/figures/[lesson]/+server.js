import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { error, redirect } from "@sveltejs/kit";
import figures from "../../../../lib/figures.json";

export function GET({ params }) {
  const { lesson } = params;
  if (!Object.hasOwn(figures, lesson)) error(404);
  const { url, sha256 } = figures[lesson];
  const extension = url.split(".").pop();
  let bytes;
  try {
    bytes = readFileSync("../data/figures/" + lesson + "." + extension);
  } catch {
    redirect(307, url);
  }
  if (createHash("sha256").update(bytes).digest("hex") !== sha256)
    redirect(307, url);
  return new Response(bytes, {
    headers: {
      "Content-Type":
        extension === "svg" ? "image/svg+xml" : "image/" + extension,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
