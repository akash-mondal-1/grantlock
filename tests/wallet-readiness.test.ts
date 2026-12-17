import { describe, expect, it, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  Account,
  Asset,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { buildChangeTrustUnsignedXdr, checkAccountTrustline } from "@/lib/stellar/horizon";
import { POST as preparePost } from "@/app/api/stellar/change-trust/prepare/route";
import { POST as submitPost } from "@/app/api/stellar/change-trust/submit/route";

const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

describe("Stellar ChangeTrust builder & Horizon readiness", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds a genuine Stellar Testnet ChangeTrust XDR for USDC", async () => {
    const kp = Keypair.random();

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            account_id: kp.publicKey(),
            sequence: "100",
            subentry_count: 0,
            balances: [{ asset_type: "native", balance: "10000.0000000" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ fee_charged: { mode: "1000" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    const built = await buildChangeTrustUnsignedXdr({
      accountAddress: kp.publicKey(),
      assetCode: "USDC",
      assetIssuer: USDC_ISSUER,
    });

    const parsed = TransactionBuilder.fromXDR(built.unsignedXdr, Networks.TESTNET);
    expect(parsed.operations).toHaveLength(1);
    const op = parsed.operations[0] as Operation.ChangeTrust;
    expect(op.type).toBe("changeTrust");
    expect((op.line as Asset).code).toBe("USDC");
    expect((op.line as Asset).issuer).toBe(USDC_ISSUER);
    expect(built.txHashPreview).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects ChangeTrust build on unfunded account, insufficient XLM reserve, or already enabled trustline", async () => {
    const kp = Keypair.random();

    // 1. 404 unfunded
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("Not found", { status: 404 }));
    await expect(
      buildChangeTrustUnsignedXdr({
        accountAddress: kp.publicKey(),
        assetCode: "USDC",
        assetIssuer: USDC_ISSUER,
      })
    ).rejects.toMatchObject({ code: "ACCOUNT_NOT_FUNDED" });

    // 2. Insufficient XLM reserve (1.0 XLM with 0 subentries cannot afford 1.5 XLM reserve + fee)
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          account_id: kp.publicKey(),
          sequence: "100",
          subentry_count: 0,
          balances: [{ asset_type: "native", balance: "1.0000000" }],
        }),
        { status: 200 }
      )
    );
    await expect(
      buildChangeTrustUnsignedXdr({
        accountAddress: kp.publicKey(),
        assetCode: "USDC",
        assetIssuer: USDC_ISSUER,
      })
    ).rejects.toMatchObject({ code: "INSUFFICIENT_XLM_RESERVE" });

    // 3. Trustline already enabled
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          account_id: kp.publicKey(),
          sequence: "100",
          subentry_count: 1,
          balances: [
            { asset_type: "native", balance: "10000.0000000" },
            { asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: USDC_ISSUER, balance: "50.0000000" },
          ],
        }),
        { status: 200 }
      )
    );
    await expect(
      buildChangeTrustUnsignedXdr({
        accountAddress: kp.publicKey(),
        assetCode: "USDC",
        assetIssuer: USDC_ISSUER,
      })
    ).rejects.toMatchObject({ code: "TRUSTLINE_ALREADY_ENABLED" });
  });

  it("reports reserve and trustline status accurately in checkAccountTrustline", async () => {
    const kp = Keypair.random();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          subentry_count: 1,
          balances: [
            { asset_type: "native", balance: "9999.5000000" },
            {
              asset_type: "credit_alphanum4",
              asset_code: "USDC",
              asset_issuer: USDC_ISSUER,
              balance: "25.0000000",
            },
          ],
        }),
        { status: 200 }
      )
    );

    const status = await checkAccountTrustline(kp.publicKey(), "USDC", USDC_ISSUER);
    expect(status.accountExists).toBe(true);
    expect(status.hasTrustline).toBe(true);
    expect(status.assetBalance).toBe("25.0000000");
    expect(status.hasEnoughXlmForTrustline).toBe(true);
  });
});

