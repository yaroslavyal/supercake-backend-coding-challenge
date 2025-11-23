import { Payout, Purchase, Tip, UserBalance } from "../types";

export function toBalance(row: any): UserBalance {
  return {
    tokensPurchased: row?.tokens_purchased,
    tokensReceived: row?.tokens_received,
    userId: row?.user_id,
  };
}

export function toPurchase(row: any): Purchase {
  return {
    amountPaid: row.amount_paid,
    createdAt: row.created_at,
    id: row.id,
    idempotencyKey: row.idempotency_key,
    tokensPurchased: row.tokens_purchased,
    userId: row.user_id,
  };
}

export function toTip(row: any): Tip {
  return {
    tokensSent: row.tokens_sent,
    createdAt: row.created_at,
    id: row.id,
    idempotencyKey: row.idempotency_key,
    recipientId: row.recipient_id,
    senderId: row.sender_id,
  };
}

export function toPayout(row: any): Payout {
  return {
    amountReceived: row.amount_received,
    tokensExchanged: row.tokens_exchanged,
    createdAt: row.created_at,
    id: row.id,
    idempotencyKey: row.idempotency_key,
    userId: row.user_id,
  };
}
