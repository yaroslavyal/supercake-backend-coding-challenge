import { randomUUID } from "crypto";
import { User, UserBalance } from "../types";
import db from "../lib/db";
import { toBalance } from "../lib/typeMapper";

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
};

export default testData;
