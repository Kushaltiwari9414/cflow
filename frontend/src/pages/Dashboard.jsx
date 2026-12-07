import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import {
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  PieChart as PieChartIcon,
  BarChart3,
  ListFilter
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts';

const CHART_COLORS = [
  '#f43f5e', '#3b82f6', '#10b981', '#f59e0b', 
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'
];

function Dashboard() {
  const [data, setData] = useState(null);
  const [timeWindow, setTimeWindow] = useState('current_month');
  const [pieChartTab, setPieChartTab] = useState('expense');
  const [breakdownTab, setBreakdownTab] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const result = await apiService.getDashboard(timeWindow);
        setData(result);
      } catch (err) {
        console.error('Error fetching dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, [timeWindow]);

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading dashboard metrics & charts...</span>
        </div>
      </div>
    );
  }

  const {
    total_income = 0,
    total_expense = 0,
    savings = 0,
    category_breakdown = [],
    expense_category_breakdown = [],
    income_category_breakdown = [],
    display_currency_symbol = '$'
  } = data;

  let activeBreakdown = category_breakdown;
  if (breakdownTab === 'expense') {
    activeBreakdown = expense_category_breakdown;
  } else if (breakdownTab === 'income') {
    activeBreakdown = income_category_breakdown;
  }

  const pieData = pieChartTab === 'expense' ? expense_category_breakdown : income_category_breakdown;

  const comparisonData = [
    { name: 'Income', amount: total_income, fill: '#10b981' },
    { name: 'Expense', amount: total_expense, fill: '#f43f5e' }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-6xl space-y-8">
        
        {/* Header & Filter Controls */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard Overview</h1>
            <p className="text-muted-foreground">Monitor real-time cashflow analytics, budgets, and visual breakdowns.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">Time Window:</span>
            <Select value={timeWindow} onValueChange={setTimeWindow}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current_month">Current Month</SelectItem>
                <SelectItem value="3_months">Last 3 Months</SelectItem>
                <SelectItem value="6_months">Last 6 Months</SelectItem>
                <SelectItem value="12_months">Last 12 Months</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Aggregated Summary Metric Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Income</CardTitle>
              <ArrowUpRight className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {display_currency_symbol}{total_income.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Cashflow incoming in selected window</p>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Expense</CardTitle>
              <ArrowDownRight className="h-4 w-4 text-rose-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-rose-600">
                {display_currency_symbol}{total_expense.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Cashflow outgoing in selected window</p>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Net Savings</CardTitle>
              <Scale className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${savings >= 0 ? 'text-blue-600' : 'text-rose-700'}`}>
                {display_currency_symbol}{savings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Net income minus expenses</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts & Graphical Analytics Section */}
        <div className="grid gap-6 md:grid-cols-2">
          
          {/* Income vs Expense Bar Chart */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <BarChart3 className="h-5 w-5 text-primary" />
                Income vs Expense Comparison
              </CardTitle>
              <CardDescription>Comparative summary of incoming vs outgoing cashflow</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px] flex items-center justify-center">
              {total_income === 0 && total_expense === 0 ? (
                <span className="text-sm text-muted-foreground">No financial activity in this period.</span>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(val) => `${display_currency_symbol}${val}`} />
                    <Tooltip formatter={(value) => `${display_currency_symbol}${Number(value).toFixed(2)}`} />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Category Distribution Pie Chart with Toggle */}
          <Card className="border-border">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <PieChartIcon className="h-5 w-5 text-primary" />
                  Category Distribution Chart
                </CardTitle>
                <CardDescription>Visual percentage breakdown by category</CardDescription>
              </div>

              {/* Pie Toggle Tabs */}
              <div className="flex bg-muted p-1 rounded-lg border border-border">
                <Button
                  variant={pieChartTab === 'expense' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setPieChartTab('expense')}
                  className="text-xs font-semibold"
                >
                  Expenses
                </Button>
                <Button
                  variant={pieChartTab === 'income' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setPieChartTab('income')}
                  className="text-xs font-semibold"
                >
                  Income
                </Button>
              </div>
            </CardHeader>
            <CardContent className="h-[300px] flex items-center justify-center">
              {pieData.length === 0 ? (
                <span className="text-sm text-muted-foreground">No {pieChartTab} categories recorded in this window.</span>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="total_amount"
                      nameKey="category_name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={4}
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `${display_currency_symbol}${Number(value).toFixed(2)}`} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Detailed Category Breakdown Table with Tabs */}
        <Card className="border-border">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <ListFilter className="h-5 w-5 text-muted-foreground" />
                Category Breakdown Details
              </CardTitle>
              <CardDescription>Inspect itemized category metrics for expenses and income</CardDescription>
            </div>
            
            {/* Toggle Tabs */}
            <div className="flex bg-muted p-1 rounded-lg border border-border">
              <Button
                variant={breakdownTab === 'all' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setBreakdownTab('all')}
                className="text-xs font-semibold"
              >
                All ({category_breakdown.length})
              </Button>
              <Button
                variant={breakdownTab === 'expense' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setBreakdownTab('expense')}
                className="text-xs font-semibold"
              >
                Expenses ({expense_category_breakdown.length})
              </Button>
              <Button
                variant={breakdownTab === 'income' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setBreakdownTab('income')}
                className="text-xs font-semibold"
              >
                Income ({income_category_breakdown.length})
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {activeBreakdown.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No {breakdownTab} category transactions recorded in this time window.
              </div>
            ) : (
              <div className="relative w-full overflow-auto rounded-md border border-border">
                <table className="w-full caption-bottom text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="h-10 px-4 text-left align-middle font-medium text-muted-foreground">Category Name</th>
                      <th className="h-10 px-4 text-left align-middle font-medium text-muted-foreground">Type</th>
                      <th className="h-10 px-4 text-right align-middle font-medium text-muted-foreground">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeBreakdown.map((item, idx) => (
                      <tr key={idx} className="border-b border-border transition-colors hover:bg-muted/50">
                        <td className="p-4 align-middle font-semibold">{item.category_name}</td>
                        <td className="p-4 align-middle capitalize">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                            item.type === 'income' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                          }`}>
                            {item.type}
                          </span>
                        </td>
                        <td className={`p-4 align-middle text-right font-bold ${
                          item.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {item.type === 'income' ? '+' : '-'}{display_currency_symbol}{item.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default Dashboard;