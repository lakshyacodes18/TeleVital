import { Link } from 'react-router-dom'
import { Container } from './Container.tsx'
import { Logo } from './Logo.tsx'

export function Footer() {
  // Smooth-scrolls to in-page section if currently on the page
  const handleSectionScroll = (href: string) => {
    const sectionId = href.startsWith('/') ? href.slice(1) : ''
    if (sectionId) {
      const el = document.getElementById(sectionId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }

  return (
    <footer className="border-t border-line bg-primary pt-20 pb-16 lg:pt-28 lg:pb-20 text-white">
      <Container>
        {/* Main multi-column footer grid with generous spacing */}
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-12 lg:gap-8 xl:gap-12">
          {/* Brand Column (4 columns on desktop) */}
          <div className="sm:col-span-2 md:col-span-4 lg:col-span-4">
            <Logo inverted />
            <p className="mt-4 max-w-xs text-base leading-relaxed text-white/80">
              Specialist care for every health centre.
            </p>
          </div>

          {/* Services Column (2 columns on desktop) */}
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
            <h3 className="font-sans text-base font-semibold text-white tracking-wide">
              Services
            </h3>
            <ul className="mt-5 space-y-3.5 text-[15px]">
              <li>
                <span className="flex items-center justify-between gap-2 text-white/90">
                  <span>Emergency referral</span>
                  <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary-dark">Soon</span>
                </span>
              </li>
              <li>
                <span className="flex items-center justify-between gap-2 text-white/90">
                  <span>Specialist advice</span>
                  <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary-dark">Soon</span>
                </span>
              </li>
              <li>
                <span className="flex items-center justify-between gap-2 text-white/90">
                  <span>Prescriptions</span>
                  <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary-dark">Soon</span>
                </span>
              </li>
              <li>
                <span className="flex items-center justify-between gap-2 text-white/90">
                  <span>Transfers and ambulance</span>
                  <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary-dark">Soon</span>
                </span>
              </li>
              <li>
                <span className="flex items-center justify-between gap-2 text-white/90">
                  <span>Follow-up care</span>
                  <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary-dark">Soon</span>
                </span>
              </li>
            </ul>
          </div>

          {/* Who it's for Column (2 columns on desktop) */}
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
            <h3 className="font-sans text-base font-semibold text-white tracking-wide">
              Who it’s for
            </h3>
            <ul className="mt-5 space-y-3.5 text-[15px]">
              <li>
                <Link
                  to="/people"
                  onClick={() => handleSectionScroll('/people')}
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Nurses and ANMs
                </Link>
              </li>
              <li>
                <Link
                  to="/people"
                  onClick={() => handleSectionScroll('/people')}
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Medical officers
                </Link>
              </li>
              <li>
                <Link
                  to="/people"
                  onClick={() => handleSectionScroll('/people')}
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Specialists
                </Link>
              </li>
              <li>
                <Link
                  to="/people"
                  onClick={() => handleSectionScroll('/people')}
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  District officers
                </Link>
              </li>
            </ul>
          </div>

          {/* Locations Column (2 columns on desktop) - suggested clean text list matching image 2 */}
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
            <h3 className="font-sans text-base font-semibold text-white tracking-wide">
              Locations
            </h3>
            <ul className="mt-5 space-y-3.5 text-[15px]">
              <li>
                <span className="text-white/80">Specialist hub hospitals</span>
              </li>
              <li>
                <span className="text-white/80">District civil hospitals</span>
              </li>
              <li>
                <span className="text-white/80">Community health centres</span>
              </li>
              <li>
                <span className="text-white/80">Primary health centres</span>
              </li>
              <li>
                <span className="text-white/80">Sub-centre clinics</span>
              </li>
            </ul>
          </div>

          {/* Resources Column (2 columns on desktop) */}
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
            <h3 className="font-sans text-base font-semibold text-white tracking-wide">
              Resources
            </h3>
            <ul className="mt-5 space-y-3.5 text-[15px]">
              <li>
                <Link
                  to="/how"
                  onClick={() => handleSectionScroll('/how')}
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  How it works
                </Link>
              </li>
              <li>
                <Link
                  to="/faq"
                  onClick={() => handleSectionScroll('/faq')}
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Frequently asked questions
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Privacy notice
                </Link>
              </li>
              <li>
                <Link
                  to="/grievance"
                  className="text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Grievance contact
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom divider and sub-bar with generous margin */}
        <div className="mt-20 flex flex-col items-center justify-between gap-6 border-t border-white/15 pt-8 text-sm text-white/70 sm:flex-row lg:mt-24">
          <div className="flex flex-wrap items-center gap-8 sm:gap-10">
            <Link
              to="/privacy"
              className="transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Privacy notice
            </Link>
            <Link
              to="/grievance"
              className="transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Grievance contact
            </Link>
            <Link
              to="/how"
              onClick={() => handleSectionScroll('/how')}
              className="transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              How it works
            </Link>
          </div>

          <div className="text-xs text-white/60">
            © TeleVital
          </div>
        </div>
      </Container>
    </footer>
  )
}
