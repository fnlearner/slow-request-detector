import React, { useMemo } from 'react';
import { SlowRequest } from '../types';
import { RequestItem } from './RequestItem';

interface Props {
  requests: SlowRequest[];
  topN: number;
  search?: string;
  statusGroup?: 'all' | '2xx' | '3xx' | '4xx' | '5xx';
}

export const RequestList: React.FC<Props> = ({ requests, topN, search, statusGroup }) => {
  const filtered = useMemo(() => {
    let list = requests;
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(r => r.url.toLowerCase().includes(s));
    }
    if (statusGroup && statusGroup !== 'all') {
      list = list.filter(r => {
        const code = r.status;
        if (statusGroup === '2xx') return code >=200 && code <300;
        if (statusGroup === '3xx') return code >=300 && code <400;
        if (statusGroup === '4xx') return code >=400 && code <500;
        if (statusGroup === '5xx') return code >=500 && code <600;
        return true;
      });
    }
    if (topN && topN > 0) return list.slice(0, topN);
    return list;
  }, [requests, topN, search, statusGroup]);
  if (!filtered.length) return <ul id="slowRequestsList"><li className="no-slow-requests">暂无慢请求...</li></ul>;
  return (
    <ul id="slowRequestsList">
      {filtered.map((r,i)=>(<RequestItem key={r.url + r.timestamp + i} request={r} />))}
    </ul>
  );
};
