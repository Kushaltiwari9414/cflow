import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Eye, ExternalLink, Download, FileText, Image as ImageIcon } from 'lucide-react';

export default function ReceiptModal({ receiptUrl, fileName, triggerText = "View Receipt", triggerVariant = "outline", triggerSize = "sm" }) {
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  if (!receiptUrl) return null;

  const urlWithoutParams = receiptUrl.split('?')[0].toLowerCase();
  const isPdf = urlWithoutParams.endsWith('.pdf');
  const isImage = /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(urlWithoutParams) || (!isPdf && !imgError);

  const cleanFileName = fileName || receiptUrl.split('?')[0].split('/').pop() || 'Receipt Document';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize} className="flex items-center gap-1.5" title="View Attached Receipt">
          {triggerText ? <Eye className="h-4 w-4" /> : <FileText className="h-4 w-4 text-emerald-600" />}
          {triggerText && <span>{triggerText}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            {isPdf ? <FileText className="h-5 w-5 text-primary" /> : <ImageIcon className="h-5 w-5 text-primary" />}
            <span>Receipt Preview: {cleanFileName}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="py-4 flex justify-center items-center bg-muted/20 rounded-lg p-2 min-h-[300px]">
          {isPdf ? (
            <iframe
              src={receiptUrl}
              title="Receipt PDF Preview"
              className="w-full h-[60vh] rounded-md border border-border bg-background"
            />
          ) : isImage && !imgError ? (
            <img
              src={receiptUrl}
              alt="Receipt Attachment"
              onError={() => setImgError(true)}
              className="max-h-[60vh] max-w-full object-contain rounded-md border border-border shadow-sm"
            />
          ) : (
            <div className="text-center space-y-3 py-12 px-4">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto" />
              <p className="text-sm font-medium text-muted-foreground">
                Document preview not directly embeddable. Use the buttons below to open or download.
              </p>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
          <Button variant="outline" size="sm" asChild>
            <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5">
              <ExternalLink className="h-4 w-4" /> Open in New Tab
            </a>
          </Button>
          <Button size="sm" asChild>
            <a href={receiptUrl} download className="flex items-center gap-1.5">
              <Download className="h-4 w-4" /> Download Receipt
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
