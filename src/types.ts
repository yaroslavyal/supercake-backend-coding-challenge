export type User = {
  id: string;
  name: string;
};

export type UserBalance = {
  userId: string;
  tokensReceived: number;
  tokensPurchased: number;
};

export type Purchase = {
  id: string;
  userId: string;
  idempotencyKey: string;
  amountPaid: number;
  tokensPurchased: number;
  createdAt: Date;
};

export type Tip = {
  id: string;
  idempotencyKey: string;
  senderId: string;
  recipientId: string;
  tokensSent: number;
  createdAt: Date;
};

export type Payout = {
  amountReceived: number;
  tokensExchanged: number;
  createdAt: string;
  id: string;
  idempotencyKey: string;
  userId: string;
};
