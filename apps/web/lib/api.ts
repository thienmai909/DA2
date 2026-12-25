export class ApiError extends Error {
  /** list: từng câu lỗi riêng, để đặt đúng cạnh ô bị sai */
  constructor(public status: number, message: string, public list: string[] = [message]) { super(message); }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  const form = options.body instanceof FormData;
  try {
    res = await fetch(`/api${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      // Gửi tệp thì trình duyệt tự đặt kiểu nội dung
      headers: options.body === undefined || form ? undefined : { 'content-type': 'application/json' },
      body: options.body === undefined ? undefined : form ? (options.body as FormData) : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* proxy trả về trang lỗi không phải JSON */ }
  if (!res.ok) {
    const message = (data as { message?: string | string[] } | null)?.message;
    throw new ApiError(res.status, Array.isArray(message) ? message.join('. ') : (message ?? 'Máy chủ gặp lỗi. Hãy thử lại sau ít phút.'), Array.isArray(message) ? message : undefined);
  }
  return data as T;
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra');
