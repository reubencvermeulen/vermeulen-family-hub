
export default function Header({ onOpenMobileMenu }) {
  return (
    <header className="topbar">
      <button
        className="menu-button"
        aria-label="Open navigation"
        onClick={onOpenMobileMenu}
      >
        ☰
      </button>
    </header>
  );
}
