/** status 0 nghĩa là không kết nối được. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(action: string, body?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/admin/${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      body,
      headers: body === undefined ? {} : { 'Content-Type': 'text/plain; charset=utf-8' },
      credentials: 'same-origin',
    });
  } catch {
    throw new RequestError(0, 'Không có kết nối mạng.');
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new RequestError(response.status, data.error ?? 'Máy chủ đang bận. Thử lại sau ít phút.');
  return data as T;
}
