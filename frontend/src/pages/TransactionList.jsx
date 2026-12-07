import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import ReceiptModal from '@/components/ReceiptModal';
import { Plus, Download, Edit, Trash2, Eye } from 'lucide-react';

function TransactionList() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const result = await apiService.getTransactions();
      setData(result);
    } catch (err) {
      console.error('Error fetching transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this transaction?')) return;
    try {
      await apiService.deleteTransaction(id);
      fetchTransactions();
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading transactions...</span>
        </div>
      </div>
    );
  }

  const { transaction_rows, display_currency_symbol } = data;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-6xl space-y-6">
        
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
            <p className="text-muted-foreground">List of cashflows, receipts uploads, and CSV imports.</p>
          </div>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <Button variant="outline" onClick={() => navigate('/transactions/import')} className="flex items-center gap-1.5 flex-1 sm:flex-none">
              <Download className="h-4 w-4" /> Import CSV
            </Button>
            <Button onClick={() => navigate('/transactions/create')} className="flex items-center gap-1.5 flex-1 sm:flex-none">
              <Plus className="h-4 w-4" /> Add Transaction
            </Button>
          </div>
        </div>

        {/* Transactions Table Card */}
        <Card>
          <CardHeader>
            <CardTitle>Cashflow History</CardTitle>
          </CardHeader>
          <CardContent>
            {transaction_rows.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm space-y-2">
                <p>No transactions found.</p>
                <Link to="/transactions/create" className="text-primary font-medium hover:underline inline-block">
                  Create your first transaction now
                </Link>
              </div>
            ) : (
              <div className="rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transaction_rows.map((row) => (
                      <TableRow className="border-[#C0C0C0]" key={row.id}>
                        <TableCell className="font-medium">{row.date}</TableCell>
                        <TableCell>
                          <span className="bg-[#C0C0C0] px-2.5 py-0.5 rounded-full text-xs font-medium">
                            {row.category ? row.category.name : 'Uncategorized'}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-xs truncate" title={row.description}>
                          {row.description}
                        </TableCell>
                        <TableCell>
                          <span className={`text-xs font-semibold capitalize ${
                            row.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                          }`}>
                            {row.type}
                          </span>
                        </TableCell>
                        <TableCell className={`text-right font-bold ${
                          row.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {row.type === 'income' ? '+' : '-'}{display_currency_symbol}{(row.display_amount !== undefined ? row.display_amount : row.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5 items-center">
                            {row.receipt && (
                              <ReceiptModal
                                receiptUrl={
                                  row.receipt.startsWith('http') 
                                    ? row.receipt 
                                    : `https://98.130.85.117.sslip.io${row.receipt.startsWith('/') ? '' : '/'}${row.receipt}`
                                }
                                fileName={row.receipt.split('?')[0].split('/').pop()}
                                triggerText=""
                                triggerVariant="ghost"
                                triggerSize="icon"
                              />
                            )}
                            <Button variant="ghost" size="icon" onClick={() => navigate(`/transactions/${row.id}`)} title="View Detail">
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => navigate(`/transactions/${row.id}/edit`)} title="Edit">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(row.id)} title="Delete" className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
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

export default TransactionList;