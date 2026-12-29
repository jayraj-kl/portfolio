import { useSyncExternalStore } from "react";

const NONE: readonly string[] = [];

// A list of ticked ids kept in this browser. The page is open to anyone with the address, so a
// shared copy could be changed by anyone. It still works for the visit when storage is blocked.
function createTicks(storageKey: string) {
  let ids: readonly string[] | null = null;
  const listeners = new Set<() => void>();

  function read(): readonly string[] {
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : NONE;
    } catch {
      return NONE;
    }
  }

  const get = () => (ids ??= read());
  const emit = () => listeners.forEach((listener) => listener());

  // Another tab changed the ticks; a null key means its storage was cleared.
  function onStorage(event: StorageEvent) {
    if (event.key !== null && event.key !== storageKey) return;
    ids = read();
    emit();
  }

  function subscribe(listener: () => void) {
    if (listeners.size === 0) window.addEventListener("storage", onStorage);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) window.removeEventListener("storage", onStorage);
    };
  }

  return {
    toggle(id: string) {
      const before = get();
      ids = before.includes(id) ? before.filter((other) => other !== id) : [...before, id];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(ids));
      } catch {
        // Storage is blocked or full: the tick lasts until the page closes.
      }
      emit();
    },
    use: () => useSyncExternalStore(subscribe, get, () => NONE),
  };
}

const days = createTicks("goals:done-days");
const tasks = createTicks("goals:done-tasks");

export const toggleDay = days.toggle;
export const useDoneDays = days.use;
export const toggleTask = tasks.toggle;
export const useDoneTasks = tasks.use;