describe("ChangeTrust API route validation & duplicate prevention", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates address in /api/stellar/change-trust/prepare", async () => {
    const bad = await preparePost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: "BADKEY", assetCode: "USDC" }),
      })
    );
    expect(bad.status).toBe(400);
  });

  it("rejects unsigned XDR, signer mismatch, and duplicate submissions in /api/stellar/change-trust/submit", async () => {
    const kp = Keypair.random();
    const other = Keypair.random();

    const buildTx = (signer: Keypair, sign: boolean) => {
      const acc = new Account(signer.publicKey(), "100");
      const tx = new TransactionBuilder(acc, {
        fee: "1000",
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(Operation.changeTrust({ asset: new Asset("USDC", USDC_ISSUER) }))
        .setTimeout(180)
        .build();
      if (sign) tx.sign(signer);
      return tx.toXDR();
    };

    // 1. Unsigned
    const unsignedRes = await submitPost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr: buildTx(kp, false),
          expectedAddress: kp.publicKey(),
          assetCode: "USDC",
        }),
      })
    );
    expect(unsignedRes.status).toBe(400);
    expect((await unsignedRes.json()).error.code).toBe("UNSIGNED_XDR");

    // 2. Signer mismatch
    const mismatchRes = await submitPost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr: buildTx(other, true),
          expectedAddress: kp.publicKey(),
          assetCode: "USDC",
        }),
      })
    );
    expect(mismatchRes.status).toBe(403);
    expect((await mismatchRes.json()).error.code).toBe("SIGNER_MISMATCH");

    // 2b. Wrong operation type (Payment instead of ChangeTrust) rejected as INTENT_MISMATCH
    const paymentAcc = new Account(kp.publicKey(), "100");
    const wrongOpTx = new TransactionBuilder(paymentAcc, {
      fee: "1000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: other.publicKey(),
          asset: Asset.native(),
          amount: "1",
        })
      )
      .setTimeout(180)
      .build();
    wrongOpTx.sign(kp);
    const wrongOpRes = await submitPost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr: wrongOpTx.toXDR(),
          expectedAddress: kp.publicKey(),
          assetCode: "USDC",
        }),
      })
    );
    expect(wrongOpRes.status).toBe(400);
    expect((await wrongOpRes.json()).error.code).toBe("INTENT_MISMATCH");

    // 2c. ChangeTrust for wrong/spoofed issuer rejected as INTENT_MISMATCH
    const spoofedIssuer = Keypair.random().publicKey();
    const spoofAcc = new Account(kp.publicKey(), "100");
    const spoofTrustTx = new TransactionBuilder(spoofAcc, {
      fee: "1000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(Operation.changeTrust({ asset: new Asset("USDC", spoofedIssuer) }))
      .setTimeout(180)
      .build();
    spoofTrustTx.sign(kp);
    const spoofRes = await submitPost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr: spoofTrustTx.toXDR(),
          expectedAddress: kp.publicKey(),
          assetCode: "USDC",
        }),
      })
    );
    expect(spoofRes.status).toBe(400);
    expect((await spoofRes.json()).error.code).toBe("INTENT_MISMATCH");

    // 3. Successful submit + independent verification + duplicate block
    const signedXdr = buildTx(kp, true);
    const txHash = Buffer.from(
      TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET).hash()
    ).toString("hex");

    vi.spyOn(globalThis, "fetch")
      // POST Horizon /transactions
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ hash: txHash, successful: true, ledger: 512345 }), {
          status: 200,
        })
      )
      // GET Horizon /transactions/{hash}
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ successful: true, ledger: 512345 }), { status: 200 })
      )
      // GET Horizon /accounts/{kp}
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            subentry_count: 1,
            balances: [
              { asset_type: "native", balance: "9999.9999000" },
              {
                asset_type: "credit_alphanum4",
                asset_code: "USDC",
                asset_issuer: USDC_ISSUER,
                balance: "0.0000000",
              },
            ],
          }),
          { status: 200 }
        )
      );

    const okRes = await submitPost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr,
          expectedAddress: kp.publicKey(),
          assetCode: "USDC",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.data.txHash).toBe(txHash);
    expect(okJson.data.trustlineStatus.hasTrustline).toBe(true);

    // Replay same signedXdr -> blocked with 409 DUPLICATE_SUBMISSION
    const dupRes = await submitPost(
      new NextRequest("http://localhost:3000/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr,
          expectedAddress: kp.publicKey(),
          assetCode: "USDC",
        }),
      })
    );
    expect(dupRes.status).toBe(409);
    expect((await dupRes.json()).error.code).toBe("DUPLICATE_SUBMISSION");
  });
});
