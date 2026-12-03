import { Navigate, Route, Routes, useLocation } from 'react-router'
import Navbar from './components/Navbar.jsx'
import Home from './pages/Home.jsx'
import ExploreCompanies from './pages/ExploreCompanies.jsx'
import CompanyDetails from './pages/CompanyDetails.jsx'
import Recommendations from './pages/Recommendations.jsx'
import MatchDetails from './pages/MatchDetails.jsx'
import Profile from './pages/Profile.jsx'
import './App.css'

function StudentProfileRedirect() {
  const location = useLocation()
  return (
    <Navigate
      to={{ pathname: '/profile', search: location.search }}
      replace
    />
  )
}

function App() {
  return (
    <div className="page-shell">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/companies" element={<ExploreCompanies />} />
        <Route path="/companies/:companySlug" element={<CompanyDetails />} />
        <Route
          path="/matching-profile"
          element={<Navigate to="/profile?tab=matching" replace />}
        />
        <Route path="/student-profile" element={<StudentProfileRedirect />} />
        <Route path="/recommendations" element={<Recommendations />} />
        <Route
          path="/recommendations/:companySlug/details"
          element={<MatchDetails />}
        />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </div>
  )
}

export default App
