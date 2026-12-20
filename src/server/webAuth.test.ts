import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthSession, AuthTokens } from "@shared/gfn";
import type { WebAuthSessionSnapshot } from "./webAuth";

vi.mock("./gfn/auth/tokenRefresh", () => ({
  mergeTokenSnapshot: vi.fn((base: AuthTokens, refreshed: {
    access_token: string;
    refresh_token?: string;
    id_token?: string;
    client_token?: string;
    expires_in?: number;
  }): AuthTokens => ({
    accessToken: refreshed.access_token,
    refreshToken: refreshed.refresh_token ?? base.refreshToken,
    idToken: refreshed.id_token,
    expiresAt: Date.now() + (refreshed.expires_in ?? 86_400) * 1_000,
    authClientId: base.authClientId,
    clientToken: refreshed.client_token ?? base.clientToken,
    clientTokenExpiresAt: base.clientTokenExpiresAt,
    clientTokenLifetimeMs: base.clientTokenLifetimeMs,
  })),
  refreshAuthTokens: vi.fn(),
  refreshWithClientToken: vi.fn(),
  requestClientToken: vi.fn(),
}));

import {
  refreshAuthTokens,
  refreshWithClientToken,
  requestClientToken,
} from "./gfn/auth/tokenRefresh";
import { WebAuthSession } from "./webAuth";

function snapshot(userId: string, tokens: Partial<AuthTokens>): WebAuthSessionSnapshot {
  const auth: AuthSession = {
    provider: {
      idpId: "nvidia",
      code: "NVIDIA",
      displayName: "NVIDIA",
      streamingServiceUrl: "https://example.invalid/",
      priority: 0,
    },
    user: {
      userId,
      displayName: "Player",
      membershipTier: "FREE",
    },
    tokens: {
      accessToken: "old-access",
      idToken: "old-id",
      expiresAt: Date.now() - 1_000,
      authClientId: "steam-deck-client",
      ...tokens,
    },
  };
  return { version: 1, auth, attempts: [], activeSessionIds: [] };
}

const refreshedTokens: AuthTokens = {
  accessToken: "new-access",
  refreshToken: "new-refresh",
  idToken: "new-id",
  expiresAt: Date.now() + 60 * 60 * 1_000,
  authClientId: "steam-deck-client",
};

describe("NVIDIA web-session token renewal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requestClientToken).mockResolvedValue({
      token: "new-client-token",
      expiresAt: Date.now() + 60 * 60 * 1_000,
      lifetimeMs: 60 * 60 * 1_000,
    });
  });

  it("uses the saved NVIDIA client token when the device login did not issue an OAuth refresh token", async () => {
    vi.mocked(refreshWithClientToken).mockResolvedValue({
      access_token: "new-access",
      refresh_token: "new-refresh",
      id_token: "new-id",
      expires_in: 3_600,
    });

    const session = WebAuthSession.fromSnapshot(snapshot("client-fallback-user", {
      clientToken: "saved-client-token",
    }));
    const auth = await session.requireAuth();

    expect(refreshAuthTokens).not.toHaveBeenCalled();
    expect(refreshWithClientToken).toHaveBeenCalledWith(
      "saved-client-token",
      "client-fallback-user",
      "steam-deck-client",
    );
    expect(auth.tokens.accessToken).toBe("new-access");
    expect(auth.tokens.clientToken).toBe("new-client-token");
    expect(session.publicSession()).not.toBeNull();
  });

  it("falls back to the client-token grant when the OAuth refresh token is rejected", async () => {
    vi.mocked(refreshAuthTokens).mockRejectedValue(new Error("invalid_grant"));
    vi.mocked(refreshWithClientToken).mockResolvedValue({
      access_token: "new-access",
      refresh_token: "new-refresh",
      id_token: "new-id",
      expires_in: 3_600,
    });

    const session = WebAuthSession.fromSnapshot(snapshot("rejected-refresh-user", {
      refreshToken: "rejected-refresh-token",
      clientToken: "saved-client-token",
    }));
    const auth = await session.requireAuth();

    expect(refreshAuthTokens).toHaveBeenCalledTimes(1);
    expect(refreshWithClientToken).toHaveBeenCalledTimes(1);
    expect(auth.tokens.accessToken).toBe("new-access");
    expect(auth.tokens.refreshToken).toBe("new-refresh");
    expect(session.publicSession()).not.toBeNull();
  });

  it("shares one refresh result across concurrent requests using the same cookie snapshot", async () => {
    let resolveRefresh!: (value: AuthTokens) => void;
    vi.mocked(refreshAuthTokens).mockReturnValue(new Promise<AuthTokens>((resolve) => {
      resolveRefresh = resolve;
    }));

    const first = WebAuthSession.fromSnapshot(snapshot("concurrent-refresh-user", {
      refreshToken: "same-refresh-token",
    }));
    const second = WebAuthSession.fromSnapshot(snapshot("concurrent-refresh-user", {
      refreshToken: "same-refresh-token",
    }));

    const firstRequest = first.requireAuth();
    const secondRequest = second.requireAuth();
    expect(refreshAuthTokens).toHaveBeenCalledTimes(1);

    resolveRefresh(refreshedTokens);
    const [firstAuth, secondAuth] = await Promise.all([firstRequest, secondRequest]);

    expect(firstAuth.tokens.accessToken).toBe("new-access");
    expect(secondAuth.tokens.accessToken).toBe("new-access");
  });
});
