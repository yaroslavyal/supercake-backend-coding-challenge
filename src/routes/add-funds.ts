import express from "express";
import authenticate from "../lib/authenticate";
import { Purchase, UserBalance } from "../types";
import { toBalance } from "../lib/typeMapper";
import { transactional } from "../lib/transactional";
import { z } from "zod";
import { validateReq } from "../lib/validateReq";

const routes = express();

const reqSchema = z.object({
  body: z.object({
    amount: z.number().positive(),
    idempotencyKey: z.string().min(1),
  }),
});

/**
 * @openapi
 * /users/@me/funds:
 *   post:
 *    requestBody:
 *      required: true
 *      content:
 *        application/json:
 *          schema:
 *            type: object
 *            properties:
 *              amount:
 *                type: number
 *                description: Amount of tokens to purchase.
 *              idempotencyKey:
 *                type: string
 *                description: Idempotency key to ensure idempotency of the request. Must be unique for each purchase
 *    tags:
 *      - Balance
 *    summary: Purchase tokens
 *    responses:
 *      200:
 *        description: Successful response
 */
routes.post(
  "/users/@me/funds",
  authenticate({ authenticationRequired: true }),
  validateReq(reqSchema),
  async (req, res) =>
    await transactional(async (client) => {
      const amount: number = req.body.amount;
      const tokensPurchased = amount; // assuming, tokens exchange rate is 1:1
      const idempotencyKey: string = req.body.idempotencyKey;

      let balance = await client
        .query<UserBalance>(
          "SELECT * FROM balances WHERE user_id = $1 FOR UPDATE NOWAIT",
          [req.user.id],
        )
        .then((result) =>
          result.rows[0] ? toBalance(result.rows[0]) : undefined,
        );

      if (!balance) {
        balance = await client
          .query<UserBalance>(
            "INSERT INTO balances (user_id, tokens_purchased, tokens_received) VALUES ($1, $2, $3) RETURNING *",
            [req.user.id, tokensPurchased, 0],
          )
          .then((result) => toBalance(result.rows[0]));
      } else {
        balance = await client
          .query<UserBalance>(
            "UPDATE balances set tokens_purchased = tokens_purchased + $2 WHERE user_id = $1 RETURNING *",
            [req.user.id, tokensPurchased],
          )
          .then((result) => toBalance(result.rows[0]));
      }

      await client.query<Purchase>(
        "INSERT INTO purchase_history (idempotency_key, user_id, amount_paid, tokens_purchased) VALUES ($1, $2, $3, $4)",
        [idempotencyKey, req.user.id, amount, tokensPurchased],
      );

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
    }),
);

export default routes;
