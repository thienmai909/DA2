import { Injectable } from '@nestjs/common';
import { env } from '../common/env.js';

/**
 * Cổng thanh toán. Muốn thêm VNPay hay MoMo thì viết một lớp mới theo giao diện này,
 * kiểm tra chữ ký ở webhook riêng của cổng đó rồi gọi PaymentsService.settle.
 */
export abstract class PaymentProvider {
  abstract readonly name: string;
  /** Trả về địa chỉ để chuyển khách tới trang thanh toán. */
  abstract checkoutUrl(payment: { providerRef: string; amount: number; bookingCode: string }): Promise<string>;
}

/** Cổng giả lập: chuyển tới một trang trong web, nơi người dùng bấm thành công hoặc thất bại. */
@Injectable()
export class MockProvider extends PaymentProvider {
  readonly name = 'mock';
  async checkoutUrl({ providerRef }: { providerRef: string }) {
    return `${env.webOrigin}/payment/${encodeURIComponent(providerRef)}`;
  }
}

export function createProvider(): PaymentProvider {
  if (env.paymentProvider === 'mock') return new MockProvider();
  throw new Error(`Chưa hỗ trợ cổng thanh toán "${env.paymentProvider}"`);
}
