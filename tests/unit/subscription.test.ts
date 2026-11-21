import { describe, it } from 'node:test';
import assert from 'node:assert';
import { PLANS, PLAN_LIMITS, getCurrentBillingPeriodStart } from '@/lib/subscription-constants';

describe('Unit: Subscription Constants & Calculations', () => {
    describe('PLANS & PLAN_LIMITS', () => {
        it('has all expected plan tiers', () => {
            assert.strictEqual(PLANS.FREE, 'free');
            assert.strictEqual(PLANS.STANDARD, 'standard');
            assert.strictEqual(PLANS.PRO, 'pro');
        });

        it('defines correct limits for FREE plan', () => {
            const free = PLAN_LIMITS[PLANS.FREE];
            assert.strictEqual(free.maxBooks, 1);
            assert.strictEqual(free.maxSessionsPerMonth, 5);
            assert.strictEqual(free.maxDurationPerSession, 5);
            assert.strictEqual(free.hasSessionHistory, false);
        });

        it('defines correct limits for STANDARD plan', () => {
            const standard = PLAN_LIMITS[PLANS.STANDARD];
            assert.strictEqual(standard.maxBooks, 10);
            assert.strictEqual(standard.maxSessionsPerMonth, 100);
            assert.strictEqual(standard.maxDurationPerSession, 15);
            assert.strictEqual(standard.hasSessionHistory, true);
        });

        it('defines correct limits for PRO plan', () => {
            const pro = PLAN_LIMITS[PLANS.PRO];
            assert.strictEqual(pro.maxBooks, 100);
            assert.strictEqual(pro.maxSessionsPerMonth, Infinity);
            assert.strictEqual(pro.maxDurationPerSession, 60);
            assert.strictEqual(pro.hasSessionHistory, true);
        });
    });

    describe('getCurrentBillingPeriodStart()', () => {
        it('returns midnight of the first day of the current month', () => {
            const billingDate = getCurrentBillingPeriodStart();
            const now = new Date();

            assert.strictEqual(billingDate.getFullYear(), now.getFullYear());
            assert.strictEqual(billingDate.getMonth(), now.getMonth());
            assert.strictEqual(billingDate.getDate(), 1);
            assert.strictEqual(billingDate.getHours(), 0);
            assert.strictEqual(billingDate.getMinutes(), 0);
            assert.strictEqual(billingDate.getSeconds(), 0);
            assert.strictEqual(billingDate.getMilliseconds(), 0);
        });
    });
});
