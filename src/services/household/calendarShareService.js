import { supabase } from "../supabase/client";

const SHARE_BUCKET = "calendar-shares";
const MAX_IMAGE_SIZE = 15 * 1024 * 1024;
const SHARE_DATABASE = "vermeulen-family-hub-share";
const SHARE_STORE = "incomingFiles";
const SHARE_RECORD_ID = "latest-photo";

function openShareDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DATABASE, 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SHARE_STORE)) {
        database.createObjectStore(SHARE_STORE, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getStoredSharedPhoto() {
  const database = await openShareDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SHARE_STORE, "readonly");
      const request = transaction.objectStore(SHARE_STORE).get(SHARE_RECORD_ID);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

export async function clearStoredSharedPhoto() {
  const database = await openShareDatabase();

  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(SHARE_STORE, "readwrite");
      transaction.objectStore(SHARE_STORE).delete(SHARE_RECORD_ID);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function fileExtension(file) {
  const knownTypes = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "heic",
    "image/heif": "heif",
  };

  if (knownTypes[file.type]) return knownTypes[file.type];

  const nameExtension = file.name?.split(".").pop()?.toLowerCase();
  return nameExtension && /^[a-z0-9]{2,5}$/.test(nameExtension)
    ? nameExtension
    : "img";
}

export async function createCalendarPhotoApproval({
  householdId,
  userId,
  file,
}) {
  if (!householdId || !userId) {
    throw new Error("Your signed-in household could not be identified.");
  }

  if (!file || !file.type?.startsWith("image/")) {
    throw new Error("The shared item is not a supported image.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Please share an image smaller than 15 MB.");
  }

  const uniqueId = globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const imagePath = `${householdId}/${uniqueId}.${fileExtension(file)}`;

  const { error: uploadError } = await supabase.storage
    .from(SHARE_BUCKET)
    .upload(imagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data, error: approvalError } = await supabase
    .from("calendar_pending_approvals")
    .insert({
      household_id: householdId,
      source_type: "photo",
      original_subject: file.name || "Shared photo",
      original_image_path: imagePath,
      proposed_event: {},
      status: "pending",
      created_by: userId,
    })
    .select()
    .single();

  if (approvalError) {
    const { error: cleanupError } = await supabase.storage
      .from(SHARE_BUCKET)
      .remove([imagePath]);

    if (cleanupError) {
      console.warn("Could not remove an image after its approval record failed:", cleanupError);
    }

    throw new Error(`The image uploaded, but its approval could not be saved: ${approvalError.message}`);
  }

  await clearStoredSharedPhoto();
  return data;
}
