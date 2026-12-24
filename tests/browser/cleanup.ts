import { rmSync } from "node:fs";
import { basename, dirname } from "node:path";
import { tmpdir } from "node:os";

export default function cleanup() {
  const path = process.env.QUICKOPS_E2E_DIR;
  if (path && dirname(path) === tmpdir().replace(/\/$/, "") && basename(path).startsWith("quickops-e2e-")) {
    rmSync(path, { recursive: true, force: true });
  }
}
