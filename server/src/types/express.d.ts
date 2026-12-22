import type { AdminRecord } from '../store/types.js';

declare global {
  namespace Express {
    interface Request {
      admin?: AdminRecord;
    }
  }
}

export {};
