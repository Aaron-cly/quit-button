import { describe, expect, it } from 'vitest';
import { CULPRITS } from '../data/culprits';
import { TEMPLATES, renderLetter } from '../data/templates';
import { VALID_CULPRITS, VALID_SPICE_LEVELS } from '../types/protocol';

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

describe('Resignation 36-template matrix', () => {
  it('contains exactly 36 unique culprit x spice templates', () => {
    expect(TEMPLATES.length).toBe(36);
    expect(CULPRITS.length).toBe(8);

    const keys = new Set(TEMPLATES.map((t) => `${t.culprit}:${t.spice}`));
    expect(keys.size).toBe(36);

    for (const culprit of VALID_CULPRITS) {
      for (const spice of VALID_SPICE_LEVELS) {
        expect(keys.has(`${culprit}:${spice}`)).toBe(true);
      }
    }
  });

  it('keeps every rendered template strictly within 35-95 words and resolves all placeholders', () => {
    for (const culprit of VALID_CULPRITS) {
      for (const spice of VALID_SPICE_LEVELS) {
        const rendered = renderLetter({
          culprit,
          spice,
          bossName: 'Alex',
          yourName: 'Jordan',
          lastDay: 'May 1, 2026',
        });

        expect(rendered.subject).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(rendered.body).not.toMatch(/\{[a-zA-Z]+\}/);

        const words = countWords(rendered.body);
        expect(
          words,
          `Expected ${culprit}:L${spice} to have 35-95 words, got ${words}`,
        ).toBeGreaterThanOrEqual(35);
        expect(
          words,
          `Expected ${culprit}:L${spice} to have 35-95 words, got ${words}`,
        ).toBeLessThanOrEqual(95);
      }
    }
  });

  it('places the lastDay phrase at the end of the final body paragraph for every template', () => {
    for (const template of TEMPLATES) {
      const paragraphs = template.body.split('\n\n');
      expect(paragraphs.length).toBe(4);
      expect(paragraphs[1]).not.toContain('{lastDay}');
      expect(paragraphs[2]).toMatch(/\{lastDay\}\.$/);
    }
  });

  it('cleanly substitutes customReason with terminal punctuation', () => {
    const rendered = renderLetter({
      culprit: 'pointless-meeting',
      spice: 2,
      bossName: 'Morgan',
      yourName: 'Casey',
      lastDay: 'June 12, 2026',
      customReason: 'The daily 90-minute standup finally broke me',
    });

    expect(rendered.body).toContain('Morgan');
    expect(rendered.body).toContain('Casey');
    expect(rendered.body).toContain('June 12, 2026');
    expect(rendered.body).toContain('The daily 90-minute standup finally broke me.');
  });
});
