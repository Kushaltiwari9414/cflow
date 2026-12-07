import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Wallet, Bell, Menu, X, LogOut, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiService } from '@/services/api';

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);
  const [userProfile, setUserProfile] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const profile = await apiService.getSettings();
        setUserProfile(profile);

        const notifs = await apiService.getNotifications();
        const unread = notifs.filter(n => !n.is_read).length;
        setUnreadCount(unread);
      } catch (err) {
        console.error('Navbar load error:', err);
      }
    };
    fetchData();

    const handleNotificationsUpdate = () => {
      apiService.getNotifications().then(notifs => {
        setUnreadCount(notifs.filter(n => !n.is_read).length);
      });
    };
    window.addEventListener('notifications-updated', handleNotificationsUpdate);
    return () => window.removeEventListener('notifications-updated', handleNotificationsUpdate);
  }, []);

  const handleLogout = async () => {
    try {
      await apiService.logout();
      navigate('/login');
    } catch (err) {
      console.error(err);
    }
  };

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard' },
    { name: 'Transactions', path: '/transactions' },
    { name: 'Budgets', path: '/budgets' },
    { name: 'Reports', path: '/reports' },
    { name: 'Settings', path: '/settings' }
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur">
      <div className="container mx-auto px-4 h-14 flex items-center justify-between max-w-6xl">
        {/* Logo */}
        <div className="flex items-center gap-6">
          <Link to="/dashboard" className="flex items-center gap-2 font-bold tracking-tight">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-foreground">cflow</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`transition-colors hover:text-foreground/80 ${
                  isActive(link.path) ? 'text-foreground font-semibold' : 'text-muted-foreground'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </nav>
        </div>

        {/* Desktop Profile / Actions */}
        <div className="hidden md:flex items-center gap-4">
          <Link to="/notifications" className="relative text-muted-foreground hover:text-foreground">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </Link>
          <span className="text-sm font-medium text-foreground flex items-center gap-1">
            <User className="h-4 w-4 text-muted-foreground" />
            {userProfile ? `${userProfile.first_name} ${userProfile.last_name}` : 'User'}
          </span>
          <Button variant="outline" size="sm" onClick={handleLogout} className="flex gap-1.5 items-center">
            <LogOut className="h-3.5 w-3.5" /> Logout
          </Button>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 text-muted-foreground hover:text-foreground"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="border-t border-border bg-card md:hidden">
          <div className="container mx-auto px-4 py-4 flex flex-col gap-3">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`text-sm font-medium py-1.5 ${
                  isActive(link.path) ? 'text-foreground font-semibold' : 'text-muted-foreground'
                }`}
              >
                {link.name}
              </Link>
            ))}
            <div className="border-t border-border pt-3 mt-1 flex flex-col gap-3">
              <Link
                to="/notifications"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center justify-between"
              >
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span className="bg-destructive text-destructive-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {unreadCount} unread
                  </span>
                )}
              </Link>
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground">
                  {userProfile ? `${userProfile.first_name} ${userProfile.last_name}` : 'User'}
                </span>
                <Button variant="ghost" size="sm" onClick={handleLogout} className="text-destructive hover:text-destructive hover:bg-destructive/10 p-0 h-auto">
                  Logout
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;