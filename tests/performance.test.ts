import { performance } from "node:perf_hooks";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { listClients } from "@/lib/clients";
import { listProjects } from "@/lib/projects";
import { registerOwner } from "@/lib/users";

const enabled = process.env.RUN_PERFORMANCE_TESTS === "1";

function boundedInteger(name: string, raw: string | undefined, fallback: number, maximum: number): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new Error(`${name} must be an integer from 1 to ${maximum}; received ${raw}`);
  }
  return value;
}

function positiveNumber(name: string, raw: string | undefined, fallback: number, maximum = 60_000): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isFinite(value) || value <= 0 || value > maximum) {
    throw new Error(`${name} must be greater than 0 and at most ${maximum}; received ${raw}`);
  }
  return value;
}

function p95(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

describe("performance test configuration", () => {
  it("accepts the minimum and maximum fixture and sample sizes", () => {
    expect(boundedInteger("PERF_RECORDS", "1", 250, 2_000)).toBe(1);
    expect(boundedInteger("PERF_RECORDS", "2000", 250, 2_000)).toBe(2_000);
    expect(boundedInteger("PERF_SAMPLES", "1", 20, 100)).toBe(1);
    expect(boundedInteger("PERF_SAMPLES", "100", 20, 100)).toBe(100);
  });

  it.each(["0", "2001", "1.5", "invalid"])("rejects invalid PERF_RECORDS value %s", (value) => {
    expect(() => boundedInteger("PERF_RECORDS", value, 250, 2_000)).toThrow();
  });

  it.each(["0", "101", "2.5", "invalid"])("rejects invalid PERF_SAMPLES value %s", (value) => {
    expect(() => boundedInteger("PERF_SAMPLES", value, 20, 100)).toThrow();
  });

  it("rejects non-positive p95 limits", () => {
    expect(positiveNumber("PERF_P95_LIMIT_MS", undefined, 1_000)).toBe(1_000);
    expect(() => positiveNumber("PERF_P95_LIMIT_MS", "0", 1_000)).toThrow();
    expect(() => positiveNumber("PERF_P95_LIMIT_MS", "invalid", 1_000)).toThrow();
    expect(positiveNumber("PERF_P95_LIMIT_MS", "60000", 1_000)).toBe(60_000);
    expect(() => positiveNumber("PERF_P95_LIMIT_MS", "60001", 1_000)).toThrow();
  });
});

describe.skipIf(!enabled)("opt-in SQLite read performance", () => {
  let workspaceId: number;
  let recordCount: number;
  let sampleCount: number;
  let p95LimitMs: number;

  beforeAll(() => {
    recordCount = boundedInteger("PERF_RECORDS", process.env.PERF_RECORDS, 250, 2_000);
    sampleCount = boundedInteger("PERF_SAMPLES", process.env.PERF_SAMPLES, 20, 100);
    p95LimitMs = positiveNumber("PERF_P95_LIMIT_MS", process.env.PERF_P95_LIMIT_MS, 1_000);

    const owner = registerOwner("Performance fixture", {
      name: "Performance owner",
      phone: `+447700${String(Date.now()).slice(-6)}`,
      passwordHash: null,
    });
    workspaceId = owner.workspaceId;

    const db = getDb();
    const insertClient = db.prepare("INSERT INTO clients (workspace_id, name) VALUES (?, ?)");
    const insertProject = db.prepare("INSERT INTO projects (workspace_id, client_id, name) VALUES (?, ?, ?)");
    const insertTask = db.prepare("INSERT INTO tasks (workspace_id, project_id, title) VALUES (?, ?, ?)");
    const insertDoneTask = db.prepare(
      "INSERT INTO tasks (workspace_id, project_id, title, status) VALUES (?, ?, ?, 'done')",
    );
    db.transaction(() => {
      for (let index = 0; index < recordCount; index += 1) {
        const clientId = Number(insertClient.run(workspaceId, `Performance client ${index}`).lastInsertRowid);
        const projectId = Number(
          insertProject.run(workspaceId, clientId, `Performance project ${index}`).lastInsertRowid,
        );
        insertTask.run(workspaceId, projectId, `Performance task ${index}`);
        insertDoneTask.run(workspaceId, projectId, `Completed performance task ${index}`);
      }
    })();
  });

  function benchmark<T>(label: string, read: () => T[], expectedCount: number, verify?: (rows: T[]) => void): void {
    for (let warmup = 0; warmup < 3; warmup += 1) read();

    const durations: number[] = [];
    let result: T[] = [];
    for (let sample = 0; sample < sampleCount; sample += 1) {
      const started = performance.now();
      result = read();
      durations.push(performance.now() - started);
    }

    const measuredP95 = p95(durations);
    console.info(
      `[performance] ${label}: records=${expectedCount}, samples=${sampleCount}, ` +
        `p95=${measuredP95.toFixed(2)}ms, limit=${p95LimitMs}ms`,
    );
    expect(result).toHaveLength(expectedCount);
    verify?.(result);
    expect(measuredP95).toBeLessThanOrEqual(p95LimitMs);
  }

  it("keeps listing clients within the configured p95 budget", () => {
    benchmark("listClients", () => listClients(workspaceId), recordCount);
  });

  it("keeps listing projects with task counts within the configured p95 budget", () => {
    benchmark("listProjects", () => listProjects(workspaceId), recordCount, (projects) => {
      expect(projects.every((project) => project.taskCount === 2 && project.doneCount === 1)).toBe(true);
    });
  });
});
