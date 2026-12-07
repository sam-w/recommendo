#!/usr/bin/env node

// Records each file Claude edits so format-lint.mjs can format and lint them at the end of the
// turn. The Stop hook isn't given the list of files touched during the turn, so we build it here.
// Every file is recorded; format-lint.mjs decides which tools apply to which files.

import { appendFileSync, readFileSync } from "node:fs";

const d = JSON.parse(readFileSync(0, "utf8"));
const sessionId = d.session_id || "unknown";
const filePath = (d.tool_input || {}).file_path || (d.tool_response || {}).filePath || "";

if (filePath) {
  appendFileSync(`/tmp/claude-fmt-${sessionId}.txt`, filePath + "\n");
}
