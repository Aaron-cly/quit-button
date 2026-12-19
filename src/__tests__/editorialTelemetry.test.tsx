import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EditorialTelemetry } from '../components/EditorialTelemetry';
import { PRESENCE_THRESHOLD } from '../config';
import type { Locale } from '../i18n';
import { I18nProvider } from '../i18n/context';

function renderTelemetry(
  props: Partial<Parameters<typeof EditorialTelemetry>[0]> = {},
  locale: Locale = 'en',
): string {
  return renderToStaticMarkup(
    <I18nProvider locale={locale} onChangeLocale={() => {}}>
      <EditorialTelemetry
        wantToQuit24h={128}
        allTimePresses={4567}
        activeUsers={null}
        lastSignalAt={Date.now()}
        recentEvents={[]}
        topCulprits={[]}
        selectedCulprit={null}
        {...props}
      />
    </I18nProvider>,
  );
}

describe('EditorialTelemetry counters', () => {
  it('shows only 24h count and total presses below PRESENCE_THRESHOLD', () => {
    const htmlNull = renderTelemetry({ activeUsers: null });
    expect(htmlNull).toContain('id="counter-quit"');
    expect(htmlNull).toContain('id="counter-all-time"');
    expect(htmlNull).not.toContain('id="counter-active-users"');
    expect(htmlNull).toContain('grid-cols-2');

    const htmlBelow = renderTelemetry({ activeUsers: PRESENCE_THRESHOLD - 1 });
    expect(htmlBelow).not.toContain('id="counter-active-users"');
    expect(htmlBelow).toContain('grid-cols-2');
  });

  it('displays 24h count, total presses, and active users on the right once threshold is reached', () => {
    const html = renderTelemetry({
      wantToQuit24h: 128,
      allTimePresses: 4567,
      activeUsers: PRESENCE_THRESHOLD,
    });

    const quitIdx = html.indexOf('id="counter-quit"');
    const allTimeIdx = html.indexOf('id="counter-all-time"');
    const activeIdx = html.indexOf('id="counter-active-users"');

    expect(quitIdx).toBeGreaterThan(-1);
    expect(allTimeIdx).toBeGreaterThan(quitIdx);
    expect(activeIdx).toBeGreaterThan(allTimeIdx);
    expect(html).toContain('grid-cols-3');
    expect(html).toContain(`>${PRESENCE_THRESHOLD.toLocaleString('en-US')}<`);
    expect(html).toContain('Clicking the button right now');
  });

  it('renders formatted large active user counts and localized labels for zh-HK and zh-TW', () => {
    const hkHtml = renderTelemetry({ activeUsers: 1234 }, 'zh-HK');
    expect(hkHtml).toContain('id="counter-active-users"');
    expect(hkHtml).toContain('>1,234<');
    expect(hkHtml).toContain('呢刻撳緊掣嘅打工仔');

    const twHtml = renderTelemetry({ activeUsers: 42 }, 'zh-TW');
    expect(twHtml).toContain('id="counter-active-users"');
    expect(twHtml).toContain('>42<');
    expect(twHtml).toContain('此刻正在拍按鈕的人');
  });

  it('keeps cold-start message before any presses exist', () => {
    const html = renderTelemetry({
      wantToQuit24h: 0,
      allTimePresses: 0,
      activeUsers: PRESENCE_THRESHOLD + 2,
    });

    expect(html).toContain('id="telemetry-cold-start"');
    expect(html).not.toContain('id="counter-active-users"');
  });
});
