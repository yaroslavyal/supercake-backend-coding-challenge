import express from "express";
import authenticate from "../lib/authenticate";
import { Payout, UserBalance } from "../types";
import { toBalance, toPayout } from "../lib/typeMapper";
import InsufficientFundsError from "../errors/InsufficientFundsError";
import { transactional } from "../lib/transactional";
import { DatabaseError } from "pg";
import { ResourceLockedError } from "../errors/ResourceLockedError";
import { z } from "zod";
import { validateReq } from "../lib/validateReq";

const routes = express();

const reqSchema = z.object({
  body: z.object({
    tokens: z.number().positive(),
    idempotencyKey: z.string().min(1),
  }),
});

/**
 * @openapi
 * /users/@me/payouts:
 *   post:
 *     requestBody:
 *      required: true
 *      content:
 *        application/json:
 *          schema:
 *            type: object
 *            properties:
 *              tokens:
 *                type: number
 *                description: Amount of tokens to payout.
 *              idempotencyKey:
 *                type: string
 *                description: Idempotency key to ensure idempotency of the request. Must be unique for each purchase
 *     tags:
 *       - Balance
 *     summary: Payout tokens
 *     responses:
 *       200:
 *         description: Successful response
 */
routes.post(
  "/users/@me/payouts",
  authenticate(),
  validateReq(reqSchema),
  async (req, res) =>
    await transactional(async (client) => {
      const tokens: number = +req.body.tokens;
      const amountReceived = tokens; // assuming, tokens exchange rate is 1:1
      const idempotencyKey: string = req.body.idempotencyKey;

      const balance = await client
        .query<UserBalance>(
          "SELECT * FROM balances WHERE user_id = $1 FOR UPDATE NOWAIT",
          [req.user.id],
        )
        .then((result) =>
          result.rows[0] ? toBalance(result.rows[0]) : undefined,
        )
        .catch((err) => {
          if ((err as DatabaseError)?.code === "55P03") {
            throw new ResourceLockedError("UserBalance");
          }
          throw err;
        });

      if (!balance || balance.tokensReceived < tokens) {
        throw new InsufficientFundsError();
      }

      await client.query<UserBalance>(
        "UPDATE balances set tokens_received = tokens_received - $2 WHERE user_id = $1 RETURNING *",
        [req.user.id, tokens],
      );

      const payout = await client
        .query<Payout>(
          "INSERT INTO payout_history (idempotency_key, user_id, amount_received, tokens_exchanged) VALUES ($1, $2, $3, $4) RETURNING *",
          [idempotencyKey, req.user.id, amountReceived, tokens],
        )
        .then((result) => toPayout(result.rows[0]));

      return res.status(200).json({
        payout: {
          id: payout.id,
          userId: payout.userId,
          amountReceived: payout.amountReceived,
          createdAt: payout.createdAt,
          tokensExchanged: payout.tokensExchanged,
        },
      });
    }),
);

export default routes;
