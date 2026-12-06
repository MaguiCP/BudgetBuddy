// Data lives in memory for now, so a per-process counter is enough to keep
// every id unique. Date.now()-based ids could repeat within one millisecond.
// A database will generate ids once persistence is added.
let lastId = 0;

export const nextId = () => {
  lastId += 1;
  return lastId;
};
