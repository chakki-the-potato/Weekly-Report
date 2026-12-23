/** Stores a value the game can go on without, and tells whether the browser took it. */
export function tryStore(name: string, value: string): boolean {
  try {
    localStorage.setItem(name, value);
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    console.warn('storage.write_failed', { name, length: value.length, reason: error.name, detail: error.message });
    return false;
  }
  return true;
}
