import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { Keypair, Networks, StrKey, TransactionBuilder, Asset, Operation } from "@stellar/stellar-sdk";
import { TrustlessWorkClient } from "@/lib/trustless-work/client";
import { TrustlessWorkError } from "@/lib/trustless-work/errors";
import { approveMilestoneSchema } from "@/lib/trustless-work/schemas";
import { computeTxHashFromXdr } from "@/lib/stellar/horizon";

describe("TrustlessWorkClient server guardrails", () => {
  const originalKey = process.env.TRUSTLESS_WORK_API_KEY;

  beforeEach(() => {
    delete process.env.TRUSTLESS_WORK_API_KEY;
  });

  afterEach(() => {
    if (originalKey !== undefined) {
      process.env.TRUSTLESS_WORK_API_KEY = originalKey;
    } else {
      delete process.env.TRUSTLESS_WORK_API_KEY;
    }
    vi.restoreAllMocks();
  });

  it("throws MISSING_API_KEY when TRUSTLESS_WORK_API_KEY is absent", () => {
    expect(() => new TrustlessWorkClient()).toThrowError(TrustlessWorkError);
    try {
      new TrustlessWorkClient();
    } catch (err) {
      expect((err as TrustlessWorkError).code).toBe("MISSING_API_KEY");
    }
  });

  it("sends x-api-key header to /deployer/multi-release and maps 401 cleanly", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "FAILED", message: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    const client = new TrustlessWorkClient("https://dev.api.trustlesswork.com", "test-secret");
    const kp = Keypair.random().publicKey();

    await expect(
      client.deployMultiRelease({
        signer: kp,
        engagementId: "GL-TEST-1",
        title: "Test Project",
        description: "Test escrow description",
        roles: {
          approver: kp,
          serviceProvider: kp,
          platformAddress: kp,
          releaseSigner: kp,
          disputeResolver: kp,
        },
        platformFee: 0,
        milestones: [{ description: "Milestone 1", amount: 10, receiver: kp }],
        trustline: {
          symbol: "USDC",
          address: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
        },
      })
    ).rejects.toMatchObject({ code: "INVALID_API_KEY" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://dev.api.trustlesswork.com/deployer/multi-release");
    expect((init?.headers as Record<string, string>)["x-api-key"]).toBe("test-secret");
  });

  it("computes deterministic 64-char hex transaction hash from Stellar Testnet XDR", () => {
    const kp = Keypair.random();
    const dummyAccount = {
      accountId: () => kp.publicKey(),
      sequenceNumber: () => "1",
      incrementSequenceNumber: () => {},
    };

    const tx = new TransactionBuilder(dummyAccount, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: Keypair.random().publicKey(),
          asset: Asset.native(),
          amount: "1",
        })
      )
      .setTimeout(30)
      .build();
    tx.sign(kp);

    const hash = computeTxHashFromXdr(tx.toXDR());
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).toBe(Buffer.from(tx.hash()).toString("hex"));
  });

  it("strips unsupported fields like newEvidence from approveMilestoneSchema per Swagger", () => {
    const contractId = StrKey.encodeContract(Buffer.alloc(32, 7));
    const approver = Keypair.random().publicKey();
    const parsed = approveMilestoneSchema.parse({
      contractId,
      milestoneIndex: "0",
      approver,
      newEvidence: "sha256:abc123",
    } as Record<string, unknown>);

    expect(parsed).toEqual({
      contractId,
      milestoneIndex: "0",
      approver,
    });
    expect("newEvidence" in parsed).toBe(false);
  });
});
