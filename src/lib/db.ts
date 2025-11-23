import { Pool } from "pg";
import env from "../env";

const db = new Pool({ connectionString: env.DB_URL });

export default db;
