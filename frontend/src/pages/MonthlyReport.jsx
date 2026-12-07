import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { FileSpreadsheet, TrendingUp, TrendingDown, ArrowRightLeft } from 'lucide-react';

function MonthlyReport() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReport = async () => {
      setLoading(true);
      try {
        const result = await apiService.getMonthlyReport();
        setData(result);
      } catch (err) {
        console.error('Error fetching monthly report:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, []);

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading reports...</span>
        </div>
      </div>
    );
  }

  const { monthly_rows, display_currency_symbol } = data;

  const formatDate = (dateStr) => {
    const [year, month] = dateStr.split('-');
    const dateObj = new Date(year, month - 1);
    return dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-6xl space-y-6">
        
        {/* Title */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monthly Reports</h1>
          <p className="text-muted-foreground">High-level month-wise aggregates and performance metrics.</p>
        </div>

        {/* Aggregate Overview Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
              Trends and Aggregates
            </CardTitle>
          </CardHeader>
          <CardContent>
            {monthly_rows.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">
                No monthly transactions aggregates available. Add transactions to see report details.
              </div>
            ) : (
              <div className="rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Total Income</TableHead>
                      <TableHead className="text-right">Total Expense</TableHead>
                      <TableHead className="text-right">Net Savings</TableHead>
                      <TableHead className="text-center">Trend</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthly_rows.map((row, idx) => {
                      const netPositive = row.net >= 0;
                      return (
                        <TableRow key={idx}>
                          <TableCell className="font-semibold">{formatDate(row.month)}</TableCell>
                          <TableCell className="text-right text-emerald-600 font-medium">
                            {display_currency_symbol}{row.total_income.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right text-rose-600 font-medium">
                            {display_currency_symbol}{row.total_expense.toLocaleString()}
                          </TableCell>
                          <TableCell className={`text-right font-bold ${netPositive ? 'text-blue-600' : 'text-rose-700'}`}>
                            {display_currency_symbol}{row.net.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`inline-flex items-center justify-center p-1 rounded-full ${
                              netPositive ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                            }`}>
                              {netPositive ? (
                                <TrendingUp className="h-4 w-4" title="Positive Net Cashflow" />
                              ) : (
                                <TrendingDown className="h-4 w-4" title="Negative Net Cashflow" />
                              )}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default MonthlyReport;