import type { SessionAdReportRequest } from "@shared/gfn";

const AD_ACTION_CODES: Record<SessionAdReportRequest["action"], number> = {
  start: 1,
  pause: 2,
  resume: 3,
  finish: 4,
  cancel: 5,
};

export type CloudMatchAdUpdateInput = Pick<
  SessionAdReportRequest,
  | "adId"
  | "action"
  | "watchedTimeInMs"
  | "pausedTimeInMs"
  | "adDurationInMs"
  | "cancelReason"
>;

export function buildCloudMatchAdUpdate(
  input: CloudMatchAdUpdateInput,
  clientTimestamp: number,
): Record<string, string | number> {
  return {
    adId: input.adId,
    adAction: AD_ACTION_CODES[input.action],
    clientTimestamp,
    ...(typeof input.watchedTimeInMs === "number"
      ? { watchedTimeInMs: Math.max(0, Math.round(input.watchedTimeInMs)) }
      : {}),
    ...(typeof input.pausedTimeInMs === "number"
      ? { pausedTimeInMs: Math.max(0, Math.round(input.pausedTimeInMs)) }
      : {}),
    ...(typeof input.adDurationInMs === "number"
      ? { adDurationInMs: Math.max(0, Math.round(input.adDurationInMs)) }
      : {}),
    ...(input.cancelReason ? { cancelReason: input.cancelReason } : {}),
  };
}
