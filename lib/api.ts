export const api = {
  async get<T>(endpoint: string): Promise<T> {
    const response = await fetch(`/api${endpoint}`, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json() as Promise<T>;
  },

  async post<TResponse = { status: string; message?: string }>(
    endpoint: string,
    data: unknown
  ): Promise<TResponse> {
    const response = await fetch(`/api${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json() as Promise<TResponse>;
  },

  async uploadImage(
    file: File,
    uploadType: 'dish' | 'ingredient' | 'meal',
    itemId?: string | number
  ): Promise<{ status: string; img_path?: string; message?: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const headers: Record<string, string> = {
      'X-Upload-Type': uploadType,
    };
    if (itemId !== undefined && itemId !== null) {
      headers['X-Item-Id'] = String(itemId);
    }

    const response = await fetch('/api/upload', {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  },
};
