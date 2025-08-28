import './App.css';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from './Pages/Home/Home/Home';
import Explore from './Pages/Explore/Explore';
import Login from './Pages/Authentication/Login/Login/Login';
import Register from './Pages/Authentication/Register/Register';
import Dashboard from './Pages/Dashboard/Dashboard/Dashboard';
import PrivateRoute from './Pages/Shared/PrivateRoute/PrivateRoute';
import Purchase from './Pages/Purchase/Purchase';
import AuthProvider from './Context/AuthProvider';
import NotFound from './Pages/NotFound/NotFound';
import SearchResults from '../src/Pages/Home/medicines/SearchResult';
import Doctors from './Pages/DoctorPortal/Doctors';
import BookAppointment from '../src/Pages/DoctorPortal/BookAppointment/BookAppointment';

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/search/:query" element={<SearchResults />} />
            <Route path="/book/:id" element={<BookAppointment />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route 
              path="/dashboard/*" 
              element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              } 
            />
            <Route 
    path="/purchase" 
    element={
        <PrivateRoute>
            <Purchase />
        </PrivateRoute>
    } 
/>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Router>
      </AuthProvider>
    </div>
  );
}

export default App;