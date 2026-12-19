import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchPrintedWasteQueue,
  fetchPrintedWasteServerMapping,
  isSelectablePrintedWasteZone,
} from "./printedWaste";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PrintedWaste public queue adapter", () => {
  it("keeps only valid queue rows and normalizes their numeric values", async () => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const payload = {
      "NP-FRA-07": {
        QueuePosition: 12,
        "Last Updated": nowSeconds,
        Region: "EU",
        eta: 125_000,
      },
      "not-a-zone": {
        QueuePosition: 1,
        "Last Updated": nowSeconds,
        Region: "EU",
      },
      "NP-FRA-08": {
        QueuePosition: -1,
        "Last Updated": nowSeconds,
        Region: "EU",
      },
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPrintedWasteQueue()).resolves.toEqual({
      "NP-FRA-07": {
        QueuePosition: 12,
        "Last Updated": nowSeconds,
        Region: "EU",
        eta: 125_000,
      },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("limits display metadata and rejects malformed zone identifiers", async () => {
    const payload = {
      "NP-FRA-07": {
        title: "FRA zone",
        region: "Europe",
        is4080Server: true,
      },
      "bad-zone": {
        title: "Should not be included",
        region: "EU",
      },
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPrintedWasteServerMapping()).resolves.toEqual({
      "NP-FRA-07": {
        title: "FRA zone",
        region: "Europe",
        is4080Server: true,
      },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});


describe("PrintedWaste server selection", () => {
  it("only accepts listed standard zones that are not marked as decommissioned", () => {
    const queueData = {
      "NP-FRA-07": { QueuePosition: 2, "Last Updated": 1, Region: "EU" },
      "NP-AMS-06": { QueuePosition: 4, "Last Updated": 1, Region: "EU" },
    };
    const mapping = {
      "NP-FRA-07": { nuked: true },
      "NP-AMS-06": { title: "Amsterdam" },
    };

    expect(isSelectablePrintedWasteZone("NP-AMS-06", queueData, mapping)).toBe(true);
    expect(isSelectablePrintedWasteZone("NP-FRA-07", queueData, mapping)).toBe(false);
    expect(isSelectablePrintedWasteZone("NP-LON-01", queueData, mapping)).toBe(false);
    expect(isSelectablePrintedWasteZone("not-a-zone", queueData, mapping)).toBe(false);
  });
});
