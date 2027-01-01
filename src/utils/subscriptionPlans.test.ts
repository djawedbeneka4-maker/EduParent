import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FREE_AND_PRO_MAX_STUDENTS,
  PLAN_CATALOG,
  PREMIUM_MAX_STUDENTS,
  canAccessPdf,
  canApproveAnotherStudent,
  formatSubscriptionStatusArabic,
  getEffectivePlan,
  getMaxLinkedStudents,
  readSelectedPlanFromStorage,
  writeSelectedPlanToStorage,
} from './subscriptionPlans.ts';

test('PLAN_CATALOG exposes Free, Pro, Premium as free currently with PDF in Pro and Premium', () => {
  assert.deepEqual(
    PLAN_CATALOG.map((p) => p.id),
    ['free', 'pro', 'premium'],
  );

  const free = PLAN_CATALOG.find((p) => p.id === 'free')!;
  const pro = PLAN_CATALOG.find((p) => p.id === 'pro')!;
  const premium = PLAN_CATALOG.find((p) => p.id === 'premium')!;

  assert.equal(free.priceLabel, 'مجاني');
  assert.equal(free.priceTBD, false);
  assert.equal(free.allowsPdf, false);
  assert.equal(free.maxStudents, 1);

  assert.equal(pro.priceLabel, 'مجاني حالياً');
  assert.equal(pro.priceTBD, false);
  assert.equal(pro.allowsPdf, true);
  assert.equal(pro.maxStudents, 1);
  assert.equal(/\d/.test(pro.priceLabel), false);

  assert.equal(premium.priceLabel, 'مجاني حالياً');
  assert.equal(premium.priceTBD, false);
  assert.equal(premium.allowsPdf, true);
  assert.ok(premium.maxStudents > 1);
  assert.equal(premium.highlighted, true);
  assert.equal(/\d/.test(premium.priceLabel), false);
});

test('getEffectivePlan defaults legacy/missing profiles safely to free', () => {
  assert.equal(getEffectivePlan(null), 'free');
  assert.equal(getEffectivePlan(undefined), 'free');
  assert.equal(getEffectivePlan({}), 'free');
  assert.equal(getEffectivePlan({ plan: 'free', subscriptionStatus: 'active' }), 'free');
});

test('pending_payment and requestedPlan NEVER unlock paid entitlements', () => {
  const pendingPro = {
    plan: 'free',
    requestedPlan: 'pro',
    subscriptionStatus: 'pending_payment',
  };
  assert.equal(getEffectivePlan(pendingPro), 'free');
  assert.equal(canAccessPdf(pendingPro), false);
  assert.equal(getMaxLinkedStudents(pendingPro), FREE_AND_PRO_MAX_STUDENTS);

  const unactivatedPaid = {
    plan: 'premium',
    subscriptionStatus: 'pending_payment',
  };
  assert.equal(getEffectivePlan(unactivatedPaid), 'free');
  assert.equal(canAccessPdf(unactivatedPaid), false);
  assert.equal(getMaxLinkedStudents(unactivatedPaid), FREE_AND_PRO_MAX_STUDENTS);

  assert.match(formatSubscriptionStatusArabic(pendingPro), /Pro/);
  assert.match(formatSubscriptionStatusArabic(pendingPro), /بانتظار/);
});

test('active Pro unlocks PDF but enforces 1 linked student max', () => {
  const activePro = { plan: 'pro', subscriptionStatus: 'active' };
  assert.equal(getEffectivePlan(activePro), 'pro');
  assert.equal(canAccessPdf(activePro), true);
  assert.equal(getMaxLinkedStudents(activePro), 1);
  assert.equal(canApproveAnotherStudent(activePro, 0), true);
  assert.equal(canApproveAnotherStudent(activePro, 1), false);
  assert.equal(canApproveAnotherStudent(activePro, 2), false);
});

test('active Premium unlocks PDF and multiple linked students', () => {
  const activePremium = { plan: 'premium', subscriptionStatus: 'active' };
  assert.equal(getEffectivePlan(activePremium), 'premium');
  assert.equal(canAccessPdf(activePremium), true);
  assert.equal(getMaxLinkedStudents(activePremium), PREMIUM_MAX_STUDENTS);
  assert.equal(canApproveAnotherStudent(activePremium, 0), true);
  assert.equal(canApproveAnotherStudent(activePremium, 1), true);
  assert.equal(canApproveAnotherStudent(activePremium, 3), true);
  assert.equal(canApproveAnotherStudent(activePremium, PREMIUM_MAX_STUDENTS), false);
});

