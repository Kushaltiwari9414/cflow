import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { ArrowLeft } from 'lucide-react';

function BudgetForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [category, setCategory] = useState('');
  const [limitAmount, setLimitAmount] = useState('');
  const [currency, setCurrency] = useState('USD');

  useEffect(() => {
    const loadInitData = async () => {
      setLoading(true);
      try {
        const cats = await apiService.getCategories();
        setCategories(cats.filter(c => c.type === 'expense'));

        if (isEdit) {
          const budgetsData = await apiService.getBudgets();
          const budgetObj = budgetsData.budgets.find(b => b.id === parseInt(id));
          if (budgetObj) {
            setCategory(budgetObj.category?.id?.toString() || '');
            setLimitAmount(budgetObj.limit_amount.toString());
            setCurrency(budgetObj.currency);
          } else {
            setError('Budget not found');
          }
        }
      } catch (err) {
        setError('Failed to load budget configuration');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadInitData();
  }, [id, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!category) {
      setError('Please select a category');
      return;
    }
    if (!limitAmount || isNaN(parseFloat(limitAmount)) || parseFloat(limitAmount) <= 0) {
      setError('Please enter a valid limit amount greater than zero');
      return;
    }

    setLoading(true);
    try {
      const data = {
        category,
        limit_amount: parseFloat(limitAmount),
        currency
      };

      if (isEdit) {
        await apiService.updateBudget(id, data);
      } else {
        const budgetsData = await apiService.getBudgets();
        const exists = budgetsData.budgets.some(b => b.category?.id === parseInt(category));
        if (exists && !isEdit) {
          setError('A budget already exists for this category. Please edit the existing one instead.');
          setLoading(false);
          return;
        }

        await apiService.createBudget(data);
      }
      navigate('/budgets');
    } catch (err) {
      setError(err.message || 'Failed to save budget');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && isEdit) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading budget form...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-2xl space-y-6">
        
        {/* Back Link */}
        <Link to="/budgets" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to budgets
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>{isEdit ? 'Edit Category Budget' : 'Configure New Budget Limit'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {/* Category Select */}
              <div className="space-y-2">
                <Label htmlFor="category">Expense Category</Label>
                <Select value={category} onValueChange={setCategory} disabled={isEdit}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Choose an expense category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {isEdit && (
                  <span className="text-xs text-muted-foreground block">
                    Category cannot be changed once a budget is established.
                  </span>
                )}
              </div>

              {/* Limit Amount & Currency */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="limitAmount">Budget Limit Amount</Label>
                  <Input
                    id="limitAmount"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={limitAmount}
                    onChange={(e) => setLimitAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger id="currency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="INR">INR (₹)</SelectItem>
                      <SelectItem value="EUR">EUR (€)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Budget'}
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={() => navigate('/budgets')} disabled={loading}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default BudgetForm;