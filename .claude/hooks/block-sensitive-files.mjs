#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";

// Read stdin as a file
const d = JSON.parse(readFileSync(0, "utf8"));
const filePath = (d.tool_input || {}).file_path || "";

const basename = path.basename(filePath);
const ext = path.extname(filePath).toLowerCase();

const isEnvFile = /^\.env(\..*)?$/.test(basename) && !/^\.env\.(example|sample)$/.test(basename);
const isTerraformVars = /\.tfvars(\.json)?$/.test(basename);
const isCertOrKey = [".pem", ".key", ".p12", ".pfx", ".crt", ".cer", ".der"].includes(ext);

if (filePath && (isEnvFile || isTerraformVars || isCertOrKey)) {
  const reason = isEnvFile
    ? ".env files contain secrets and must not be read or edited by Claude."
    : isTerraformVars
      ? "Terraform variable files may contain secrets and must not be read or edited by Claude."
      : "Certificate and private key files must not be read or edited by Claude.";
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(2);
}
