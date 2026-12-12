import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const testDatabase = path.join(os.tmpdir(), `revolte-test-${process.pid}-${Date.now()}.db`);

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    env: { DATABASE_PATH: testDatabase },
  },
});
