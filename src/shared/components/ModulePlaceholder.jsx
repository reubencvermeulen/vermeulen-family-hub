import React from "react";

function ModulePlaceholder({ page, navigateTo }) {
  return (
    <section className="placeholder-page">
      <div className="placeholder-icon">{page?.icon}</div>
      <div className="eyebrow">FAMILY HUB MODULE</div>
      <h1 className="hub-page-title">{page?.label}</h1>
      <p>
        This part of the Family Hub is not built yet.
        We'll develop it as part of our project roadmap.
      </p>
      <button className="primary-button" onClick={() => navigateTo("dashboard")}>
        Back to Dashboard
      </button>
    </section>
  );
}


export default ModulePlaceholder;
