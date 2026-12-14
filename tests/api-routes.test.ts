import { describe, expect, it, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as trustlineGet } from "@/app/api/stellar/trustline/route";
import { GET as verifyTxGet } from "@/app/api/stellar/verify-tx/route";
import { POST as projectsPost } from "@/app/api/projects/route";

describe("API Route Handlers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/health returns service readiness booleans without leaking secrets", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ok");
    expect(typeof json.checks.trustlessWorkConfigured).toBe("boolean");
    expect(typeof json.checks.supabaseConfigured).toBe("boolean");
    expect(json.checks.network).toBe("testnet");
    expect(JSON.stringify(json)).not.toContain("TRUSTLESS_WORK_API_KEY");
  });

  it("GET /api/stellar/trustline validates Stellar public key and asset", async () => {
    const badAddr = await trustlineGet(
      new NextRequest("http://localhost:3000/api/stellar/trustline?address=invalid&asset=USDC")
    );
    expect(badAddr.status).toBe(400);

    const badAsset = await trustlineGet(
      new NextRequest(
        "http://localhost:3000/api/stellar/trustline?address=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5&asset=FAKE"
      )
    );
    expect(badAsset.status).toBe(400);
  });

  it("GET /api/stellar/verify-tx validates 64-char hex tx hash", async () => {
    const badHash = await verifyTxGet(
      new NextRequest("http://localhost:3000/api/stellar/verify-tx?hash=not-a-hash")
    );
    expect(badHash.status).toBe(400);
  });

  it("POST /api/projects fails closed when Supabase is unconfigured or user unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/projects", {
      method: "POST",
      body: JSON.stringify({ name: "Test" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await projectsPost(req);
    expect([401, 503]).toContain(res.status);
    const json = await res.json();
    expect(json.ok).toBe(false);
  });
});
