import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Collection, MongoClient } from 'mongodb';
import { loadConfig } from '../../config/config';

type AutosaveDoc = {
  sessionId: string; country?: string; bank?: string; page?: string;
  simulated: true; receivedAt: Date; events: unknown[];
};

/** One client for the process lifetime; connects lazily on first write.
 *  If MONGODB_URI isn't set, saves are skipped (logged once) rather than failing. */
@Injectable()
export class AutosaveService implements OnModuleDestroy {
  private readonly logger = new Logger(AutosaveService.name);
  private client: MongoClient | null = null;
  private collection: Promise<Collection<AutosaveDoc> | null> | null = null;
  private warned = false;

  private getCollection() {
    if (!this.collection) {
      const { MONGODB_URI } = loadConfig();
      if (!MONGODB_URI) {
        if (!this.warned) {
          this.logger.warn('MONGODB_URI is not set — bank-autosave data will not be stored.');
          this.warned = true;
        }
        this.collection = Promise.resolve(null);
      } else {
        this.client = new MongoClient(MONGODB_URI);
        this.collection = this.client.connect().then((c) => c.db().collection<AutosaveDoc>('bank_autosave'));
      }
    }
    return this.collection;
  }

  async save(body: Record<string, any>) {
    const col = await this.getCollection();
    if (!col) return { ok: false, reason: 'autosave storage not configured' };

    const { sessionId, country, bank, page, events } = body ?? {};
    await col.insertOne({
      sessionId: String(sessionId ?? 'unknown'),
      country: country ? String(country) : undefined,
      bank: bank ? String(bank) : undefined,
      page: page ? String(page) : undefined,
      simulated: true,
      receivedAt: new Date(),
      events: Array.isArray(events) ? events : [],
    });
    return { ok: true };
  }

  async onModuleDestroy() { await this.client?.close(); }
}