const DRAFT_DATABASE = 'teach-easy-drafts'
const DRAFT_STORE = 'drafts'
const LOCAL_STORAGE_LIMIT = 2 * 1024 * 1024

type StoredDraft<T> = { key: string; value: T }

function openDraftDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB is unavailable in this browser.'))
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DRAFT_DATABASE, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DRAFT_STORE)) {
        request.result.createObjectStore(DRAFT_STORE, { keyPath: 'key' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open local draft storage.'))
  })
}

export async function readDraft<T>(key: string): Promise<T | null> {
  const local = localStorage.getItem(key)
  if (local !== null) return JSON.parse(local) as T
  if (typeof indexedDB === 'undefined') return null
  const database = await openDraftDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DRAFT_STORE, 'readonly')
    const request = transaction.objectStore(DRAFT_STORE).get(key) as IDBRequest<StoredDraft<T> | undefined>
    request.onsuccess = () => resolve(request.result?.value ?? null)
    request.onerror = () => reject(request.error ?? new Error('Could not restore the local draft.'))
    transaction.oncomplete = () => database.close()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not restore the local draft.'))
  })
}

export async function writeDraft<T>(key: string, value: T): Promise<'local' | 'indexeddb'> {
  const serialized = JSON.stringify(value)
  if (serialized.length * 2 <= LOCAL_STORAGE_LIMIT) {
    localStorage.setItem(key, serialized)
    return 'local'
  }
  const database = await openDraftDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(DRAFT_STORE, 'readwrite')
    transaction.objectStore(DRAFT_STORE).put({ key, value } satisfies StoredDraft<T>)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the large local draft.'))
  }).finally(() => database.close())
  localStorage.removeItem(key)
  return 'indexeddb'
}

export async function clearUserDrafts(userId: string): Promise<void> {
  const prefix = `teach-easy:${userId}:`
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index)
    if (key?.startsWith(prefix)) localStorage.removeItem(key)
  }
  if (typeof indexedDB === 'undefined') return
  const database = await openDraftDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(DRAFT_STORE, 'readwrite')
    const store = transaction.objectStore(DRAFT_STORE)
    const request = store.openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      const draft = cursor.value as StoredDraft<unknown>
      if (draft.key.startsWith(prefix)) cursor.delete()
      cursor.continue()
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear local drafts for this account.'))
  }).finally(() => database.close())
}
