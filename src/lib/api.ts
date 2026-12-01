const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

let memoryAuthToken: string | null = null;

// Clean up any legacy token previously stored in browser storage
try {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('diamond_iq_auth_token');
  }
} catch {
  // Ignore restricted storage environments
}

export function isGitHubPagesHost(): boolean {
  return typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');
}

export function isApiBaseMissingOnStaticHost(): boolean {
  return !API_BASE && isGitHubPagesHost();
}

export function getApiBaseUrl(): string {
  return API_BASE;
}

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (isApiBaseMissingOnStaticHost()) {
    throw new Error(
      '백엔드 API 서버 주소(VITE_API_BASE_URL)가 설정되지 않았습니다. GitHub Pages 주소로는 API 요청을 보낼 수 없습니다.'
    );
  }
  return `${API_BASE}${normalized}`;
}

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export function hasApiBaseConfigured(): boolean {
  return API_BASE.length > 0;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (isApiBaseMissingOnStaticHost()) {
    throw new Error(
      '백엔드 API 서버 주소(VITE_API_BASE_URL)가 설정되지 않았습니다. GitHub Variables에 백엔드 URL을 등록한 뒤 다시 배포해 주세요.'
    );
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'TB-App',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (memoryAuthToken) {
    headers['Authorization'] = `Bearer ${memoryAuthToken}`;
  }

  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new Error(
      '백엔드 API 서버에 연결할 수 없습니다. 백엔드 서버 실행 상태와 VITE_API_BASE_URL · ALLOWED_ORIGINS(CORS) 설정을 확인해 주세요.'
    );
  }

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    const contentType = res.headers.get('content-type') || '';
    const looksLikeHtml =
      contentType.includes('text/html') || text.trimStart().startsWith('<');
    data = {
      error: looksLikeHtml
        ? '백엔드 API 서버에 연결할 수 없습니다. GitHub Pages 정적 호스팅에서는 별도 백엔드 서버(VITE_API_BASE_URL) 연동이 필요합니다.'
        : text || '서버 응답을 해석할 수 없습니다.',
    };
  }

  if (!res.ok) {
    throw new Error(data.error || `요청 실패 (${res.status})`);
  }

  return data as T;
}

export function formatIp(ipOuts: number): string {
  const whole = Math.floor(ipOuts / 3);
  const rem = ipOuts % 3;
  return `${whole}.${rem}`;
}

export function formatRate(val: number): string {
  const s = val.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}
