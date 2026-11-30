// Stockage local du panel admin (IndexedDB) + compression des photos.
// Les données restent dans le navigateur : rien n'est envoyé sur Internet.
const DB = 'aurelys-admin'
const STORE = 'kv'

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function kvGet(key) {
  try {
    const db = await open()
    return await new Promise((resolve, reject) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key)
      q.onsuccess = () => resolve(q.result)
      q.onerror = () => reject(q.error)
    })
  } catch {
    return undefined
  }
}

export async function kvSet(key, value) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, 'readwrite')
    if (value === null || value === undefined) t.objectStore(STORE).delete(key)
    else t.objectStore(STORE).put(value, key)
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

// Réduit et compresse une photo (JPEG) pour garder le site rapide
export async function compressImage(file, max = 1400, quality = 0.82) {
  let bmp
  try {
    bmp = await createImageBitmap(file)
  } catch {
    // repli : lecture via une balise image
    const url = URL.createObjectURL(file)
    try {
      bmp = await new Promise((resolve, reject) => {
        const im = new Image()
        im.onload = () => resolve(im)
        im.onerror = reject
        im.src = url
      })
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const bw = bmp.naturalWidth || bmp.width
  const bh = bmp.naturalHeight || bmp.height
  const ratio = Math.min(1, max / Math.max(bw, bh))
  const w = Math.round(bw * ratio)
  const h = Math.round(bh * ratio)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()
  return canvas.toDataURL('image/jpeg', quality)
}
