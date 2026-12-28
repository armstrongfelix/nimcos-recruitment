import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Footer from '../components/common/Footer'
import Navbar from '../components/common/Navbar'

// Shared layout for public pages: top navbar, page content and footer.
export default function PublicLayout() {
  const location = useLocation()
  const flash = location.state?.flash

  // Start each new page at the top of the window.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="app-shell">
      <Navbar />
      <main>
        {flash && (
          <div className="container flash-region">
            <div className="alert alert-success" role="status">
              {flash}
            </div>
          </div>
        )}
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
