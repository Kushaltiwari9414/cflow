import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { Plus, Edit, Trash2, ShieldAlert, AlertTriangle } from 'lucide-react';

function BudgetList() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBudgets();
  }, []);

  const fetchBudgets = async () => {
    setLoading(true);
    try {
      const result = await apiService.getBudgets();
      setData(result);
    } catch (err) {
      console.error('Error fetching budgets:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this budget?')) return;
    try {
      await apiService.deleteBudget(id);
      fetchBudgets();
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading budgets...</span>
        </div>
      </div>
    );
  }

  const { budget_status_rows, display_currency_symbol } = data;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-6xl space-y-6">
        
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Budgets</h1>
            <p className="text-muted-foreground">Set and track limits per expense category.</p>
          </div>
          <Button onClick={() => navigate('/budgets/create')} className="flex items-center gap-1.5 w-full sm:w-auto justify-center">
            <Plus className="h-4 w-4" /> Create Budget
          </Button>
        </div>

        {/* Budgets Grid */}
        {budget_status_rows.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12 text-muted-foreground text-sm space-y-2">
              <p>No budgets configured.</p>
              <Link to="/budgets/create" className="text-primary font-medium hover:underline inline-block">
                Set up your first category limit
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            {budget_status_rows.map((row) => {
              const { budget, limit_amount, spent, remaining, spent_percentage, exceeded, near_limit } = row;
              
              let progressColor = 'bg-primary';
              let alertBadge = null;

              if (exceeded) {
                progressColor = 'bg-rose-500';
                alertBadge = (
                  <span className="inline-flex items-center gap-1 bg-rose-500/10 text-rose-600 text-xs font-bold px-2 py-0.5 rounded">
                    <ShieldAlert className="h-3 w-3 shrink-0" /> Exceeded
                  </span>
                );
              } else if (near_limit) {
                progressColor = 'bg-amber-500';
                alertBadge = (
                  <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 text-xs font-bold px-2 py-0.5 rounded">
                    <AlertTriangle className="h-3 w-3 shrink-0" /> Near Limit
                  </span>
                );
              }

              return (
                <Card key={budget.id} className="relative overflow-hidden">
                  
                  {/* Visual Left Status Border */}
                  <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                    exceeded ? 'bg-rose-500' : near_limit ? 'bg-amber-500' : 'bg-border'
                  }`} />

                  <CardHeader className="pl-6 pb-2">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Category Limit</span>
                        <CardTitle className="text-xl font-bold mt-0.5">{budget?.category?.name || 'Uncategorized'}</CardTitle>
                      </div>
                      <div className="flex items-center gap-2">
                        {alertBadge}
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/budgets/${budget.id}/edit`)} title="Edit">
                            <Edit className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50" onClick={() => handleDelete(budget.id)} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pl-6 space-y-4">
                    
                    {/* Figures */}
                    <div className="flex justify-between text-sm">
                      <div>
                        <span className="text-muted-foreground block text-xs">Spent</span>
                        <span className="font-bold text-foreground">
                          {display_currency_symbol}{spent.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground block text-xs">Limit</span>
                        <span className="font-semibold text-foreground">
                          {display_currency_symbol}{limit_amount.toLocaleString()} ({budget.currency})
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      {/* We custom inject the background color inside indicators */}
                      <Progress value={Math.min(spent_percentage, 100)} className="h-2" indicatorClassName={progressColor} />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{spent_percentage.toFixed(1)}% spent</span>
                        <span className={`font-medium ${remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {remaining >= 0 
                            ? `${display_currency_symbol}${remaining.toLocaleString()} remaining`
                            : `${display_currency_symbol}${Math.abs(remaining).toLocaleString()} over limit`
                          }
                        </span>
                      </div>
                    </div>

                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

      </main>
    </div>
  );
}

export default BudgetList;