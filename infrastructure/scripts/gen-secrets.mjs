#!/usr/bin/env node
// Generates strong random secrets for .env (dev) or for loading into a secrets manager (prod).
import { randomBytes } from 'node:crypto';
const b64 = (n) => randomBytes(n).toString('base64');
const hex = (n) => randomBytes(n).toString('hex');
console.log(`SESSION_SECRET=${hex(32)}\nBLIND_INDEX_KEY=${hex(32)}\nWEBHOOK_SECRET=${hex(24)}\nLOCAL_KMS_MASTER_KEY=${b64(32)}   # DEV ONLY — production uses a managed KMS/HSM`);
