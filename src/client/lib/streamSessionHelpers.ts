import type { StreamStatus } from "./appTypes";
import type { GfnWebRtcClient } from "../platforms/gfn/webrtcClient";

export type SignalingRecoveryState = {
  attemptCount: number;
  inFlight: Promise<boolean> | null;
  explicitShutdown: boolean;
  appId: number | null;
  generation: number;
};

export const RECOVERABLE_STREAM_STATUSES: readonly StreamStatus[] = ["connecting", "streaming"];
export const SIGNALING_RECOVERY_ATTEMPT_DELAYS_MS = [0, 3000] as const;
export const SIGNALING_RECOVERY_STABLE_RESET_DELAY_MS = 15000;
export const SIGNALING_REMOTE_ICE_GRACE_MS = 5000;
export const ICE_DISCONNECTED_RECOVERY_GRACE_MS = 7000;
export const STREAM_SIGNALING_OFFER_TIMEOUT_MS = 25_000;
export const STREAM_FIRST_VIDEO_FRAME_TIMEOUT_MS = 30_000;

export type StreamStartupStallPhase = "offer" | "first-frame";

export function getStreamStartupStallPhase(
  status: StreamStatus,
  hasVideoFrame: boolean,
): StreamStartupStallPhase | null {
  if (status === "connecting") {
    return "offer";
  }
  if (status === "streaming" && !hasVideoFrame) {
    return "first-frame";
  }
  return null;
}

export function isExpectedNativeSessionClose(reason: string): boolean {
  const normalized = reason.trim().toLowerCase();
  return normalized === "bye" ||
    normalized === "peerremoved" ||
    normalized === "peer removed";
}

export function shouldTreatSignalingCloseAsCompleted(status: StreamStatus, reason: string): boolean {
  return status === "streaming" && isExpectedNativeSessionClose(reason);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function readStreamClipboardText(): Promise<string> {
  try {
    const browserClipboard = navigator.clipboard;
    if (browserClipboard?.readText) {
      const text = await browserClipboard.readText();
      if (text) {
        return text;
      }
    }
  } catch {
    // Electron main-process clipboard is the reliable fallback on Linux.
  }

  return window.openNow.readClipboardText();
}

export async function sendStreamClipboardPaste(
  client: GfnWebRtcClient | null,
): Promise<void> {
  if (!client) {
    return;
  }

  const sentOfficialPaste = await client.pasteClipboardText();
  if (sentOfficialPaste) {
    return;
  }

  try {
    const text = await readStreamClipboardText();
    if (text) {
      client.sendText(text);
    }
    return;
  } catch (error) {
    console.warn("Clipboard read failed, falling back to paste shortcut:", error);
  }

  client.sendPasteShortcut(false);
}
