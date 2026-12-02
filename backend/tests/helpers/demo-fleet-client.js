class DemoFleetClient {
  constructor(origin) {
    if (new URL(origin).hostname !== '127.0.0.1')
      throw new Error('El cliente QA solo admite loopback.');
    this.origin = origin;
    this.cookies = new Map();
    this.csrf = '';
  }
  async request(path, { method = 'GET', data, formData } = {}) {
    const response = await fetch(this.origin + path, {
      method,
      headers: {
        cookie: [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; '),
        ...(method !== 'GET' && { 'X-CSRF-Token': this.csrf }),
        ...(data !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: formData ?? (data === undefined ? undefined : JSON.stringify(data)),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const index = pair.indexOf('=');
      this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    const text = await response.text();
    const result = text ? JSON.parse(text) : {};
    if (!response.ok)
      throw Object.assign(
        new Error(
          `Solicitud QA rechazada (${response.status}:${result.error?.code || 'UNKNOWN'}).`,
        ),
        {
          status: response.status,
          code: result.error?.code,
        },
      );
    return result;
  }
  async login(email, password) {
    this.csrf = (await this.request('/api/v1/auth/csrf')).csrfToken;
    await this.request('/api/v1/auth/login', { method: 'POST', data: { email, password } });
    this.csrf = (await this.request('/api/v1/auth/csrf')).csrfToken;
  }
}
module.exports = DemoFleetClient;
