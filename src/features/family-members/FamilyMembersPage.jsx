
import React, { useEffect, useState } from "react";
import {
  getFamilyProfiles,
  addFamilyProfile,
  updateFamilyProfile,
} from "../../services/household/familyProfileService";
import { getNextBirthday } from "../../shared/utilities/familyDates";
import "./family-members.css";

function FamilyMembersPage({ householdId, onBack }) {
  const avatarOptions = [
    "😊", "🦊", "🐻", "🐼", "🐸", "🐱",
    "🐶", "🦁", "🐨", "🐰", "🦄", "🌻",
  ];

  const emptyForm = {
    display_name: "",
    date_of_birth: "",
    avatar: "😊",
  };

  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingProfile, setEditingProfile] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfiles() {
      try {
        setLoading(true);
        setError("");
        const data = await getFamilyProfiles(householdId);
        setProfiles(data);
      } catch (err) {
        setError(err.message || "Unable to load family members.");
      } finally {
        setLoading(false);
      }
    }

    loadProfiles();
  }, [householdId]);

  function openAddForm() {
    setEditingProfile(null);
    setFormData({ ...emptyForm });
    setError("");
    setShowForm(true);
  }

  function openEditForm(profile) {
    setEditingProfile(profile);
    setFormData({
      display_name: profile.display_name,
      date_of_birth: profile.date_of_birth || "",
      avatar: profile.avatar || "😊",
    });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingProfile(null);
    setFormData({ ...emptyForm });
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!formData.display_name.trim()) {
      setError("Please enter a name.");
      return;
    }

    setSaving(true);
    setError("");

    const profileData = {
      household_id: householdId,
      display_name: formData.display_name.trim(),
      date_of_birth: formData.date_of_birth || null,
      avatar: formData.avatar,
    };

    try {
      if (editingProfile) {
        await updateFamilyProfile(
          editingProfile.id,
          householdId,
          {
            display_name: profileData.display_name,
            date_of_birth: profileData.date_of_birth,
            avatar: profileData.avatar,
          }
        );
      } else {
        await addFamilyProfile(profileData);
      }

      setProfiles(await getFamilyProfiles(householdId));
      closeForm();
    } catch (err) {
      setError(err.message || "Unable to save this family member.");
    } finally {
      setSaving(false);
    }
  }

  function formatBirthday(date) {
    if (!date) return "Birthday not set";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      undefined,
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  }

  function getBirthdayMessage(date) {
    const days = getNextBirthday(date);

    if (days === null) return "";
    if (days === 0) return "🎂 Birthday today!";
    if (days === 1) return "🎈 Birthday tomorrow!";

    return `🎈 ${days} days until next birthday`;
  }

  return (
    <section className="family-members-page">
      <button className="secondary-button" onClick={onBack}>
        ← Back to Settings
      </button>

      <div className="family-members-heading">
        <div>
          <div className="eyebrow">HOUSEHOLD</div>
          <h1 className="hub-page-title">Family Members</h1>
          <p>Manage your children's names, birthdays and avatars.</p>
        </div>

        {!showForm && (
          <button className="primary-button" onClick={openAddForm}>
            + Add Family Member
          </button>
        )}
      </div>

      {showForm && (
        <div className="family-member-form-card">
          <h2>
            {editingProfile ? "Edit Family Member" : "Add Family Member"}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="family-form-field">
              <label htmlFor="family-member-name">Name</label>
              <input
                id="family-member-name"
                type="text"
                value={formData.display_name}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    display_name: event.target.value,
                  })
                }
                placeholder="Enter name"
                required
              />
            </div>

            <div className="family-form-field">
              <label htmlFor="family-member-birthday">
                Date of Birth
              </label>
              <input
                id="family-member-birthday"
                type="date"
                value={formData.date_of_birth}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    date_of_birth: event.target.value,
                  })
                }
              />
            </div>

            <div className="family-form-field">
              <label>Choose an Avatar</label>

              <div className="family-avatar-picker">
                {avatarOptions.map((avatar) => (
                  <button
                    key={avatar}
                    type="button"
                    className={`family-avatar-option ${
                      formData.avatar === avatar ? "selected" : ""
                    }`}
                    onClick={() =>
                      setFormData({ ...formData, avatar })
                    }
                    aria-label={`Choose ${avatar} avatar`}
                    aria-pressed={formData.avatar === avatar}
                  >
                    {avatar}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="family-form-error">{error}</p>
            )}

            <div className="family-form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingProfile
                    ? "Save Changes"
                    : "Add Family Member"}
              </button>
            </div>
          </form>
        </div>
      )}

      {!showForm && error && (
        <div className="family-page-error">{error}</div>
      )}

      {loading ? (
        <div className="family-empty-state">
          Loading family members...
        </div>
      ) : profiles.length === 0 ? (
        <div className="family-empty-state">
          <div className="family-empty-icon">👨‍👩‍👧‍👦</div>
          <h2>No family members added yet</h2>
          <p>Add your children's profiles to get started.</p>

          {!showForm && (
            <button
              className="primary-button"
              onClick={openAddForm}
            >
              + Add First Family Member
            </button>
          )}
        </div>
      ) : (
        <div className="family-members-list">
          {profiles.map((profile) => (
            <div className="family-member-card" key={profile.id}>
              <div className="family-member-avatar">
                {profile.avatar || "😊"}
              </div>

              <div className="family-member-details">
                <h2>{profile.display_name}</h2>
                <p>{formatBirthday(profile.date_of_birth)}</p>

                {getBirthdayMessage(profile.date_of_birth) && (
                  <p className="family-birthday-message">
                    {getBirthdayMessage(profile.date_of_birth)}
                  </p>
                )}
              </div>

              <button
                className="secondary-button family-edit-button"
                onClick={() => openEditForm(profile)}
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default FamilyMembersPage;
