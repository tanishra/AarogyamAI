'use client';

import { useEffect } from 'react';
import { useQueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Server-sent events over fetch (not EventSource) so the Bearer token
 * rides the Authorization header — token-in-URL would leak into logs.
 * On each `data:` frame the given query keys are invalidated.
 * Reconnects with backoff; aborts cleanly on unmount.
 */
export function useEventStream(path: string, queryKeys: QueryKey[]) {
  const queryClient = useQueryClient();
  const keysSig = queryKeys.map((k) => JSON.stringify(k)).join('|');

  useEffect(() => {
    const controller = new AbortController();
    let retryMs = 3000;

    const run = async () => {
      while (!controller.signal.aborted) {
        try {
          const token = localStorage.getItem('token');
          const res = await fetch(path, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            signal: controller.signal,
          });
          if (!res.ok || !res.body) {
            throw new Error(`stream failed: ${res.status}`);
          }

          retryMs = 3000;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            let idx: number;
            while ((idx = buffer.indexOf('\n\n')) >= 0) {
              const frame = buffer.slice(0, idx);
              buffer = buffer.slice(idx + 2);
              if (frame.startsWith('data:')) {
                for (const key of queryKeys) {
                  void queryClient.invalidateQueries({ queryKey: key });
                }
              }
            }
          }
        } catch {
          if (controller.signal.aborted) return;
        }
        await new Promise((resolve) => setTimeout(resolve, retryMs));
        retryMs = Math.min(retryMs * 2, 30000);
      }
    };

    void run();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keysSig pins the key list by value
  }, [queryClient, path, keysSig]);
}
