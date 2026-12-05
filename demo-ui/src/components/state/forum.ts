'use client';

import { useEffect, useState } from 'react';
import { getToken } from '@/lib/api';

export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.';

export function useForumQuery<T>(key: string, read: () => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data: T | null; error: string }>({
    key: '', data: null, error: '',
  });
  const token = getToken();
  const requestKey = JSON.stringify([key, revision, token]);
  useEffect(() => {
    let active = true;
    read().then(
      data => { if (active) setResult({ key: requestKey, data, error: '' }); },
      error => { if (active) setResult({ key: requestKey, data: null, error: errorText(error) }); },
    );
    return () => { active = false; };
    // The key identifies the read and changes when its inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const current = result.key === requestKey;
  return {
    data: current ? result.data : null,
    error: current ? result.error : '',
    loading: !current,
    retry: () => setRevision(value => value + 1),
    replace: (data: T) => setResult({ key: requestKey, data, error: '' }),
  };
}
