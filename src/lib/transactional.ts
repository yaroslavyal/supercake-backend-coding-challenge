import db from "./db";
import { PoolClient, DatabaseError } from "pg";
import { DuplicateActionError } from "../errors/DuplicateActionError";

async function transactional<R>(
  callback: (client: PoolClient) => Promise<R>,
): Promise<R | never> {
  const client = await db.connect();
  let result: R;

  try {
    await client.query("BEGIN");
    result = await callback(client);
    await client.query("COMMIT");
  } catch (err: unknown) {
    await client.query("ROLLBACK");

    if ((err as DatabaseError)?.code === "22P02") {
      throw new DuplicateActionError();
    }

    throw err;
  } finally {
    client.release();
  }

  return result;
}

export { transactional };
