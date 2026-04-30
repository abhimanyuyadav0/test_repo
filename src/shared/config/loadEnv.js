/**
 * Load env files: .env (shared) then .env.development or .env.production by NODE_ENV.
 * Must be the first import in index.js.
 * - npm run dev  → NODE_ENV=development → .env then .env.development
 * - npm start    → NODE_ENV=production  → .env then .env.production
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../../../');

// 1) Load base .env (shared defaults)
dotenv.config({ path: path.join(root, '.env') });

// 2) Load env-specific file: .env.development or .env.production
const nodeEnv = process.env.NODE_ENV || 'development';
const envFile = `.env.${nodeEnv}`;
dotenv.config({ path: path.join(root, envFile) });
