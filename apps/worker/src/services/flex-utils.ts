/**
 * Flex Message の JSON から通知用テキスト（altText）を抽出する。
 * body 内の最初のテキスト要素を探し、見つからなければ「お知らせ」を返す。
 */
export function extractAltText(contents: Record<string, unknown>): string {
  try {
    const texts: string[] = [];
    collectTexts(contents, texts);
    if (texts.length > 0) {
      const alt = texts[0].slice(0, 100);
      return alt || 'お知らせ';
    }
  } catch {
    // ignore
  }
  return 'お知らせ';
}

function collectTexts(obj: unknown, out: string[]): void {
  if (out.length > 0) return;
  if (!obj || typeof obj !== 'object') return;

  if (Array.isArray(obj)) {
    for (const item of obj) {
      collectTexts(item, out);
      if (out.length > 0) return;
    }
    return;
  }

  const record = obj as Record<string, unknown>;

  // body 内のテキストを優先
  if (record.type === 'text' && typeof record.text === 'string' && record.text.trim()) {
    out.push(record.text.trim());
    return;
  }

  // body を優先して探索
  if (record.body) {
    collectTexts(record.body, out);
    if (out.length > 0) return;
  }

  if (record.contents) {
    collectTexts(record.contents, out);
    if (out.length > 0) return;
  }

  for (const val of Object.values(record)) {
    collectTexts(val, out);
    if (out.length > 0) return;
  }
}
