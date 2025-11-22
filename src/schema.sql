CREATE TABLE
    IF NOT EXISTS users
(
    id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL
);

CREATE TABLE
    IF NOT EXISTS balances
(
    user_id          UUID PRIMARY KEY REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION,
    tokens_received  float NOT NULL,
    tokens_purchased float NOT NULL
);

CREATE TABLE
    IF NOT EXISTS purchase_history
(
    id               UUID PRIMARY KEY      DEFAULT gen_random_uuid(),
    idempotency_key  VARCHAR(256) NOT NULL UNIQUE,
    user_id          UUID REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION,
    amount_paid      float        NOT NULL,
    tokens_purchased float        NOT NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX purchase_history_user_id_index ON purchase_history (user_id);

CREATE TABLE
    IF NOT EXISTS tip_history
(
    id              UUID PRIMARY KEY      DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(256) NOT NULL UNIQUE,
    sender_id       UUID REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION,
    recipient_id    UUID REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION,
    tokens_sent     float        NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX tip_history_sender_id_index ON tip_history (sender_id);
CREATE INDEX tip_history_recipient_id_index ON tip_history (recipient_id);


CREATE TABLE
    IF NOT EXISTS payout_history
(
    id               UUID PRIMARY KEY      DEFAULT gen_random_uuid(),
    idempotency_key  VARCHAR(256) NOT NULL UNIQUE,
    user_id          UUID REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION,
    amount_received  float        NOT NULL,
    tokens_exchanged float        NOT NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX payout_history_user_id_index ON payout_history (user_id);