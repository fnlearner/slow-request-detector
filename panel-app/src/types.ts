export interface SlowRequest {
  url: string;
  status: number;
  duration: number; // ms
  method: string;
  timestamp: string;
  headers?: { name: string; value: string }[];
  postData?: { text?: string } | null;
  queryString?: { name: string; value: string }[];
}

export interface Settings {
  threshold: number;
  topN: number;
}
