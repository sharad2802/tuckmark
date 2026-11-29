function area({ writesPerMinute = Infinity } = {}) {
  let data = {};
  let writes = [];
  const count = () => {
    const now = Date.now();
    writes = writes.filter((t) => now - t < 60_000);
    if (writes.length >= writesPerMinute) throw new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded');
    writes.push(now);
  };
  return {
    async get(keys) {
      if (keys == null) return structuredClone(data);
      const list = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(list.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]));
    },
    async set(items) {
      count();
      Object.assign(data, structuredClone(items));
    },
    async remove(keys) {
      count();
      for (const k of [].concat(keys)) delete data[k];
    },
    async clear() {
      data = {};
      writes = [];
    },
    dump: () => data
  };
}

globalThis.chrome = {
  storage: { local: area(), sync: area({ writesPerMinute: 120 }), session: area() }
};
