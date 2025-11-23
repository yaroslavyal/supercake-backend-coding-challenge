import express from "express";
import authenticate from "../lib/authenticate";
import db from "../lib/db";
import { Payout, UserBalance } from "../types";
import { toBalance, toPayout } from "../lib/typeMapper";
import InsufficientFundsError from "../errors/InsufficientFundsError";

const routes = express();

routes.post("/users/@me/payouts", authenticate(), async (req, res) => {
  try {
    const tokens: number = req.body.tokens;
    const amountReceived = tokens; // assuming, tokens exchange rate is 1:1
    const idempotencyKey: string = req.body.idempotencyKey;

    await db.query("BEGIN");
    const balance = await db
      .query<UserBalance>(
        "SELECT * FROM balances WHERE user_id = $1 FOR UPDATE NOWAIT",
        [req.user.id],
      )
      .then((result) =>
        result.rows[0] ? toBalance(result.rows[0]) : undefined,
      );

    if (!balance || balance.tokensReceived < tokens) {
      throw new InsufficientFundsError();
    }

    await db
      .query<UserBalance>(
        "UPDATE balances set tokens_received = tokens_received - $2 WHERE user_id = $1 RETURNING *",
        [req.user.id, tokens],
      )
      .then((result) => toBalance(result.rows[0]));

    const payout = await db
      .query<Payout>(
        "INSERT INTO payout_history (idempotency_key, user_id, amount_received, tokens_exchanged) VALUES ($1, $2, $3, $4) RETURNING *",
        [idempotencyKey, req.user.id, amountReceived, tokens],
      )
      .then((result) => toPayout(result.rows[0]));

    await db.query("COMMIT");

    return res.status(200).json({
      payout: {
        id: payout.id,
        userId: payout.userId,
        amountReceived: payout.amountReceived,
        createdAt: payout.createdAt,
        tokensExchanged: payout.tokensExchanged,
      },
    });
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
});

export default routes;
