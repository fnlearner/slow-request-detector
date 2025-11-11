export interface SlowRequest {
  url: string;
  status: number;
  duration: number; // ms
  method: string;
  timestamp: string;
  headers?: { name: string; value: string }[];
  postData?: { text?: string } | null;
  queryString?: { name: string; value: string }[];
  responseContentType?: string;
  responseBodyText?: string; // truncated or full text (if text-like)
  responseBodyTruncated?: boolean;
  responseSize?: number; // bytes if available
}

export interface Settings {
  threshold: number;
  topN: number;
  search?: string; // substring filter on URL
  statusGroup?: 'all' | '2xx' | '3xx' | '4xx' | '5xx';
}

export interface PageScope {
  origin: string; // protocol + host
  path: string;   // pathname at capture time
  createdAt: number;
}
