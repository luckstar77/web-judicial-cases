import { describe, expect, it } from 'vitest';
import { createTextElement } from './dom';

describe('createTextElement', () => {
  it('keeps the text as it is', () => {
    expect(createTextElement('山腳斷層（第二類・推測或隱伏）').textContent).toBe('山腳斷層（第二類・推測或隱伏）');
  });

  it('renders markup from upstream data as text instead of elements', () => {
    const element = createTextElement('<img src=x onerror="alert(1)">斷層');

    expect(element.children).toHaveLength(0);
    expect(element.textContent).toBe('<img src=x onerror="alert(1)">斷層');
    expect(element.innerHTML).toContain('&lt;img');
  });
});
