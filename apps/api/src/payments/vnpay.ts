import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Checkout } from './provider.js';

// Theo tài liệu VNPay 2.1.0: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html
export interface VnpayConfig { tmnCode: string; secret: string; url: string; returnUrl: string }
export interface VnpayResult { providerRef: string; amount: number; success: boolean; gatewayRef: string }

/** yyyyMMddHHmmss theo giờ Việt Nam. */
const stamp = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().replace(/\D/g, '').slice(0, 14);

export class VnpayProvider {
  readonly name = 'vnpay';
  constructor(private config: VnpayConfig) {}

  /** URLSearchParams mã hóa giống urlencode trong mẫu PHP của VNPay: dấu cách thành dấu cộng. */
  private encode(params: Record<string, string>) {
    return new URLSearchParams(Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1))).toString();
  }
  sign(params: Record<string, string>) { return createHmac('sha512', this.config.secret).update(this.encode(params)).digest('hex'); }

  checkoutUrl({ providerRef, amount, code, ip, expiresAt }: Checkout) {
    const params = {
      vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: this.config.tmnCode, vnp_Amount: String(amount * 100), vnp_CurrCode: 'VND',
      vnp_TxnRef: providerRef, vnp_OrderInfo: `Thanh toan don ${code}`, vnp_OrderType: 'other', vnp_Locale: 'vn', vnp_ReturnUrl: this.config.returnUrl,
      vnp_IpAddr: ip.replace(/^::ffff:/, ''), vnp_CreateDate: stamp(new Date()), vnp_ExpireDate: stamp(expiresAt),
    };
    return `${this.config.url}?${this.encode(params)}&vnp_SecureHash=${this.sign(params)}`;
  }

  /** Đọc dữ liệu cổng gửi về. Trả về null nếu chữ ký sai hoặc không phải của website này. */
  read(query: Record<string, unknown>): VnpayResult | null {
    const params: Record<string, string> = {};
    for (const [k, v] of Object.entries(query)) if (k.startsWith('vnp_') && typeof v === 'string') params[k] = v;
    const { vnp_SecureHash: given = '', vnp_SecureHashType: _, ...rest } = params;
    const expected = Buffer.from(this.sign(rest), 'hex');
    const actual = Buffer.from(/^[0-9a-f]{128}$/i.test(given) ? given : '', 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected) || rest.vnp_TmnCode !== this.config.tmnCode) return null;
    return {
      providerRef: rest.vnp_TxnRef ?? '', amount: /^\d{1,14}$/.test(rest.vnp_Amount ?? '') ? Number(rest.vnp_Amount) / 100 : NaN,
      // Chặt hơn mẫu của VNPay: cả hai mã đều phải là 00
      success: rest.vnp_ResponseCode === '00' && rest.vnp_TransactionStatus === '00', gatewayRef: rest.vnp_TransactionNo ?? '',
    };
  }
}
