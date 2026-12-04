/**
 * 以純文字節點呈現內容。Leaflet 的 tooltip／popup 會把字串當成 HTML 插入，
 * 而斷層名稱等文字來自上游圖資，不能讓其中的標記被瀏覽器解析執行。
 */
export const createTextElement = (text: string): HTMLElement => {
  const element = document.createElement('span');
  element.textContent = text;
  return element;
};
