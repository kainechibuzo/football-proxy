import { Platform } from 'react-native';
import Purchases, { PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

const { LOG_LEVEL, PURCHASES_ERROR_CODE } = Purchases;
import { env, hasRevenueCatConfig } from './env';

/**
 * RevenueCat wrapper.
 *
 * - `configure(appUserId)` is called once the Supabase session is known, with the Supabase user
 *   id as the RevenueCat App User ID. Purchases therefore follow the *account*, not the device.
 * - Feature gating reads the `premium` entitlement (see EXPO_PUBLIC_REVENUECAT_ENTITLEMENT),
 *   never product identifiers, so pricing/packages can change in the dashboard without a release.
 * - In Expo Go / web the SDK runs in "browser mode" (no store); we treat that as "not available"
 *   and the paywall shows placeholder prices with the purchase buttons disabled.
 */

export type PlanId = 'monthly' | 'yearly' | 'lifetime';

export type Plan = {
  id: PlanId;
  title: string;
  price: string; // localized price string from the store, or a placeholder
  period: string;
  note?: string;
  badge?: string;
  pkg: PurchasesPackage | null; // null when the store is unavailable (placeholder)
};

/** Placeholder plans shown when the store is unreachable (dev preview, Expo Go, web). */
export const placeholderPlans: Plan[] = [
  { id: 'monthly', title: 'Monthly', price: '$—', period: '/ month', note: 'Billed monthly', pkg: null },
  { id: 'yearly', title: 'Yearly', price: '$—', period: '/ year', note: 'Best value', badge: 'Popular', pkg: null },
  { id: 'lifetime', title: 'Lifetime', price: '$—', period: 'one-time', note: 'Pay once, own forever', pkg: null },
];

let configuredFor: string | null = null;

export function purchasesAvailable(): boolean {
  return hasRevenueCatConfig && Platform.OS !== 'web';
}

export async function configurePurchases(appUserId: string): Promise<void> {
  if (!purchasesAvailable()) return;
  const apiKey = Platform.OS === 'ios' ? env.revenueCatIosKey : env.revenueCatAndroidKey;
  if (!apiKey) return;

  if (configuredFor === null) {
    Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);
    Purchases.configure({ apiKey, appUserID: appUserId });
    configuredFor = appUserId;
    return;
  }
  if (configuredFor !== appUserId) {
    await Purchases.logIn(appUserId);
    configuredFor = appUserId;
  }
}

export async function logOutPurchases(): Promise<void> {
  if (!purchasesAvailable() || configuredFor === null) return;
  try {
    // logOut() resets to an anonymous user; next sign-in calls logIn() with the new account.
    await Purchases.logOut();
  } catch {
    /* already anonymous */
  }
}

export function hasPremiumEntitlement(info: CustomerInfo | null | undefined): boolean {
  return !!info?.entitlements.active[env.revenueCatEntitlement];
}

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!purchasesAvailable() || configuredFor === null) return null;
  try {
    return await Purchases.getCustomerInfo();
  } catch {
    return null;
  }
}

export function subscribeCustomerInfo(cb: (info: CustomerInfo) => void): () => void {
  if (!purchasesAvailable()) return () => {};
  Purchases.addCustomerInfoUpdateListener(cb);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(cb);
  };
}

/** Map the current offering's packages onto the three plan slots used by the paywall. */
export async function loadPlans(): Promise<{ plans: Plan[]; live: boolean }> {
  if (!purchasesAvailable() || configuredFor === null) return { plans: placeholderPlans, live: false };
  try {
    const offerings = await Purchases.getOfferings();
    const current = offerings.current;
    if (!current) return { plans: placeholderPlans, live: false };

    const bySlot = (type: PACKAGE_TYPE, fallbackId: string) =>
      current.availablePackages.find((p) => p.packageType === type) ?? current.availablePackages.find((p) => p.identifier === fallbackId) ?? null;

    const monthly = bySlot(PACKAGE_TYPE.MONTHLY, '$rc_monthly');
    const yearly = bySlot(PACKAGE_TYPE.ANNUAL, '$rc_annual');
    const lifetime = bySlot(PACKAGE_TYPE.LIFETIME, '$rc_lifetime');

    const savings =
      monthly && yearly && monthly.product.price > 0
        ? Math.round((1 - yearly.product.price / (monthly.product.price * 12)) * 100)
        : null;

    const plans: Plan[] = [];
    if (monthly) plans.push({ id: 'monthly', title: 'Monthly', price: monthly.product.priceString, period: '/ month', note: 'Billed monthly', pkg: monthly });
    if (yearly) {
      plans.push({
        id: 'yearly',
        title: 'Yearly',
        price: yearly.product.priceString,
        period: '/ year',
        note: yearly.product.pricePerMonthString ? `Only ${yearly.product.pricePerMonthString} / month` : 'Best value',
        badge: savings && savings > 0 ? `Save ${savings}%` : undefined,
        pkg: yearly,
      });
    }
    if (lifetime) plans.push({ id: 'lifetime', title: 'Lifetime', price: lifetime.product.priceString, period: 'one-time', note: 'Pay once, own forever', pkg: lifetime });

    return plans.length ? { plans, live: true } : { plans: placeholderPlans, live: false };
  } catch {
    return { plans: placeholderPlans, live: false };
  }
}

export type PurchaseOutcome = { status: 'purchased'; info: CustomerInfo } | { status: 'cancelled' } | { status: 'error'; message: string };

export async function purchase(plan: Plan): Promise<PurchaseOutcome> {
  if (!plan.pkg) return { status: 'error', message: 'Purchases are not available in this build.' };
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
    return { status: 'purchased', info: customerInfo };
  } catch (e) {
    const err = e as { code?: string; message?: string; userCancelled?: boolean };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { status: 'cancelled' };
    return { status: 'error', message: err.message ?? 'Purchase failed. Please try again.' };
  }
}

export async function restore(): Promise<PurchaseOutcome> {
  if (!purchasesAvailable() || configuredFor === null) return { status: 'error', message: 'Purchases are not available in this build.' };
  try {
    const info = await Purchases.restorePurchases();
    return { status: 'purchased', info };
  } catch (e) {
    return { status: 'error', message: (e as Error).message ?? 'Restore failed.' };
  }
}