test('session storage helpers persist and clear valid plan choices only', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };

  assert.equal(readSelectedPlanFromStorage(mockStorage), null);
  writeSelectedPlanToStorage('premium', mockStorage);
  assert.equal(readSelectedPlanFromStorage(mockStorage), 'premium');
  writeSelectedPlanToStorage(null, mockStorage);
  assert.equal(readSelectedPlanFromStorage(mockStorage), null);

  store.set('eduparent_selected_plan', 'invalid_plan');
  assert.equal(readSelectedPlanFromStorage(mockStorage), null);
});

test('PAID_PLAN_DETAILS defines dedicated routes with future-ready billing slots disabled and zero invented prices or discounts', async () => {
  const { PAID_PLAN_DETAILS, getPaidPlanDetail } = await import('./subscriptionPlans.ts');

  for (const planId of ['pro', 'premium'] as const) {
    const detail = getPaidPlanDetail(planId);
    assert.equal(detail, PAID_PLAN_DETAILS[planId]);
    assert.equal(detail.route, `/pricing/${planId}`);
    assert.equal(detail.billing.priceAmount, null);
    assert.equal(detail.billing.currency, null);
    assert.equal(detail.billing.billingCycleLabel, null);
    assert.equal(detail.billing.discountCodeEnabled, false);
    assert.equal(detail.billing.promotion.active, false);
    assert.equal(detail.billing.promotion.label, null);
    assert.equal(detail.billing.paymentGatewayEnabled, false);
    assert.ok(detail.detailedFeatures.length >= 3);
    assert.ok(detail.faq.length >= 3);
    for (const item of detail.faq) {
      assert.equal(item.answer.includes('سيبدأ حسابك'), false);
      assert.equal(item.answer.includes('بالخطة المجانية Free'), false);
      assert.equal(item.answer.includes('على الخطة المجانية Free'), false);
    }
  }
});

test('getPlanRoute, resolvePricingPlanFromPath, and getPlanDetail cover Free, Pro, and Premium distinctly', async () => {
  const { PLAN_DETAILS, getPlanDetail, getPlanRoute, resolvePricingPlanFromPath } = await import(
    './subscriptionPlans.ts'
  );

  assert.equal(getPlanRoute('free'), '/pricing/free');
  assert.equal(getPlanRoute('pro'), '/pricing/pro');
  assert.equal(getPlanRoute('premium'), '/pricing/premium');

  assert.equal(resolvePricingPlanFromPath('/pricing/free'), 'free');
  assert.equal(resolvePricingPlanFromPath('/pricing/free/'), 'free');
  assert.equal(resolvePricingPlanFromPath('/pricing/pro'), 'pro');
  assert.equal(resolvePricingPlanFromPath('/pricing/premium'), 'premium');
  assert.equal(resolvePricingPlanFromPath('/pricing'), null);
  assert.equal(resolvePricingPlanFromPath('/'), null);
  assert.equal(resolvePricingPlanFromPath('/pricing/enterprise'), null);

  for (const planId of ['free', 'pro', 'premium'] as const) {
    const detail = getPlanDetail(planId);
    assert.equal(detail, PLAN_DETAILS[planId]);
    assert.equal(detail.id, planId);
    assert.equal(detail.route, `/pricing/${planId}`);
    assert.equal(detail.otherPlans.length, 2);
    assert.equal(
      detail.otherPlans.some((other) => other.id === planId),
      false,
    );
  }

  const freeDetail = getPlanDetail('free');
  assert.ok(freeDetail.excludedFeatures.includes('الوصول إلى الكتب المدرسية PDF'));
  assert.equal(freeDetail.detailedFeatures.length, 5);
  assert.equal(getPlanDetail('pro').excludedFeatures.length, 0);
  assert.equal(getPlanDetail('premium').excludedFeatures.length, 0);
});

test('expired or downgraded Pro/Premium immediately reverts to Free permissions and blocks adding a 4th student', () => {
  const expiredPro = { plan: 'pro', subscriptionStatus: 'inactive' };
  assert.equal(getEffectivePlan(expiredPro), 'free');
  assert.equal(canAccessPdf(expiredPro), false);
  assert.equal(getMaxLinkedStudents(expiredPro), 1);
  assert.equal(canApproveAnotherStudent(expiredPro, 1), false);

  const expiredPremiumWithThree = { plan: 'premium', subscriptionStatus: 'inactive' };
  assert.equal(getEffectivePlan(expiredPremiumWithThree), 'free');
  assert.equal(canAccessPdf(expiredPremiumWithThree), false);
  assert.equal(getMaxLinkedStudents(expiredPremiumWithThree), 1);
  assert.equal(canApproveAnotherStudent(expiredPremiumWithThree, 3), false);

  const downgradedToFree = { plan: 'free', subscriptionStatus: 'active' };
  assert.equal(getEffectivePlan(downgradedToFree), 'free');
  assert.equal(canAccessPdf(downgradedToFree), false);
  assert.equal(canApproveAnotherStudent(downgradedToFree, 3), false);
});

