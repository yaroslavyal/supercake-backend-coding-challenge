import { Client, Pool } from "pg";
import env from "../env";

// const db = new Client({ connectionString: env.DB_URL });
const db = new Pool({ connectionString: env.DB_URL });

export default db;
