import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiService } from '@/services/api';
import Navbar from '@/components/Navbar';
import { ArrowLeft, Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';

function TransactionImport() {
  const navigate = useNavigate();
  const [csvFile, setCsvFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setCsvFile(e.target.files[0]);
      setError('');
      setResult(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      setError('Please select a CSV file first');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await apiService.importCSV(csvFile);
      setResult(data.import_result);
    } catch (err) {
      setError(err.message || 'Failed to import CSV file');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 max-w-2xl space-y-6">
        
        {/* Navigation Action Buttons */}
        <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to transactions
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>CSV Transaction Import</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            
            {/* Template Info Alert */}
            <div className="rounded-md border border-border bg-muted/30 p-4 text-xs space-y-2">
              <span className="font-semibold text-foreground uppercase tracking-wider block">Expected CSV Headers</span>
              <p className="text-muted-foreground leading-relaxed">
                Your CSV file must contain the following header row:
              </p>
              <code className="block bg-muted p-2 rounded text-foreground font-mono">
                date,amount,description,type,category
              </code>
              <p className="text-muted-foreground leading-relaxed">
                Where <code className="bg-muted px-1 rounded text-foreground">type</code> is either <code className="bg-muted px-1 rounded text-foreground">income</code> or <code className="bg-muted px-1 rounded text-foreground">expense</code>. Categories will be automatically created if they don't already exist.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* CSV Upload Section */}
              <div className="space-y-2">
                <Label htmlFor="csvFile">Select CSV File</Label>
                <div className="flex items-center justify-center border-2 border-dashed border-border rounded-lg p-6 hover:border-foreground/50 transition-colors">
                  <div className="text-center space-y-2">
                    <FileSpreadsheet className="h-8 w-8 mx-auto text-muted-foreground" />
                    <div className="text-sm">
                      <span className="font-medium text-foreground">Click to upload</span> or drag and drop
                    </div>
                    <span className="text-xs text-muted-foreground block">CSV files up to 2MB</span>
                    <Input
                      id="csvFile"
                      type="file"
                      accept=".csv"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                    <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById('csvFile').click()}>
                      Choose File
                    </Button>
                    {csvFile && (
                      <div className="text-xs font-semibold text-foreground pt-2">
                        Selected: {csvFile.name}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <Button type="submit" className="w-full flex justify-center items-center gap-1.5" disabled={loading}>
                <Upload className="h-4 w-4" /> {loading ? 'Importing...' : 'Upload & Process CSV'}
              </Button>
            </form>

            {/* Results Panel */}
            {result && (
              <div className="border border-border rounded-lg p-4 space-y-4 bg-muted/10">
                <h3 className="text-sm font-semibold text-foreground border-b border-border pb-2">Import Summary</h3>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="border border-border bg-card p-3 rounded-lg">
                    <div className="flex justify-center items-center gap-1 text-emerald-600 font-bold text-2xl">
                      <CheckCircle2 className="h-5 w-5 shrink-0" /> {result.created_count}
                    </div>
                    <span className="text-xs text-muted-foreground font-medium block mt-1">Transactions Created</span>
                  </div>
                  <div className="border border-border bg-card p-3 rounded-lg">
                    <div className="flex justify-center items-center gap-1 text-amber-600 font-bold text-2xl">
                      <AlertTriangle className="h-5 w-5 shrink-0" /> {result.skipped_count}
                    </div>
                    <span className="text-xs text-muted-foreground font-medium block mt-1">Rows Skipped</span>
                  </div>
                </div>

                {/* Ignored/Skipped Rows details */}
                {result.error_rows.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-rose-500 uppercase tracking-wider block">Skipped Row Details</span>
                    <div className="max-h-[150px] overflow-y-auto border border-border rounded p-2 bg-card text-xs space-y-1">
                      {result.error_rows.map((err, idx) => (
                        <div key={idx} className="text-muted-foreground">
                          <strong className="text-foreground">Row {err.row}:</strong> {err.reason}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

          </CardContent>
        </Card>

      </main>
    </div>
  );
}

export default TransactionImport;