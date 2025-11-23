import express from "express";
import authenticate from "../lib/authenticate";
import { Tip, User, UserBalance } from "../types";
import { toBalance, toTip } from "../lib/typeMapper";
import NotFoundError from "../errors/NotFoundError";
import InsufficientFundsError from "../errors/InsufficientFundsError";
import { transactional } from "../lib/transactional";
import { z } from "zod";
import { validateReq } from "../lib/validateReq";
import ValidationError from "../errors/ValidationError";

const routes = express();

const reqSchema = z.object({
  body: z.object({
    tokens: z.number().positive(),
    idempotencyKey: z.string().min(1),
  }),
  params: z.object({
    userId: z.uuid(),
  }),
});

/**
 * @openapi
 * /users/:userId/tips:
 *   parameters:
 *    - in: path
 *      name: userId
 *      type: string
 *      required: true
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
 *     summary: Send tips
 *     responses:
 *       200:
 *         description: Successful response
 */
routes.post(
  "/users/:userId/tips",
  authenticate(),
  validateReq(reqSchema),
  async (req, res) =>
    await transactional(async (client) => {
      const tokens: number = req.body.tokens;
      const idempotencyKey: string = req.body.idempotencyKey;
      const senderId: string = req.user.id;
      const recipientId: string = req.params.userId;

      if (senderId === recipientId) {
        throw new ValidationError("Cannot send a tip to yourself");
      }

      const recipient = await client
        .query<User>("SELECT * FROM users WHERE id = $1", [recipientId])
        .then((result) => result.rows[0]);

      if (!recipient) {
        throw new NotFoundError("Recipient");
      }

      const senderBalance = await client
        .query<UserBalance>(
          "SELECT * FROM balances WHERE user_id = $1 FOR UPDATE NOWAIT",
          [senderId],
        )
        .then((result) =>
          result.rows[0] ? toBalance(result.rows[0]) : undefined,
        )
        .catch((err) => {
          console.log(err);
          throw err;
        });

      if (!senderBalance || senderBalance.tokensPurchased < tokens) {
        throw new InsufficientFundsError();
      }

      await client
        .query<UserBalance>(
          "UPDATE balances set tokens_purchased = tokens_purchased - $2 WHERE user_id = $1 RETURNING *",
          [senderId, tokens],
        )
        .then((result) => toBalance(result.rows[0]));

      const recipientBalance = await client
        .query<UserBalance>(
          "SELECT * FROM balances WHERE user_id = $1 FOR UPDATE NOWAIT",
          [recipientId],
        )
        .then((result) =>
          result.rows[0] ? toBalance(result.rows[0]) : undefined,
        );

      if (!recipientBalance) {
        await client
          .query<UserBalance>(
            "INSERT INTO balances (user_id, tokens_purchased, tokens_received) VALUES ($1, $2, $3) RETURNING *",
            [recipientId, 0, tokens],
          )
          .then((result) => toBalance(result.rows[0]));
      } else {
        await client
          .query<UserBalance>(
            "UPDATE balances set tokens_received = tokens_received + $2 WHERE user_id = $1 RETURNING *",
            [recipientId, tokens],
          )
          .then((result) => toBalance(result.rows[0]));
      }

      const tip = await client
        .query<Tip>(
          "INSERT INTO tip_history (idempotency_key, sender_id, recipient_id, tokens_sent) VALUES ($1, $2, $3, $4) RETURNING *",
          [idempotencyKey, senderId, recipientId, tokens],
        )
        .then((result) => toTip(result.rows[0]));

      return res.status(200).json({
        tip: {
          id: tip.id,
          senderId: tip.senderId,
          recipientId: tip.recipientId,
          tokensSent: tip.tokensSent,
          createdAt: tip.createdAt,
        },
      });
    }),
);

export default routes;
