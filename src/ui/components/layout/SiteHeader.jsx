export default function SiteHeader({ activeItem = 'rooms', onHomeClick, onRoomsClick, onPolicyClick, onContactClick }) {
  return (
    <header className="site-header">
      <a className="brand" href="#home" aria-label="Knock Homestay, trang chủ">
        <span className="brand-name">knock.</span>
        <span className="brand-caption">HOMESTAY</span>
      </a>
      <nav className="main-nav" aria-label="Điều hướng chính">
        <a href="#home" onClick={onHomeClick ? (event) => { event.preventDefault(); onHomeClick() } : undefined}>Trang chủ</a>
        <a className={activeItem === 'rooms' ? 'active' : ''} href="#rooms" aria-current={activeItem === 'rooms' ? 'page' : undefined} onClick={onRoomsClick ? (event) => { event.preventDefault(); onRoomsClick() } : undefined}>Phòng</a>
        <a className={activeItem === 'policy' ? 'active' : ''} href="#policy" aria-current={activeItem === 'policy' ? 'page' : undefined} onClick={onPolicyClick ? (event) => { event.preventDefault(); onPolicyClick() } : undefined}>Chính sách</a>
        <a className={activeItem === 'contact' ? 'active' : ''} href="#contact" aria-current={activeItem === 'contact' ? 'page' : undefined} onClick={onContactClick ? (event) => { event.preventDefault(); onContactClick() } : undefined}>Liên hệ</a>
      </nav>
    </header>
  )
}
