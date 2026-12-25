import { env } from '../common/env.js';
import { VnpayProvider } from './vnpay.js';

export interface Checkout { providerRef: string; amount: number; code: string; ip: string; expiresAt: Date }

/**
 * Cổng thanh toán. Muốn thêm cổng khác thì viết một lớp mới theo giao diện này,
 * kiểm tra chữ ký ở webhook riêng của cổng đó rồi gọi PaymentsService.settle.
 */
export abstract class PaymentProvider {
  abstract readonly name: string;
  /** Trả về địa chỉ để chuyển người trả tiền tới trang thanh toán. */
  abstract checkoutUrl(payment: Checkout): string;
}

/** Cổng giả lập: chuyển tới một trang trong web, nơi người dùng bấm thành công hoặc thất bại. */
export class MockProvider extends PaymentProvider {
  readonly name = 'mock';
  checkoutUrl({ providerRef }: Checkout) { return `${env.webOrigin}/payment/${encodeURIComponent(providerRef)}`; }
}

export function createProvider(): PaymentProvider {
  if (env.paymentProvider === 'mock') return new MockProvider();
  if (env.paymentProvider === 'vnpay') return new VnpayProvider({ ...env.vnpay, returnUrl: `${env.webOrigin}/payment/result` });
  throw new Error(`Chưa hỗ trợ cổng thanh toán "${env.paymentProvider}"`);
}
