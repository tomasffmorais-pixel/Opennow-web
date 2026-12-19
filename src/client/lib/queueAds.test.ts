import { describe, expect, it } from "vitest";

import type { SessionAdInfo, SessionInfo } from "@shared/gfn";
import {
  getActiveQueueAd,
  getNextQueueAd,
  shouldReportQueueAdMediaUnavailable,
} from "./queueAds";

function queuedSession(ad?: SessionAdInfo): SessionInfo {
  return {
    sessionId: "fixture-session",
    appId: "12345",
    status: 1,
    queuePosition: 6,
    zone: "prod",
    serverIp: "streamer.example.test",
    signalingServer: "streamer.example.test:443",
    signalingUrl: "wss://streamer.example.test/nvst/",
    iceServers: [],
    adState: {
      isAdsRequired: true,
      sessionAdsRequired: true,
      sessionAds: ad ? [ad] : [],
      ads: ad ? [ad] : [],
    },
  } as SessionInfo;
}

describe("queue ad media fallback", () => {
  it("reports a real required ad when NVIDIA supplies no playable media URL", () => {
    const ad = { adId: "nvidia-ad-123", title: "Queue ad" };
    expect(shouldReportQueueAdMediaUnavailable(queuedSession(ad), ad.adId)).toBe(true);
  });

  it("does not report when a playable media URL is available", () => {
    const ad = { adId: "nvidia-ad-123", adUrl: "https://ads.example.test/ad.mp4" };
    expect(shouldReportQueueAdMediaUnavailable(queuedSession(ad), ad.adId)).toBe(false);
  });

  it("does not report a synthetic placeholder or an unknown ad ID", () => {
    expect(
      shouldReportQueueAdMediaUnavailable(
        queuedSession({ adId: "queue-ad-placeholder" }),
        "queue-ad-placeholder",
      ),
    ).toBe(false);
    expect(
      shouldReportQueueAdMediaUnavailable(
        queuedSession({ adId: "ad-1", idIsSynthetic: true }),
        "ad-1",
      ),
    ).toBe(false);
    expect(shouldReportQueueAdMediaUnavailable(queuedSession(), "nvidia-ad-123")).toBe(false);
  });

  it("does not report when ads are not required or the session is no longer queued", () => {
    const ad = { adId: "nvidia-ad-123" };
    const noAds = queuedSession(ad);
    noAds.adState = { ...noAds.adState!, isAdsRequired: false, sessionAdsRequired: false };
    expect(shouldReportQueueAdMediaUnavailable(noAds, ad.adId)).toBe(false);

    const ready = queuedSession(ad);
    ready.status = 2;
    ready.queuePosition = undefined;
    expect(shouldReportQueueAdMediaUnavailable(ready, ad.adId)).toBe(false);
  });
});

describe("queue ad playback IDs", () => {
  it("never selects parser-generated ad IDs for playback or reporting", () => {
    const syntheticAd = {
      adId: "ad-1",
      idIsSynthetic: true,
      adUrl: "https://ads.example.test/ad.mp4",
    };
    const state = {
      isAdsRequired: true,
      sessionAdsRequired: true,
      sessionAds: [syntheticAd],
      ads: [syntheticAd],
    };

    expect(getActiveQueueAd(state, null)).toBeUndefined();
    expect(getNextQueueAd(state, "ad-1")).toBeUndefined();
    expect(shouldReportQueueAdMediaUnavailable(queuedSession(syntheticAd), "ad-1")).toBe(false);
  });
});
