import express from "express";
import db from "../lib/db";
import { User, UserBalance } from "../types";
import NotFoundError from "../errors/NotFoundError";
import authenticate from "../lib/authenticate";
import { toBalance } from "../lib/typeMapper";
import { z } from "zod";
import { validateReq } from "../lib/validateReq";

const routes = express();

const reqSchema = z.object({
  params: z.object({
    userId: z.uuid().or(z.literal("@me")),
  }),
});

/**
 * @openapi
 * /users/:userId:
 *   parameters:
 *    - in: path
 *      name: userId
 *      type: string
 *      required: true
 *   get:
 *     tags:
 *       - Users
 *     summary: Get user by userId
 *     responses:
 *       200:
 *         description: Successful response
 */
routes.get(
  "/users/:userId",
  authenticate({ authenticationRequired: false }),
  validateReq(reqSchema),
  async (req, res) => {
    const user =
      req.params.userId === "@me"
        ? req.user
        : await db
            .query<User>("SELECT * FROM users WHERE id = $1", [
              req.params.userId,
            ])
            .then((result) => result.rows[0])
            .catch((err) => {
              if (err.code === "22P02") {
                return null;
              }

              throw err;
            });

    if (!user) {
      throw new NotFoundError("User");
    }

    const balance: UserBalance | undefined = await db
      .query("SELECT * FROM balances WHERE user_id = $1", [user.id])
      .then((result) =>
        result.rows[0] ? toBalance(result.rows[0]) : undefined,
      );

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        balance: {
          tokensPurchased: balance?.tokensPurchased ?? 0,
          tokensReceived: balance?.tokensReceived ?? 0,
        },
      },
    });
  },
);

export default routes;
