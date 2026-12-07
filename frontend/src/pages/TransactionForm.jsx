import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { ArrowLeft } from 'lucide-react';

function TransactionForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [receiptFile, setReceiptFile] = useState(null);

  useEffect(() => {
    const loadInitData = async () => {
      setLoading(true);
      try {
        const cats = await apiService.getCategories();
        setCategories(cats);

        if (isEdit) {
          const transaction = await apiService.getTransaction(id);
          setType(transaction.type);
          setCategory(transaction.category ? transaction.category.id.toString() : '');
          setAmount(transaction.amount.toString());
          setDate(transaction.date);
          setDescription(transaction.description);
          setCurrency(transaction.currency);
        }
      } catch (err) {
        setError('Failed to load transaction data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadInitData();
  }, [id, isEdit]);

  const filteredCategories = categories.filter(cat => cat.type === type);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!amount || isNaN(parseFloat(amount))) {
      setError('Please enter a valid amount');
      return;
    }

    setLoading(true);
    try {
      const data = {
        type,
        category,
        amount: parseFloat(amount),
        date,
        description,
        currency,
        receipt: receiptFile
      };

      if (isEdit) {
        await apiService.updateTransaction(id, data);
      } else {
        await apiService.createTransaction(data);
      }
      navigate('/transactions');
    } catch (err) {
      setError(err.message || 'Failed to save transaction');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setReceiptFile(e.target.files[0]);
    }
  };

  if (loading && isEdit) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-6xl flex justify-center items-center h-[50vh]">
          <span className="text-muted-foreground animate-pulse">Loading transaction form...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-2xl space-y-6">
        
        {/* Back Link */}
        <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to list
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>{isEdit ? 'Edit Transaction' : 'Create Transaction'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {/* Type Select */}
              <div className="space-y-2">
                <Label htmlFor="type">Transaction Type</Label>
                <Select value={type} onValueChange={(val) => {
                  setType(val);
                  setCategory('');
                }}>
                  <SelectTrigger id="type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Income</SelectItem>
                    <SelectItem value="expense">Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Category Select */}
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredCategories.map(cat => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>
                        {cat.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="none">Uncategorized</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Amount and Currency */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="amount">Amount</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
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

              {/* Date */}
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  type="text"
                  placeholder="Electric bills, freelance pay, etc."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {/* Receipt File */}
              <div className="space-y-2">
                <Label htmlFor="receipt">Receipt File (Optional)</Label>
                <Input
                  id="receipt"
                  type="file"
                  accept=".pdf,image/png,image/jpg,image/jpeg"
                  onChange={handleFileChange}
                />
                <span className="text-xs text-muted-foreground block">
                  Allowed extensions: PDF, PNG, JPG, JPEG
                </span>
              </div>

              <div className="pt-2 flex gap-3">
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Transaction'}
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={() => navigate('/transactions')} disabled={loading}>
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

export default TransactionForm;