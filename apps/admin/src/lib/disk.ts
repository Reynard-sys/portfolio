/** A few drawers in the browser's own database. They survive closing the app and work offline. */
const open = (() => {
  let ready: Promise<IDBDatabase> | null = null;
  return () => (ready ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("portfolio-admin", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
      request.result.createObjectStore("files");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { ready = null; reject(request.error); };
  }));
})();

type Drawer = "state" | "files";
async function run<T>(drawer: Drawer, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await open();
  return new Promise((resolve, reject) => {
    const change = base.transaction(drawer, mode);
    const request = work(change.objectStore(drawer));
    change.oncomplete = () => resolve(request.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}
export const read = <T,>(drawer: Drawer, key: string) => run<T | undefined>(drawer, "readonly", (s) => s.get(key));
export const write = (drawer: Drawer, key: string, value: unknown) => run(drawer, "readwrite", (s) => s.put(value, key));
export const remove = (drawer: Drawer, key: string) => run(drawer, "readwrite", (s) => s.delete(key));
export const keys = async (drawer: Drawer) => (await run(drawer, "readonly", (s) => s.getAllKeys())).map(String);
export async function wipe() {
  await run("state", "readwrite", (s) => s.clear());
  await run("files", "readwrite", (s) => s.clear());
}
