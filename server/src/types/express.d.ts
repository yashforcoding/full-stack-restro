import type { AdminRecord, CustomerRecord } from '../store/types.js';

declare global {
  namespace Express {
    interface Request {
      admin?: AdminRecord;
      customer?: CustomerRecord;
    }
  }
}

export {};
