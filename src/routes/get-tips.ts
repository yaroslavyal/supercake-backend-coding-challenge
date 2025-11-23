import express from "express";
import authenticate from "../lib/authenticate";
import db from "../lib/db";
import { Tip } from "../types";
import { toTip } from "../lib/typeMapper";

const routes = express();

routes.post(
  "/tips",
  authenticate({ authenticationRequired: false }),
  async (req, res) => {
    const { senderId, recipientId } = req.query;
    const whereConditions = [];
    const values = [];

    let idx = 1;

    if (senderId) {
      whereConditions.push(`sender_id = $${idx++}`);
      values.push(senderId);
    }

    if (recipientId) {
      whereConditions.push(`recipient_id = $${idx++}`);
      values.push(recipientId);
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(" AND ")}`
        : " ";

    const tips = await db
      .query<Tip>(
        `SELECT * FROM tip_history ${whereClause} ORDER BY created_at DESC`,
        values,
      )
      .then((result) => result.rows.map(toTip));

    return res.status(200).json({ tips });
  },
);

export default routes;
