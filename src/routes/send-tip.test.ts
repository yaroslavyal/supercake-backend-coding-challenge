import httpTest from "../testing/httpTest";
import request from "../testing/request";
import expectAuthenticationFailed from "../testing/expectAuthenticationFailed";
import expectNotFound from "../testing/expectNotFound";
import testData from "../testing/testData";
import expect from "expect";
import db from "../lib/db";
import { Tip, UserBalance } from "../types";
import { toBalance, toTip } from "../lib/typeMapper";

describe("POST /users/:userId/tips", () => {
  httpTest.setup();

  it("responds with 401 AuthenticationFailedError if authorization header is missing", async () => {
    await expectAuthenticationFailed(request.post("/users/1/tips"));
  });

  it("responds with 404 NotFoundError if user does not exist", async () => {
    const user = await testData.user();
    await expectNotFound(
      "Recipient",
      request
        .post("/users/d6f7db42-f164-4e2f-8365-419869ef2e14/tips")
        .set("Authorization", user.id)
        .send({ tokens: 10, idempotencyKey: "test-idempotency-key" }),
    );
  });

  it("responds with 400 if the payload is invalid", async () => {
    const user = await testData.user();
    const response = await request
      .post("/users/d6f7db42-f164-4e2f-8365-419869ef2e1/tips")
      .set("Authorization", user.id)
      .send({ tokens: -10, idempotencyKey: "" });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "ValidationError",
      message: "Request input is invalid",
      issues: [
        {
          path: ["body", "tokens"],
          message: "Too small: expected number to be >0",
        },
        {
          path: ["body", "idempotencyKey"],
          message: "Too small: expected string to have >=1 characters",
        },
        { path: ["params", "userId"], message: "Invalid UUID" },
      ],
    });
  });

  it("responds with 200 { tip }", async () => {
    const sender = await testData.user();
    await testData.balance({
      userId: sender.id,
      tokensPurchased: 100,
    });

    const recipient = await testData.user();
    const tokens = 50;
    const idempotencyKey = "idempotency-key-1";

    const response = await request
      .post(`/users/${recipient.id}/tips`)
      .send({ tokens, idempotencyKey })
      .set("Authorization", sender.id)
      .set("Accept", "application/json");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      tip: {
        id: expect.any(String),
        senderId: sender.id,
        recipientId: recipient.id,
        tokensSent: tokens,
        createdAt: expect.any(String),
      },
    });
  });

  it("records the tip to the database, increases the recipient's tokensReceived balance and decreases the authenticated user's tokensPurchased balance", async () => {
    const sender = await testData.user();

    const senderBalance = await testData.balance({
      userId: sender.id,
      tokensPurchased: 100,
    });
    const recipient = await testData.user();

    const recipientBalance = await testData.balance({
      userId: recipient.id,
      tokensPurchased: 10,
      tokensReceived: 20,
    });
    const tokens = 50;
    const idempotencyKey = "idempotency-key-2";

    await request
      .post(`/users/${recipient.id}/tips`)
      .send({ tokens, idempotencyKey })
      .set("Authorization", sender.id)
      .set("Accept", "application/json");

    const newSenderBalance = await db
      .query<UserBalance>("SELECT * FROM balances WHERE user_id = $1", [
        sender.id,
      ])
      .then((result) => toBalance(result.rows[0]));

    expect(newSenderBalance).toEqual({
      userId: sender.id,
      tokensPurchased: senderBalance.tokensPurchased - tokens,
      tokensReceived: senderBalance.tokensReceived,
    });

    const newRecipientBalance = await db
      .query<UserBalance>("SELECT * FROM balances WHERE user_id = $1", [
        recipient.id,
      ])
      .then((result) => toBalance(result.rows[0]));

    expect(newRecipientBalance).toEqual({
      userId: recipient.id,
      tokensPurchased: recipientBalance.tokensPurchased,
      tokensReceived: recipientBalance.tokensReceived + tokens,
    });

    const tip = await db
      .query<Tip>("SELECT * FROM tip_history WHERE idempotency_key = $1", [
        idempotencyKey,
      ])
      .then((result) => toTip(result.rows[0]));

    expect(tip).toEqual({
      tokensSent: tokens,
      createdAt: expect.any(Date),
      id: expect.any(String),
      idempotencyKey,
      recipientId: recipient.id,
      senderId: sender.id,
    });
  });
});
