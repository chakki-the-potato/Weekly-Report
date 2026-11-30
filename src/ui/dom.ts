export function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`화면 요소 #${id}를 찾을 수 없습니다. index.html의 id와 종류를 확인하세요.`);
  }
  return element;
}
