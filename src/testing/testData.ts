import { randomUUID } from "crypto";
import { Tip, User, UserBalance } from "../types";
import db from "../lib/db";
import { toBalance, toTip } from "../lib/typeMapper";

const testData = {
  async user(overrides: Partial<User> = {}) {
    const id = randomUUID();

    const user: User = {
      id,
      name: `User ${id}`,
      ...overrides,
    };

    await db.query("INSERT INTO users (id, name) VALUES ($1, $2)", [
      user.id,
      user.name,
    ]);

    return user;
  },
  async balance(overrides: Partial<UserBalance> = {}) {
    let userId = overrides.userId;

    if (!userId) {
      userId = (await testData.user()).id;
    }

    const tokensPurchased = overrides.tokensPurchased ?? 0;
    const tokensReceived = overrides.tokensReceived ?? 0;

    const balanceRec = await db
      .query<UserBalance>(
        "INSERT INTO balances (user_id, tokens_purchased, tokens_received) VALUES ($1, $2, $3) RETURNING *",
        [userId, tokensPurchased, tokensReceived],
      )
      .then((result) => toBalance(result.rows[0]));

    return balanceRec;
  },
  async tip(overrides: Partial<Tip> = {}) {
    overrides.senderId = overrides.senderId ?? (await testData.user()).id;
    overrides.recipientId = overrides.recipientId ?? (await testData.user()).id;
    overrides.tokensSent = overrides.tokensSent ?? 1;
    overrides.idempotencyKey = overrides.idempotencyKey ?? randomUUID();

    const tip = await db
      .query(
        "INSERT INTO tip_history (idempotency_key, sender_id, recipient_id, tokens_sent) VALUES ($1, $2, $3, $4) RETURNING *",
        [
          overrides.idempotencyKey,
          overrides.senderId,
          overrides.recipientId,
          overrides.tokensSent,
        ],
      )
      .then((result) => toTip(result.rows[0]));

    return tip;
  },
};

export default testData;
