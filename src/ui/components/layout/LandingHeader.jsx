import { useEffect, useState } from 'react'
import landingIcon from '../../assets/landing-icon.svg'

export default function LandingHeader({ onFindRooms }) {
  const [activeSection, setActiveSection] = useState('')

  function scrollToSection(event, sectionId) {
    event.preventDefault()
    const section = document.getElementById(sectionId)
    if (!section) return

    window.history.replaceState(window.history.state, '', `#${sectionId}`)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  useEffect(() => {
    const sectionIds = ['about', 'stay', 'amenities', 'rates', 'gallery', 'reviews']
    const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean)
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((first, second) => first.boundingClientRect.top - second.boundingClientRect.top)
      if (visible[0]) setActiveSection(visible[0].target.id)
    }, { rootMargin: '-112px 0px -58% 0px', threshold: 0 })

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <header className="landing-header">
      <a className="landing-brand" href="#home" aria-label="Knock Homestay, trang chủ">
        <span>knock.</span>
        <small>HOMESTAY</small>
      </a>
      <nav className="landing-nav" aria-label="Điều hướng trang chủ">
        <a className={activeSection === 'about' ? 'active' : ''} aria-current={activeSection === 'about' ? 'location' : undefined} href="#about" onClick={(event) => scrollToSection(event, 'about')}>Giới thiệu</a>
        <a className={activeSection === 'stay' ? 'active' : ''} aria-current={activeSection === 'stay' ? 'location' : undefined} href="#stay" onClick={(event) => scrollToSection(event, 'stay')}>Chỗ ở</a>
        <a className={activeSection === 'amenities' ? 'active' : ''} aria-current={activeSection === 'amenities' ? 'location' : undefined} href="#amenities" onClick={(event) => scrollToSection(event, 'amenities')}>Tiện ích</a>
        <a className={activeSection === 'rates' ? 'active' : ''} aria-current={activeSection === 'rates' ? 'location' : undefined} href="#rates" onClick={(event) => scrollToSection(event, 'rates')}>Giá phòng</a>
        <a className={activeSection === 'gallery' ? 'active' : ''} aria-current={activeSection === 'gallery' ? 'location' : undefined} href="#gallery" onClick={(event) => scrollToSection(event, 'gallery')}>Hình ảnh</a>
        <a className={activeSection === 'reviews' ? 'active' : ''} aria-current={activeSection === 'reviews' ? 'location' : undefined} href="#reviews" onClick={(event) => scrollToSection(event, 'reviews')}>Cảm nhận</a>
      </nav>
      <button className="landing-header-cta" type="button" onClick={onFindRooms}>
        Tìm phòng <img src={landingIcon} alt="" />
      </button>
    </header>
  )
}
