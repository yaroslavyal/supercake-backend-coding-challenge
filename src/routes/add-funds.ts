import express from "express";
import authenticate from "../lib/authenticate";
import db from "../lib/db";
import { Purchase, UserBalance } from "../types";
import { toBalance } from "../lib/typeMapper";

const routes = express();

routes.post(
  "/users/@me/funds",
  authenticate({ authenticationRequired: true }),
  async (req, res) => {
    try {
      const amount: number = req.body.amount;
      const tokensPurchased = amount; // assuming, tokens exchange rate is 1:1
      const idempotencyKey: string = req.body.idempotencyKey;

      await db.query("BEGIN");
      let balance = await db
        .query<UserBalance>(
          "SELECT * FROM balances WHERE user_id = $1 FOR UPDATE NOWAIT",
          [req.user.id],
        )
        .then((result) =>
          result.rows[0] ? toBalance(result.rows[0]) : undefined,
        );

      if (!balance) {
        balance = await db
          .query<UserBalance>(
            "INSERT INTO balances (user_id, tokens_purchased, tokens_received) VALUES ($1, $2, $3) RETURNING *",
            [req.user.id, tokensPurchased, 0],
          )
          .then((result) => toBalance(result.rows[0]));
      } else {
        balance = await db
          .query<UserBalance>(
            "UPDATE balances set tokens_purchased = tokens_purchased + $2 WHERE user_id = $1 RETURNING *",
            [req.user.id, tokensPurchased],
          )
          .then((result) => toBalance(result.rows[0]));
      }

      await db.query<Purchase>(
        "INSERT INTO purchase_history (idempotency_key, user_id, amount_paid, tokens_purchased) VALUES ($1, $2, $3, $4)",
        [idempotencyKey, req.user.id, amount, tokensPurchased],
      );

      await db.query("COMMIT");

      return res.status(200).json({
        user: {
          id: req.user.id,
          name: req.user.name,
          balance: {
            tokensPurchased: balance!.tokensPurchased,
            tokensReceived: balance!.tokensReceived,
          },
        },
      });
    } catch (e) {
      await db.query("ROLLBACK");
      throw e;
    }
  },
);

export default routes;
