import { baseline, cases, connection } from "../lib/fleet.server.js";
export function load() {
  return { cases, baseline, connection: connection() };
}
