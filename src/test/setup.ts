function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  const proto = Object.create(null) as Storage;
  Object.defineProperties(proto, {
    length: { get: () => store.size, configurable: true },
    clear: { value: () => store.clear(), writable: true, configurable: true },
    getItem: {
      value: (k: string) => (store.has(String(k)) ? store.get(String(k))! : null),
      writable: true,
      configurable: true,
    },
    key: {
      value: (i: number) => Array.from(store.keys())[i] ?? null,
      writable: true,
      configurable: true,
    },
    removeItem: {
      value: (k: string) => { store.delete(String(k)); },
      writable: true,
      configurable: true,
    },
    setItem: {
      value: (k: string, v: string) => { store.set(String(k), String(v)); },
      writable: true,
      configurable: true,
    },
  });

  return new Proxy(Object.create(proto) as Storage, {
    ownKeys(target) {
      return [...new Set([...Reflect.ownKeys(target), ...store.keys()])];
    },
    getOwnPropertyDescriptor(target, prop) {
      const own = Reflect.getOwnPropertyDescriptor(target, prop);
      if (own) return own;
      if (typeof prop === 'string' && store.has(prop)) {
        return { enumerable: true, configurable: true, value: store.get(prop) };
      }
      return undefined;
    },
    get(target, prop, receiver): unknown {
      if (prop in target) return Reflect.get(target, prop, receiver) as unknown;
      if (typeof prop === 'string' && store.has(prop)) return store.get(prop);
      return undefined;
    },
  });
}

if (typeof window !== 'undefined') {
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    const desc = Object.getOwnPropertyDescriptor(globalThis, key);
    const hasWorkingStorage =
      desc !== undefined
      && desc.get === undefined
      && typeof (desc.value as Storage | undefined)?.getItem === 'function';
    if (!hasWorkingStorage) {
      Object.defineProperty(globalThis, key, {
        value: createMemoryStorage(),
        configurable: true,
        writable: true,
      });
    }
  }
}
