import { afterEach, describe, expect, it, vi } from 'vitest';
import { blobToDataUrl, exportShareCardAsset } from '../lib/shareCard';

const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

function installMockFileReader(options?: { fail?: boolean }) {
  class MockFileReader {
    result: string | ArrayBuffer | null = null;
    onload: ((ev: ProgressEvent<FileReader>) => unknown) | null = null;
    onerror: ((ev: ProgressEvent<FileReader>) => unknown) | null = null;

    readAsDataURL(blob: Blob) {
      if (options?.fail) {
        queueMicrotask(() => this.onerror?.({} as ProgressEvent<FileReader>));
        return;
      }
      void blob.arrayBuffer().then((buffer) => {
        const base64 = Buffer.from(buffer).toString('base64');
        const mime = blob.type || 'application/octet-stream';
        this.result = `data:${mime};base64,${base64}`;
        this.onload?.({} as ProgressEvent<FileReader>);
      });
    }
  }

  vi.stubGlobal('FileReader', MockFileReader);
}

function makeFakeCanvas(params: {
  blob: Blob | null;
  dataUrl: string;
}) {
  const toBlob = vi.fn((cb: BlobCallback) => cb(params.blob));
  const toDataURL = vi.fn(() => params.dataUrl);
  return {
    canvas: { toBlob, toDataURL } as unknown as HTMLCanvasElement,
    toBlob,
    toDataURL,
  };
}

describe('shareCard preview asset export', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('converts a PNG blob into a base64 PNG data URL', async () => {
    installMockFileReader();
    const blob = new Blob([PNG_BYTES], { type: 'image/png' });
    const dataUrl = await blobToDataUrl(blob);

    expect(dataUrl).toBe(`data:image/png;base64,${Buffer.from(PNG_BYTES).toString('base64')}`);
  });

  it('returns both a PNG blob and PNG data URL without calling URL.createObjectURL', async () => {
    installMockFileReader();
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const rawBlob = new Blob([PNG_BYTES], { type: '' });
    const { canvas, toBlob, toDataURL } = makeFakeCanvas({
      blob: rawBlob,
      dataUrl: 'data:image/png;base64,FALLBACK',
    });

    const asset = await exportShareCardAsset(canvas);

    expect(asset).not.toBeNull();
    expect(asset?.blob?.type).toBe('image/png');
    expect(asset?.dataUrl).toBe(
      `data:image/png;base64,${Buffer.from(PNG_BYTES).toString('base64')}`,
    );
    expect(toBlob).toHaveBeenCalledTimes(1);
    expect(toDataURL).not.toHaveBeenCalled();
    expect(createObjectURL).not.toHaveBeenCalled();
    createObjectURL.mockRestore();
  });

  it('falls back to canvas.toDataURL when toBlob returns null', async () => {
    installMockFileReader();
    const { canvas, toDataURL } = makeFakeCanvas({
      blob: null,
      dataUrl: 'data:image/png;base64,FALLBACK',
    });

    const asset = await exportShareCardAsset(canvas);

    expect(asset).toEqual({
      blob: null,
      dataUrl: 'data:image/png;base64,FALLBACK',
    });
    expect(toDataURL).toHaveBeenCalledWith('image/png');
  });

  it('falls back to canvas.toDataURL when FileReader fails', async () => {
    installMockFileReader({ fail: true });
    const blob = new Blob([PNG_BYTES], { type: 'image/png' });
    const { canvas, toDataURL } = makeFakeCanvas({
      blob,
      dataUrl: 'data:image/png;base64,FALLBACK',
    });

    const asset = await exportShareCardAsset(canvas);

    expect(asset?.blob).toBe(blob);
    expect(asset?.dataUrl).toBe('data:image/png;base64,FALLBACK');
    expect(toDataURL).toHaveBeenCalledWith('image/png');
  });
});
