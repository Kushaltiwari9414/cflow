import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { Settings as SettingsIcon, CheckCircle2, RefreshCw, Clock } from 'lucide-react';

function Settings() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [preferredCurrency, setPreferredCurrency] = useState('USD');
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [exchangeRates, setExchangeRates] = useState({ USD: 1.0, INR: 83.5, EUR: 0.92 });
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState(null);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const profile = await apiService.getSettings();
        setFirstName(profile.first_name);
        setLastName(profile.last_name);
        setEmail(profile.email);
        setPreferredCurrency(profile.preferred_currency);
        setEmailNotificationsEnabled(profile.email_notifications_enabled);
        if (profile.exchange_rates) {
          setExchangeRates(profile.exchange_rates);
        }
        if (profile.rates_updated_at) {
          setRatesUpdatedAt(profile.rates_updated_at);
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
        setError('Failed to load profile settings');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    setError('');

    try {
      await apiService.updateSettings({
        first_name: firstName,
        last_name: lastName,
        email,
        preferred_currency: preferredCurrency,
        email_notifications_enabled: emailNotificationsEnabled
      });
      setSuccess(true);
      setTimeout(() => {
        window.dispatchEvent(new Event('notifications-updated'));
        window.location.reload();
      }, 1000);
    } catch (err) {
      console.error('Save settings error:', err);
      setError('Failed to save settings changes');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading settings...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-2xl space-y-6">
        
        {/* Title */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Adjust personal profile details, currencies, and notifications alerts.</p>
        </div>

        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SettingsIcon className="h-5 w-5 text-muted-foreground" /> Account Preferences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}
              {success && (
                <div className="rounded-md border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-600 flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> Preferences saved! Reloading...
                </div>
              )}

              {/* Name Details */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Email Address */}
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              {/* Currency Preference */}
              <div className="space-y-2">
                <Label htmlFor="currency">Preferred Display Currency</Label>
                <Select value={preferredCurrency} onValueChange={setPreferredCurrency}>
                  <SelectTrigger id="currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">
                      USD ($) - US Dollar (Rate: $1.00)
                    </SelectItem>
                    <SelectItem value="INR">
                      INR (₹) - Indian Rupee (Rate: ₹{Number(exchangeRates?.INR || 83.50).toFixed(2)})
                    </SelectItem>
                    <SelectItem value="EUR">
                      EUR (€) - Euro (Rate: €{Number(exchangeRates?.EUR || 0.92).toFixed(2)})
                    </SelectItem>
                  </SelectContent>
                </Select>

                {/* Subtle Helper Text */}
                <div className="flex flex-wrap items-center justify-between text-xs text-muted-foreground gap-2 pt-0.5">
                  <span>
                    1 USD = ₹{Number(exchangeRates?.INR || 83.50).toFixed(2)} INR • 1 USD = €{Number(exchangeRates?.EUR || 0.92).toFixed(2)} EUR
                  </span>
                  {ratesUpdatedAt && (
                    <span className="text-[11px] text-muted-foreground/80 flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      Updated {new Date(ratesUpdatedAt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              </div>

              {/* Email notifications checkbox */}
              <div className="flex items-start space-x-3 pt-2">
                <input
                  id="emailNotifications"
                  type="checkbox"
                  checked={emailNotificationsEnabled}
                  onChange={(e) => setEmailNotificationsEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-input text-primary focus:ring-ring mt-0.5"
                />
                <div className="space-y-1">
                  <Label htmlFor="emailNotifications" className="font-semibold text-foreground">
                    Enable Email Alerts
                  </Label>
                  <span className="text-xs text-muted-foreground block leading-relaxed">
                    Receive immediate automated warnings when a category expense budget threshold reaches 80% (Near Limit) or exceeds 100%.
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? 'Saving changes...' : 'Save Settings'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default Settings;