import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import ReceiptModal from '@/components/ReceiptModal';
import { ArrowLeft, Edit, Trash2, FileText, CheckCircle2 } from 'lucide-react';

function TransactionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [transaction, setTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTransaction = async () => {
      try {
        const result = await apiService.getTransaction(id);
        setTransaction(result);
      } catch (err) {
        setError('Transaction not found');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTransaction();
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this transaction?')) return;
    try {
      await apiService.deleteTransaction(id);
      navigate('/transactions');
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading transaction details...</span>
        </div>
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl space-y-4">
          <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to transactions
          </Link>
          <div className="rounded-md border border-destructive/20 bg-destructive/10 p-4 text-center text-destructive font-medium">
            {error || 'Transaction not found'}
          </div>
        </div>
      </div>
    );
  }

  const isIncome = transaction.type === 'income';

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
        
        {/* Navigation Action Buttons */}
        <div className="flex justify-between items-center">
          <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to list
          </Link>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate(`/transactions/${transaction.id}/edit`)} className="flex items-center gap-1">
              <Edit className="h-3.5 w-3.5" /> Edit
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete} className="flex items-center gap-1">
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </div>
        </div>

        {/* Transaction Summary Card */}
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle className="text-xl">Transaction Summary</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            
            {/* Big Amount Figure */}
            <div className="text-center py-4">
              <div className={`text-4xl font-extrabold tracking-tight ${isIncome ? 'text-emerald-600' : 'text-rose-600'}`}>
                {isIncome ? '+' : '-'}{transaction.display_currency_symbol || transaction.currency} {(transaction.display_amount !== undefined ? transaction.display_amount : transaction.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-sm text-muted-foreground mt-1 capitalize">
                {transaction.type} transaction (Original: {transaction.currency} {transaction.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
              </p>
            </div>

            {/* Structured Info Grid */}
            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div className="border border-border rounded-lg p-4 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Category</span>
                <span className="font-semibold text-foreground">
                  {transaction.category ? transaction.category.name : 'Uncategorized'}
                </span>
              </div>
              <div className="border border-border rounded-lg p-4 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Date</span>
                <span className="font-semibold text-foreground">{transaction.date}</span>
              </div>
              <div className="border border-border rounded-lg p-4 space-y-1 sm:col-span-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Description</span>
                <span className="text-foreground">{transaction.description || '(No description provided)'}</span>
              </div>
              <div className="border border-border rounded-lg p-4 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Normalized (USD)</span>
                <span className="font-semibold text-foreground">${transaction.amount_in_usd.toFixed(2)}</span>
              </div>
              <div className="border border-border rounded-lg p-4 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Created At</span>
                <span className="text-foreground">{new Date(transaction.created_at).toLocaleString()}</span>
              </div>
            </div>

            {/* Receipt Preview Section */}
            <div className="border border-border rounded-lg p-4 space-y-3 bg-muted/20">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="h-4 w-4" /> Receipt Document
                </span>
                {transaction.receipt && (
                  <span className="text-xs bg-emerald-500/10 text-emerald-600 font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Attached
                  </span>
                )}
              </div>
              {transaction.receipt ? (
                <div className="flex flex-col sm:flex-row gap-3 pt-2 items-start sm:items-center">
                  <div className="flex-1 text-sm truncate font-medium max-w-[250px]" title={transaction.receipt}>
                    {transaction.receipt.split('?')[0].split('/').pop()}
                  </div>
                  <div className="flex gap-2">
                    <ReceiptModal
                      receiptUrl={
                        transaction.receipt.startsWith('http') 
                          ? transaction.receipt 
                          : `https://98.130.85.117.sslip.io${transaction.receipt.startsWith('/') ? '' : '/'}${transaction.receipt}`
                      }
                      fileName={transaction.receipt.split('?')[0].split('/').pop()}
                      triggerText="View Receipt"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground pt-1">No receipt attached to this transaction.</p>
              )}
            </div>

          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default TransactionDetail;