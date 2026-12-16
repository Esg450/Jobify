import { describe, expect, it } from 'vitest';
import { toCsv } from './csv.js';

describe('toCsv', () => {
  it('quotes separators and leaves ordinary values alone', () => {
    expect(toCsv([{ title: 'Engineer, "Core"', salary: -5 }], ['title', 'salary'])).toBe(
      'title,salary\r\n"Engineer, ""Core""",-5\r\n',
    );
  });

  it('stops spreadsheets from running text as a formula', () => {
    const rows = [{ title: '=HYPERLINK("http://evil.example")', tags: ['@home', 'remote'] }];
    expect(toCsv(rows, ['title', 'tags'])).toBe(
      'title,tags\r\n"\'=HYPERLINK(""http://evil.example"")",\'@home; remote\r\n',
    );
  });
});
