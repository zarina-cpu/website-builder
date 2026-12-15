import { describe, expect, it } from "vitest";

import { parseSseChunk, toGenerationError } from "./events";

describe("parseSseChunk", () => {
  it("parses complete events and keeps the unfinished tail", () => {
    const text =
      'event: started\ndata: {"type":"started","generationId":"g1"}\n\n' +
      'event: step\ndata: {"type":"step","step":"planner","status":"started"}\n\n' +
      'event: step\ndata: {"type":"st';
    const { events, rest } = parseSseChunk(text);
    expect(events).toEqual([
      { type: "started", generationId: "g1" },
      { type: "step", step: "planner", status: "started" },
    ]);
    expect(rest).toBe('event: step\ndata: {"type":"st');

    const next = parseSseChunk(rest + 'ep","step":"planner","status":"done"}\n\n');
    expect(next.events).toEqual([{ type: "step", step: "planner", status: "done" }]);
    expect(next.rest).toBe("");
  });

  it("skips broken events", () => {
    expect(parseSseChunk("data: {oops\n\n").events).toEqual([]);
  });
});

it("maps unknown error codes to internal", () => {
  expect(toGenerationError("noCredits")).toBe("noCredits");
  expect(toGenerationError("weird")).toBe("internal");
  expect(toGenerationError(undefined)).toBe("internal");
});
