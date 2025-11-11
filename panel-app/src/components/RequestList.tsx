import React, { useMemo } from 'react';
import { SlowRequest } from '../types';
import { RequestItem } from './RequestItem';

interface Props {
  requests: SlowRequest[];
  topN: number;
}

export const RequestList: React.FC<Props> = ({ requests, topN }) => {
  const top = useMemo(() => {
    // Chronological order: preserve original insertion order (first captured at top)
    // Apply topN as a simple maximum displayed count without reordering.
    if (topN && topN > 0) return requests.slice(0, topN);
    return requests;
  }, [requests, topN]);
  if (!top.length) return <ul id="slowRequestsList"><li className="no-slow-requests">暂无慢请求...</li></ul>;
  return (
    <ul id="slowRequestsList">
      {top.map((r,i)=>(<RequestItem key={r.url + r.timestamp + i} request={r} />))}
    </ul>
  );
};
