import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  blobToDataUrl,
  exportShareCardAsset,
  renderFriendCheckInCardToCanvas,
  renderShareCardToCanvas,
} from '../lib/shareCard';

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

function makeRecordingCanvas() {
  const texts: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    measureText: (text: string) => ({ width: text.length * 14 }) as TextMetrics,
    fillText: vi.fn((text: string) => {
      texts.push(text);
    }),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
  return { canvas, texts };
}

describe('smash mode 100-click share card', () => {
  it('renders finishing time and overall click rate without SOS receipt fields', async () => {
    const { canvas, texts } = makeRecordingCanvas();
    await renderFriendCheckInCardToCanvas(canvas, {
      sessionImpacts: 100,
      desksDestroyed: 2,
      slamsPerSec: '8.0',
      finishTime: '12.5s',
      smashMode: true,
      culpritLabel: 'Pointless meeting',
      cardHeadline: '100 clicks in 12.5s (8.0 / sec)',
      cardFooterNote: 'Coffee spilled.',
      shareText: 'I finished 100 clicks in 12.5s (8.0 / sec)',
      locale: 'en',
    });

    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1350);
    expect(texts).toContain('FINISHING TIME');
    expect(texts).toContain('12.5s');
    expect(texts).toContain('OVERALL CLICK RATE');
    expect(texts).toContain('8.0 / sec');
    expect(texts).toContain('100 / 100');
    expect(texts).not.toContain('DESKS SHATTERED');
    expect(texts).not.toContain('CITED TRIGGER');
    expect(texts).not.toContain('Pointless meeting');
  });

  it('localizes smash mode share card labels for zh-TW and zh-HK', async () => {
    const tw = makeRecordingCanvas();
    await renderFriendCheckInCardToCanvas(tw.canvas, {
      sessionImpacts: 100,
      desksDestroyed: 1,
      slamsPerSec: '10.4',
      finishTime: '9.6s',
      smashMode: true,
      culpritLabel: '無意義會議',
      cardHeadline: '',
      cardFooterNote: '',
      shareText: '',
      locale: 'zh-TW',
    });
    expect(tw.texts).toContain('完成時間');
    expect(tw.texts).toContain('9.6s');
    expect(tw.texts).toContain('平均點擊速度');
    expect(tw.texts).toContain('10.4 下/秒');

    const hk = makeRecordingCanvas();
    await renderFriendCheckInCardToCanvas(hk.canvas, {
      sessionImpacts: 100,
      desksDestroyed: 1,
      slamsPerSec: '7.5',
      finishTime: '13.3s',
      smashMode: true,
      culpritLabel: '開埋啲廢會',
      cardHeadline: '',
      cardFooterNote: '',
      shareText: '',
      locale: 'zh-HK',
    });
    expect(hk.texts).toContain('完成時間');
    expect(hk.texts).toContain('13.3s');
    expect(hk.texts).toContain('平均撳掣速度');
    expect(hk.texts).toContain('7.5 下/秒');
  });
});

describe('resignation share card footer threshold', () => {
  it('hides the "1 OF N" denominator below 10 daily presses and shows it at 10+', async () => {
    const low = makeRecordingCanvas();
    await renderShareCardToCanvas(low.canvas, {
      spice: 1,
      bossName: 'Alex',
      yourName: 'Jordan',
      subject: 'Resignation',
      body: 'I am moving on.',
      culpritLabel: null,
      wantToQuit24h: 3,
      locale: 'en',
    });
    expect(low.texts).toContain('FILED AT 4:47 PM');
    expect(low.texts.some((line) => line.includes('1 OF 3'))).toBe(false);

    const ten = makeRecordingCanvas();
    await renderShareCardToCanvas(ten.canvas, {
      spice: 1,
      bossName: 'Alex',
      yourName: 'Jordan',
      subject: 'Resignation',
      body: 'I am moving on.',
      culpritLabel: null,
      wantToQuit24h: 10,
      locale: 'en',
    });
    expect(ten.texts).toContain('1 OF 10 WHO WANTED TO QUIT TODAY');
  });
});
