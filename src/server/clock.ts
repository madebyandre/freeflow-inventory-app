/**
 * The only way server code learns the current time. Production uses the system
 * clock; tests pass a clock they control, so Dead Stock, Margin periods, demo
 * expiry and rate limits can be tested by moving time.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};
