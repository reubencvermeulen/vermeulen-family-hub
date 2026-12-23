const SHARE_DB_NAME = "vermeulen-family-hub-share";
const SHARE_STORE_NAME = "incomingFiles";
const SHARE_RECORD_ID = "latest-photo";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function openShareDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SHARE_STORE_NAME)) {
        database.createObjectStore(SHARE_STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeSharedPhoto(file) {
  const database = await openShareDatabase();

  await new Promise((resolve, reject) => {
    const transaction = database.transaction(SHARE_STORE_NAME, "readwrite");
    transaction.objectStore(SHARE_STORE_NAME).put({
      id: SHARE_RECORD_ID,
      blob: file,
      name: file.name || "shared-photo",
      type: file.type || "application/octet-stream",
      lastModified: file.lastModified || Date.now(),
      receivedAt: new Date().toISOString(),
    });

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });

  database.close();
}

async function handlePhotoShare(request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files");
    const image = files.find((file) =>
      file && typeof file.type === "string" && file.type.startsWith("image/")
    );

    if (!image) {
      return Response.redirect(
        new URL("/?shared=photo&shareError=no-image", self.location.origin),
        303
      );
    }

    await storeSharedPhoto(image);

    return Response.redirect(
      new URL("/?shared=photo", self.location.origin),
      303
    );
  } catch (error) {
    console.error("Family Hub could not receive the shared image:", error);
    return Response.redirect(
      new URL("/?shared=photo&shareError=receive-failed", self.location.origin),
      303
    );
  }
}

self.addEventListener("fetch", (event) => {
  const requestUrl = new URL(event.request.url);

  if (
    event.request.method === "POST" &&
    requestUrl.origin === self.location.origin &&
    requestUrl.pathname === "/share-target/"
  ) {
    event.respondWith(handlePhotoShare(event.request));
  }
});
