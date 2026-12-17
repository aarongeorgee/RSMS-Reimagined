// The same academic service runs against SQLite in development and D1 in production.
export function sqliteAdapter(db) {
 return {
  prepare(sql) {
   let args=[];
   return {
    bind(...values) { args=values; return this; },
    async first() { return db.prepare(sql).get(...args)||null; },
    async all() { return {results:db.prepare(sql).all(...args)}; },
    async run() { return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}; },
   };
  },
 };
}
