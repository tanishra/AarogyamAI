import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useEventStream } from './useEventStream';
import { ReadableStream as NodeReadableStream } from 'node:stream/web';

function streamOf(frames: string[]): ReadableStream<Uint8Array> {
  const RS = (globalThis.ReadableStream ?? NodeReadableStream) as typeof ReadableStream;
  const encoder = new TextEncoder();
  return new RS({
    start(controller) {
      for (const f of frames) controller.enqueue(encoder.encode(f));
      controller.close();
    },
  });
}

describe('useEventStream', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    queryClient = new QueryClient();
    localStorage.setItem('token', 'test-token');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('invalidates the given query keys on each data frame', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(streamOf(['data: {"type":"queue_changed"}\n\n']), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderHook(() => useEventStream('/api/events/stream', [['nurseQueue']]), { wrapper });

    await vi.waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['nurseQueue'] });
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/events/stream');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-token');
  });

  it('parses multiple frames in one chunk', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(
        streamOf(['data: {}\n\ndata: {}\n\n']),
        { status: 200 }
      )
    ));
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderHook(() => useEventStream('/api/events/stream', [['doctorQueue']]), { wrapper });

    await vi.waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('does not invalidate on heartbeat/comment frames', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(streamOf(['retry: 3000\n\n', ': heartbeat\n\n']), { status: 200 })
    ));
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderHook(() => useEventStream('/api/events/stream', [['nurseQueue']]), { wrapper });

    await new Promise((r) => setTimeout(r, 100));
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
