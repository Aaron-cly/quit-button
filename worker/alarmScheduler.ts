export interface AlarmStorageAdapter {
  getAlarm(): Promise<number | null>;
  setAlarm(scheduledTime: number): Promise<void>;
}

/**
 * Serialized Durable Object alarm coordinator.
 *
 * Prevents concurrent `getAlarm()` / `setAlarm()` calls from letting a slower
 * non-urgent tick (e.g. 10s hits-only) overwrite an earlier urgent alarm (500ms),
 * and guards against `alarm()` firing mid-await so a past timestamp is never cached.
 */
export class AlarmScheduler {
  private readonly storage: AlarmStorageAdapter;
  private readonly now: () => number;

  private desiredAlarmAt: number | null = null;
  private scheduledAlarmAt: number | null = null;
  private alarmEpoch = 0;
  private syncPromise: Promise<void> | null = null;

  constructor(storage: AlarmStorageAdapter, now: () => number = () => Date.now()) {
    this.storage = storage;
    this.now = now;
  }

  /** Must be called at the very start of Durable Object `alarm()`. */
  onAlarmFired(): void {
    this.alarmEpoch += 1;
    this.scheduledAlarmAt = null;
    this.desiredAlarmAt = null;
  }

  /**
   * Ensures an alarm is scheduled no later than `targetMs`.
   * Only ever pulls an existing scheduled/desired alarm earlier, never later.
   */
  schedule(targetMs: number, nowMs = this.now()): Promise<void> {
    if (
      this.syncPromise === null &&
      this.scheduledAlarmAt !== null &&
      this.scheduledAlarmAt > nowMs &&
      this.scheduledAlarmAt <= targetMs
    ) {
      return Promise.resolve();
    }

    if (this.desiredAlarmAt === null || targetMs < this.desiredAlarmAt) {
      this.desiredAlarmAt = targetMs;
    }

    if (this.syncPromise === null) {
      this.syncPromise = this.syncLoop();
    }

    return this.syncPromise;
  }

  private async syncLoop(): Promise<void> {
    try {
      while (this.desiredAlarmAt !== null) {
        const loopNow = this.now();
        const currentDesired = this.desiredAlarmAt;

        if (
          this.scheduledAlarmAt !== null &&
          this.scheduledAlarmAt > loopNow &&
          this.scheduledAlarmAt <= currentDesired
        ) {
          this.desiredAlarmAt = null;
          break;
        }

        if (this.scheduledAlarmAt === null || this.scheduledAlarmAt <= loopNow) {
          const epochBeforeGet = this.alarmEpoch;
          const existing = await this.storage.getAlarm();
          if (this.alarmEpoch !== epochBeforeGet) {
            continue;
          }
          if (this.desiredAlarmAt === null) {
            break;
          }

          const afterGetNow = this.now();
          const latestDesired = this.desiredAlarmAt;
          if (existing !== null && existing > afterGetNow && existing <= latestDesired) {
            this.scheduledAlarmAt = existing;
            if (this.desiredAlarmAt >= existing) {
              this.desiredAlarmAt = null;
            }
            continue;
          }
        }

        if (this.desiredAlarmAt === null) {
          break;
        }

        const nextAlarmAt = this.desiredAlarmAt;
        if (
          this.scheduledAlarmAt !== null &&
          this.scheduledAlarmAt > this.now() &&
          this.scheduledAlarmAt <= nextAlarmAt
        ) {
          this.desiredAlarmAt = null;
          break;
        }

        const epochBeforeSet = this.alarmEpoch;
        await this.storage.setAlarm(nextAlarmAt);
        if (this.alarmEpoch !== epochBeforeSet) {
          this.scheduledAlarmAt = null;
          continue;
        }

        this.scheduledAlarmAt = nextAlarmAt;
        if (this.desiredAlarmAt !== null && this.desiredAlarmAt >= nextAlarmAt) {
          this.desiredAlarmAt = null;
        }
      }
    } finally {
      this.syncPromise = null;
    }
  }
}
