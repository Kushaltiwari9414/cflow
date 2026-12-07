import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { Bell, CheckSquare, Trash2, Eye, ShieldAlert, AlertTriangle, Info } from 'lucide-react';

function NotificationList() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const result = await apiService.getNotifications();
      setNotifications(result);
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const dispatchBadgeUpdate = () => {
    window.dispatchEvent(new Event('notifications-updated'));
  };

  const handleMarkRead = async (id) => {
    try {
      await apiService.markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      dispatchBadgeUpdate();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiService.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      dispatchBadgeUpdate();
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to clear and delete all notifications?')) return;
    try {
      await apiService.clearAllNotifications();
      setNotifications([]);
      dispatchBadgeUpdate();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading notifications...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
        
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
            <p className="text-muted-foreground">Manage your budget limits history and alert logs.</p>
          </div>
          {notifications.length > 0 && (
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="outline" size="sm" onClick={handleMarkAllRead} className="flex items-center gap-1.5 flex-1 sm:flex-none">
                <CheckSquare className="h-4 w-4" /> Mark All Read
              </Button>
              <Button variant="outline" size="sm" onClick={handleClearAll} className="flex items-center gap-1.5 flex-1 sm:flex-none text-rose-600 hover:text-rose-700 hover:bg-rose-50">
                <Trash2 className="h-4 w-4" /> Clear All
              </Button>
            </div>
          )}
        </div>

        {/* Notifications list */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-muted-foreground" /> Alert History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {notifications.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">
                No active notifications or logs found.
              </div>
            ) : (
              <div className="divide-y divide-border border border-border rounded-lg overflow-hidden bg-card">
                {notifications.map((notif) => {
                  const Icon = notif.level === 'danger' ? ShieldAlert : notif.level === 'warning' ? AlertTriangle : Info;
                  const iconColor = notif.level === 'danger' ? 'text-rose-500 bg-rose-500/10' : notif.level === 'warning' ? 'text-amber-500 bg-amber-500/10' : 'text-blue-500 bg-blue-500/10';
                  
                  return (
                    <div key={notif.id} className={`flex gap-4 p-4 items-start transition-colors ${
                      notif.is_read ? 'bg-card' : 'bg-muted/30 font-medium'
                    }`}>
                      
                      {/* Icon */}
                      <div className={`p-2 rounded-full shrink-0 ${iconColor}`}>
                        <Icon className="h-5 w-5" />
                      </div>

                      {/* Content */}
                      <div className="flex-1 space-y-1">
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-sm font-semibold text-foreground">{notif.title}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(notif.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{notif.message}</p>
                      </div>

                      {/* Actions */}
                      {!notif.is_read && (
                        <Button variant="ghost" size="sm" onClick={() => handleMarkRead(notif.id)} className="h-7 text-xs px-2 hover:bg-primary/10">
                          Mark Read
                        </Button>
                      )}

                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default NotificationList;