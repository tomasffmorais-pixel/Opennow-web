import type {
  PrintedWasteQueueData,
  PrintedWasteServerMapping,
} from "@shared/gfn";

const QUEUE_URL = "https://api.printedwaste.com/gfn/queue/";
const SERVER_MAPPING_URL = "https://remote.printedwaste.com/config/GFN_SERVERID_TO_REGION_MAPPING";
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_ZONES = 128;
const MAX_INPUT_ENTRIES = 256;
const CACHE_TTL_MS = 60_000;
const STANDARD_ZONE_PATTERN = /^NP-[A-Z][A-Z0-9]{2,7}-[0-9]{2}$/;

interface CacheEntry<T> {
  expiresAt: number;
  value?: T;
  inFlight?: Promise<T>;
}

const queueCache: CacheEntry<PrintedWasteQueueData> = { expiresAt: 0 };
const mappingCache: CacheEntry<PrintedWasteServerMapping> = { expiresAt: 0 };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapApiPayload(value: unknown): unknown {
  if (!isRecord(value)) {
    throw new Error("Invalid response from the public queue service.");
  }

  if ("status" in value && value.status !== true) {
    throw new Error("The public queue service reported an error.");
  }

  return "data" in value ? value.data : value;
}

async function fetchBoundedJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Public queue service returned HTTP ${response.status}.`);
    }

    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
      throw new Error("Public queue response is too large.");
    }

    if (!response.body) {
      throw new Error("Public queue response had no body.");
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          await reader.cancel();
          throw new Error("Public queue response is too large.");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } finally {
    clearTimeout(timeout);
  }
}

async function cachedFetch<T>(
  cache: CacheEntry<T>,
  url: string,
  normalize: (payload: unknown) => T,
): Promise<T> {
  const now = Date.now();
  if (cache.value !== undefined && now < cache.expiresAt) {
    return cache.value;
  }
  if (cache.inFlight) {
    return cache.inFlight;
  }

  const request = (async () => {
    const raw = await fetchBoundedJson(url);
    const value = normalize(unwrapApiPayload(raw));
    cache.value = value;
    cache.expiresAt = Date.now() + CACHE_TTL_MS;
    return value;
  })();

  cache.inFlight = request;
  try {
    return await request;
  } catch {
    // Serve the last known good snapshot during a temporary upstream outage.
    if (cache.value !== undefined) return cache.value;
    throw new Error("Live queue data is temporarily unavailable.");
  } finally {
    cache.inFlight = undefined;
  }
}

function normalizeQueue(payload: unknown): PrintedWasteQueueData {
  if (!isRecord(payload)) {
    throw new Error("Invalid queue payload.");
  }

  const entries = Object.entries(payload);
  if (entries.length > MAX_INPUT_ENTRIES) {
    throw new Error("Queue data contains too many entries.");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const result: PrintedWasteQueueData = {};

  for (const [zoneId, rawZone] of entries) {
    if (!STANDARD_ZONE_PATTERN.test(zoneId) || !isRecord(rawZone)) continue;

    const queuePosition = rawZone.QueuePosition;
    const lastUpdated = rawZone["Last Updated"];
    const region = rawZone.Region;
    const eta = rawZone.eta;

    if (
      typeof queuePosition !== "number" ||
      !Number.isSafeInteger(queuePosition) ||
      queuePosition < 0 ||
      typeof lastUpdated !== "number" ||
      !Number.isSafeInteger(lastUpdated) ||
      lastUpdated <= 0 ||
      lastUpdated > nowSeconds + 60 ||
      typeof region !== "string" ||
      !/^[A-Z0-9_-]{2,12}$/.test(region)
    ) {
      continue;
    }

    if (Object.keys(result).length >= MAX_ZONES) {
      throw new Error("Queue data contains too many usable servers.");
    }

    result[zoneId] = {
      QueuePosition: queuePosition,
      "Last Updated": lastUpdated,
      Region: region,
      ...(typeof eta === "number" && Number.isFinite(eta) && eta >= 0
        ? { eta: Math.min(Math.round(eta), 7 * 24 * 60 * 60 * 1000) }
        : {}),
    };
  }

  if (Object.keys(result).length === 0) {
    throw new Error("No valid server queue entries were returned.");
  }

  return result;
}

/** Only allow a server zone that is currently listed and not decommissioned. */
export function isSelectablePrintedWasteZone(
  zoneId: string,
  queueData: PrintedWasteQueueData,
  mapping: PrintedWasteServerMapping,
): boolean {
  return STANDARD_ZONE_PATTERN.test(zoneId)
    && Object.prototype.hasOwnProperty.call(queueData, zoneId)
    && mapping[zoneId]?.nuked !== true;
}

function normalizeServerMapping(payload: unknown): PrintedWasteServerMapping {
  if (!isRecord(payload)) {
    throw new Error("Invalid server mapping payload.");
  }

  const entries = Object.entries(payload);
  if (entries.length > MAX_INPUT_ENTRIES) {
    throw new Error("Server mapping contains too many entries.");
  }

  const result: PrintedWasteServerMapping = {};

  for (const [zoneId, rawEntry] of entries) {
    if (!STANDARD_ZONE_PATTERN.test(zoneId) || !isRecord(rawEntry)) continue;

    result[zoneId] = {
      ...(typeof rawEntry.title === "string" ? { title: rawEntry.title.slice(0, 80) } : {}),
      ...(typeof rawEntry.region === "string" ? { region: rawEntry.region.slice(0, 24) } : {}),
      ...(typeof rawEntry.is4080Server === "boolean" ? { is4080Server: rawEntry.is4080Server } : {}),
      ...(typeof rawEntry.is5080Server === "boolean" ? { is5080Server: rawEntry.is5080Server } : {}),
      ...(typeof rawEntry.nuked === "boolean" ? { nuked: rawEntry.nuked } : {}),
    };
  }

  return result;
}

/** Read-only, public queue estimates. No NVIDIA account data or credentials are sent. */
export function fetchPrintedWasteQueue(): Promise<PrintedWasteQueueData> {
  return cachedFetch(queueCache, QUEUE_URL, normalizeQueue);
}

/** Public metadata used only to label or hide decommissioned queue entries. */
export function fetchPrintedWasteServerMapping(): Promise<PrintedWasteServerMapping> {
  return cachedFetch(mappingCache, SERVER_MAPPING_URL, normalizeServerMapping);
}
