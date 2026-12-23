import { useEffect, useState } from "react";
import {
  clearStoredSharedPhoto,
  createCalendarPhotoApproval,
  getStoredSharedPhoto,
} from "../../services/household/calendarShareService";
import "./sharedPhotoIntake.css";

function SharedPhotoIntake({ householdId, userId, onClose, onOpenCalendar }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [shareError] = useState(() =>
    new URLSearchParams(window.location.search).get("shareError") || ""
  );

  useEffect(() => {
    let active = true;

    async function loadSharedPhoto() {
      try {
        const record = await getStoredSharedPhoto();
        if (!active) return;

        if (record?.blob) {
          const sharedFile = new File(
            [record.blob],
            record.name || "shared-photo",
            {
              type: record.type || record.blob.type || "image/jpeg",
              lastModified: record.lastModified || Date.now(),
            }
          );
          setFile(sharedFile);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not retrieve the shared image.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSharedPhoto();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file || saving) return;

    setSaving(true);
    setError("");

    try {
      await createCalendarPhotoApproval({ householdId, userId, file });
      setSuccess(true);
    } catch (saveError) {
      setError(saveError.message || "Could not add this image to the approval inbox.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDiscard() {
    try {
      await clearStoredSharedPhoto();
    } catch (clearError) {
      console.warn("Could not clear the locally shared image:", clearError);
    }
    onClose();
  }

  return (
    <main className="shared-photo-page">
      <section className="shared-photo-card">
        <div className="shared-photo-eyebrow">VERMEULEN FAMILY HUB</div>
        <h1>{success ? "Photo added" : "Add a shared photo"}</h1>
        <p className="shared-photo-intro">
          {success
            ? "Your image is now waiting in the Family Calendar approval inbox. No event has been created yet."
            : "Review the screenshot or photo before adding it to the Family Calendar approval inbox."}
        </p>

        {loading ? (
          <div className="shared-photo-message">Retrieving your shared image...</div>
        ) : success ? (
          <div className="shared-photo-success">
            <div className="shared-photo-success-mark" aria-hidden="true">✓</div>
            <strong>Added to Pending Approvals</strong>
            <button type="button" className="shared-photo-primary" onClick={onOpenCalendar}>
              Open Family Calendar
            </button>
          </div>
        ) : file ? (
          <form onSubmit={handleSubmit}>
            <div className="shared-photo-preview-wrap">
              <img className="shared-photo-preview" src={previewUrl} alt="Photo shared to Family Hub" />
            </div>
            <div className="shared-photo-file-name">{file.name}</div>
            <div className="shared-photo-file-size">
              {(file.size / (1024 * 1024)).toFixed(2)} MB
            </div>
            {error && <div className="shared-photo-error" role="alert">{error}</div>}
            <div className="shared-photo-actions">
              <button type="button" className="shared-photo-secondary" onClick={handleDiscard} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="shared-photo-primary" disabled={saving}>
                {saving ? "Uploading photo..." : "Add to Pending Approvals"}
              </button>
            </div>
          </form>
        ) : (
          <div className="shared-photo-message">
            {shareError === "no-image"
              ? "No image was included in the share. Please try sharing the photo again."
              : shareError === "receive-failed"
                ? "The Hub couldn't receive that image. Please open the app and try sharing again."
                : error || "No shared image was found. Please try sharing the photo again."}
            <div className="shared-photo-actions">
              <button type="button" className="shared-photo-primary" onClick={onClose}>Return to Family Hub</button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

export default SharedPhotoIntake;
