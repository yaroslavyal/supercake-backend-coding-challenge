import httpTest from "../testing/httpTest";
import expectAuthenticationFailed from "../testing/expectAuthenticationFailed";
import request from "../testing/request";
import testData from "../testing/testData";
import expect from "expect";
import { Purchase, UserBalance } from "../types";
import db from "../lib/db";
import { toBalance, toPurchase } from "../lib/typeMapper";

describe("POST /users/@me/funds", () => {
  httpTest.setup();

  it("responds with 401 AuthenticationFailedError if authorization header is missing", async () => {
    await expectAuthenticationFailed(request.post("/users/@me/funds"));
  });

  it.only("responds with 200 { user }, including the user's updated balance", async () => {
    const user = await testData.user();
    const amount = 100;
    const idempotencyKey = "idempotency-key-1";

    const response = await request
      .post(`/users/@me/funds`)
      .send({ amount, idempotencyKey })
      .set("Authorization", user.id)
      .set("Accept", "application/json");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: user.id,
        name: user.name,
        balance: { tokensPurchased: amount, tokensReceived: 0 },
      },
    });
  });

  it("records the purchase to the database and updates the user's tokensPurchased balance", async () => {
    const user = await testData.user();
    const balance = await testData.balance({
      userId: user.id,
      tokensPurchased: 50,
      tokensReceived: 20,
    });

    const amount = 100;
    const idempotencyKey = "idempotency-key-2";

    await request
      .post(`/users/@me/funds`)
      .send({ amount, idempotencyKey })
      .set("Authorization", balance.userId)
      .set("Accept", "application/json");

    const updatedBalance = await db
      .query<UserBalance>("SELECT * FROM balances WHERE user_id = $1", [
        user.id,
      ])
      .then((result) => toBalance(result.rows[0]));

    expect(updatedBalance).toEqual({
      userId: user.id,
      tokensPurchased: balance.tokensPurchased + amount,
      tokensReceived: balance.tokensReceived,
    });

    const purchase = await db
      .query<Purchase>(
        "SELECT * FROM purchase_history WHERE idempotency_key = $1",
        [idempotencyKey],
      )
      .then((result) => toPurchase(result.rows[0]));

    expect(purchase).toEqual({
      amountPaid: amount,
      createdAt: expect.any(Date),
      id: expect.any(String),
      idempotencyKey: idempotencyKey,
      tokensPurchased: amount,
      userId: user.id,
    });
  });
});
