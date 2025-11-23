import httpTest from "../testing/httpTest";
import expectAuthenticationFailed from "../testing/expectAuthenticationFailed";
import request from "../testing/request";
import testData from "../testing/testData";
import expect from "expect";
import { toBalance } from "../lib/typeMapper";
import { UserBalance } from "../types";
import db from "../lib/db";
import expectInsufficientFunds from "../testing/expectInsufficientFunds";

describe("POST /users/@me/payouts", () => {
  httpTest.setup();

  it("responds with 401 AuthenticationFailedError if authorization header is missing", async () => {
    await expectAuthenticationFailed(request.post("/users/@me/payouts"));
  });

  it("responds with 200 { payout }", async () => {
    const user = await testData.user();
    await testData.balance({
      userId: user.id,
      tokensReceived: 100,
    });
    const tokens = 10;
    const idempotencyKey = "idempotency-key-1";

    const response = await request
      .post(`/users/@me/payouts`)
      .send({ tokens, idempotencyKey })
      .set("Authorization", user.id)
      .set("Accept", "application/json");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      payout: {
        id: expect.any(String),
        userId: user.id,
        amountReceived: tokens,
        createdAt: expect.any(String),
        tokensExchanged: tokens,
      },
    });
  });

  it("records the payout to the database and decreases the user's tokensReceived balance", async () => {
    const user = await testData.user();
    const balance = await testData.balance({
      userId: user.id,
      tokensReceived: 100,
    });
    const tokens = 10;
    const idempotencyKey = "idempotency-key-2";

    await request
      .post(`/users/@me/payouts`)
      .send({ tokens, idempotencyKey })
      .set("Authorization", user.id)
      .set("Accept", "application/json");

    const updatedBalance = await db
      .query<UserBalance>("SELECT * FROM balances WHERE user_id = $1", [
        user.id,
      ])
      .then((result) => toBalance(result.rows[0]));

    expect(updatedBalance).toEqual({
      userId: user.id,
      tokensPurchased: balance.tokensPurchased,
      tokensReceived: balance.tokensReceived - tokens,
    });
  });

  it("responds with 409 InsufficientFundsError if user has insufficient tokensReceived balance", async () => {
    const user = await testData.user();
    await testData.balance({ userId: user.id, tokensReceived: 10 });
    const tokens = 100;
    const idempotencyKey = "idempotency-key-3";

    await expectInsufficientFunds(
      request
        .post(`/users/@me/payouts`)
        .send({ tokens, idempotencyKey })
        .set("Authorization", user.id)
        .set("Accept", "application/json"),
    );
  });

  it("can safely handle concurrent payout requests without allowing the user to overdraw their tokensReceived balance", async () => {
    const user = await testData.user();
    await testData.balance({ userId: user.id, tokensReceived: 100 });
    const tokens = 100;
    const idempotencyKey1 = "idempotency-key-4";
    const idempotencyKey2 = "idempotency-key-5";

    const responses = await Promise.all([
      request
        .post(`/users/@me/payouts`)
        .send({ tokens, idempotencyKey: idempotencyKey1 })
        .set("Authorization", user.id)
        .set("Accept", "application/json"),
      request
        .post(`/users/@me/payouts`)
        .send({ tokens, idempotencyKey: idempotencyKey2 })
        .set("Authorization", user.id)
        .set("Accept", "application/json"),
    ]);

    expect(true).toBeTruthy();
    expect(responses.some((res) => res.status === 200)).toBe(true);
    expect(
      responses.some(
        (res) =>
          res.body?.error === "ResourceLockedError" ||
          res.body?.error === "InsufficientFundsError",
      ),
    ).toBe(true);
  });
});
