
import React, { useState } from "react";
import FamilyMembersPage from "../family-members/FamilyMembersPage";

function SettingsPage({ householdId }) {
  const [showFamilyMembers, setShowFamilyMembers] = useState(false);

  if (showFamilyMembers) {
    return (
      <FamilyMembersPage
        householdId={householdId}
        onBack={() => setShowFamilyMembers(false)}
      />
    );
  }

  return (
    <section className="placeholder-page">
      <div className="placeholder-icon">⚙</div>
      <div className="eyebrow">FAMILY HUB</div>
      <h1>Settings</h1>
      <p>
        Manage your household information and family preferences.
      </p>

      <div className="settings-section">
        <h2>Family</h2>
        <p>
          Manage family members, birthdays and profile information.
        </p>

        <button
          className="primary-button"
          onClick={() => setShowFamilyMembers(true)}
        >
          Manage Family Members →
        </button>
      </div>
    </section>
  );
}

export default SettingsPage;
