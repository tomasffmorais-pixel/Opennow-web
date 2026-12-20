import { createHash } from "node:crypto";

import type { AuthTokens, AuthUser } from "@shared/gfn";

import { USERINFO_ENDPOINT } from "./constants";
import { buildAuthHeadersForClient } from "./helpers";

export interface NvidiaUserInfoClaims {
  sub?: unknown;
  email?: unknown;
  preferred_username?: unknown;
  gfn_tier?: unknown;
  picture?: unknown;
  age?: unknown;
  user_age?: unknown;
  userAge?: unknown;
  birthdate?: unknown;
  date_of_birth?: unknown;
  dateOfBirth?: unknown;
}

function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4;
  const padded = padding === 0 ? normalized : `${normalized}${"=".repeat(4 - padding)}`;
  return Buffer.from(padded, "base64").toString("utf8");
}

function parseJwtPayload<T>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    const payload = decodeBase64Url(parts[1]);
    return JSON.parse(payload) as T;
  } catch {
    return null;
  }
}

function parseNumericAge(value: unknown): number | undefined {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d{1,3}$/.test(value.trim())
        ? Number(value.trim())
        : Number.NaN;
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 120 ? parsed : undefined;
}

function ageFromIsoBirthdate(value: unknown, referenceDate: Date): number | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  const birthDate = new Date(Date.UTC(year, month - 1, day));
  if (
    birthDate.getUTCFullYear() !== year ||
    birthDate.getUTCMonth() !== month - 1 ||
    birthDate.getUTCDate() !== day
  ) {
    return undefined;
  }

  let age = referenceDate.getUTCFullYear() - year;
  const birthdayHasPassed =
    referenceDate.getUTCMonth() + 1 > month ||
    (referenceDate.getUTCMonth() + 1 === month && referenceDate.getUTCDate() >= day);
  if (!birthdayHasPassed) age -= 1;
  return age >= 0 && age <= 120 ? age : undefined;
}

/** Extract age only from an integer claim or a full ISO birthdate provided by NVIDIA. */
export function extractNvidiaUserAge(
  claims: NvidiaUserInfoClaims,
  referenceDate = new Date(),
): number | undefined {
  const numericAge =
    parseNumericAge(claims.age) ??
    parseNumericAge(claims.userAge) ??
    parseNumericAge(claims.user_age);
  if (numericAge !== undefined) return numericAge;

  return (
    ageFromIsoBirthdate(claims.birthdate, referenceDate) ??
    ageFromIsoBirthdate(claims.dateOfBirth, referenceDate) ??
    ageFromIsoBirthdate(claims.date_of_birth, referenceDate)
  );
}

export function gravatarUrl(email: string, size = 80): string {
  const normalized = email.trim().toLowerCase();
  const hash = createHash("md5").update(normalized).digest("hex");
  return `https://www.gravatar.com/avatar/${hash}?s=${size}&d=identicon`;
}

export async function fetchUserInfo(tokens: AuthTokens): Promise<AuthUser> {
  const tokenForClaims = tokens.idToken ?? tokens.accessToken;
  const tokenClaims = parseJwtPayload<NvidiaUserInfoClaims & {
    sub?: string;
    email?: string;
    preferred_username?: string;
    gfn_tier?: string;
    picture?: string;
  }>(tokenForClaims);

  let userInfoClaims: NvidiaUserInfoClaims | null = null;
  try {
    // The device-login flow already requests the "age" scope. Always query
    // UserInfo so the age claim is not skipped when the ID token has an avatar.
    const response = await fetch(USERINFO_ENDPOINT, {
      headers: buildAuthHeadersForClient(tokens.authClientId, {
        bearerToken: tokens.accessToken,
        accept: "application/json",
      }),
    });

    if (response.ok) {
      const payload = (await response.json()) as NvidiaUserInfoClaims;
      if (
        typeof payload.sub === "string" &&
        (!tokenClaims?.sub || payload.sub === tokenClaims.sub)
      ) {
        userInfoClaims = payload;
      } else {
        console.warn("[Auth] NVIDIA UserInfo subject did not match the authenticated token.");
      }
    } else {
      console.warn(`[Auth] NVIDIA UserInfo request failed (${response.status}); age claim may be unavailable.`);
    }
  } catch (error) {
    console.warn(
      "[Auth] NVIDIA UserInfo request failed:",
      error instanceof Error ? error.message : "unknown error",
    );
  }

  const profile = userInfoClaims ?? tokenClaims;
  if (!profile || typeof profile.sub !== "string" || profile.sub.length === 0) {
    throw new Error("NVIDIA user info did not include an authenticated subject.");
  }

  const email = typeof profile.email === "string" ? profile.email : undefined;
  const preferredUsername =
    typeof profile.preferred_username === "string" ? profile.preferred_username : undefined;
  const picture = typeof profile.picture === "string" ? profile.picture : undefined;
  const avatar = picture ?? (email ? gravatarUrl(email) : undefined);
  const age =
    extractNvidiaUserAge(userInfoClaims ?? {}) ??
    (tokens.idToken ? extractNvidiaUserAge(tokenClaims ?? {}) : undefined);

  return {
    userId: profile.sub,
    displayName: preferredUsername ?? email?.split("@")[0] ?? "User",
    email,
    avatarUrl: avatar,
    membershipTier:
      typeof profile.gfn_tier === "string" ? profile.gfn_tier : "FREE",
    ...(age !== undefined ? { age } : {}),
  };
}
