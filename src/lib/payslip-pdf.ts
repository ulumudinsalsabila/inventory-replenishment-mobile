import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { dayText, minutesText } from './hr';

export type PayslipDetail = {
  id: string; businessName: string; user: { id: string; name: string }; period: { periodStart: string; periodEnd: string };
  payTypeLabel: string; status: string; statusLabel: string;
  grossEarnings: number; totalDeductions: number; netPay: number; carriedOver: number;
  summary: { presentDays?: number; absentDays?: number; paidLeaveDays?: number; unpaidLeaveDays?: number; overtimeMinutes?: number };
  paidAt: string | null; paidMethod: string | null; bankName: string | null; bankAccount: string | null; bankAccountName: string | null;
  lines: { code: string; label: string; type: 'EARNING' | 'DEDUCTION'; amount: number }[];
};

export const rupiah = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

export function payslipHtml(slip: PayslipDetail) {
  const rows = (type: 'EARNING' | 'DEDUCTION') => slip.lines.filter((line) => line.type === type).map((line) => `<tr><td>${escape(line.label)}</td><td class="r">${rupiah(line.amount)}</td></tr>`).join('') || '<tr><td>-</td><td></td></tr>';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font-family: -apple-system, Roboto, sans-serif; color: #172338; padding: 28px; font-size: 12px; }
    h1 { font-size: 18px; margin: 0; } .muted { color: #5f7188; } table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    td { padding: 5px 0; border-bottom: 1px solid #edf1f3; } .r { text-align: right; } h2 { font-size: 13px; margin: 18px 0 0; }
    .total td { font-weight: 700; border-bottom: none; } .net { margin-top: 18px; padding: 12px; background: #e9f8f1; font-size: 15px; font-weight: 800; display: flex; justify-content: space-between; }
    .grid { display: flex; gap: 18px; margin-top: 12px; }
  </style></head><body>
    <h1>Slip Gaji</h1>
    <div class="muted">${escape(slip.businessName)} · ${dayText(slip.period.periodStart)} – ${dayText(slip.period.periodEnd)}</div>
    <p><b>${escape(slip.user.name)}</b> · ${escape(slip.payTypeLabel)} · ${escape(slip.statusLabel)}</p>
    <div class="grid muted"><span>Hadir ${slip.summary.presentDays ?? 0} hari</span><span>Tidak masuk ${slip.summary.absentDays ?? 0} hari</span><span>Izin/cuti ${(slip.summary.paidLeaveDays ?? 0) + (slip.summary.unpaidLeaveDays ?? 0)} hari</span><span>Lembur ${minutesText(slip.summary.overtimeMinutes ?? 0)}</span></div>
    <h2>Pendapatan</h2><table>${rows('EARNING')}<tr class="total"><td>Total pendapatan</td><td class="r">${rupiah(slip.grossEarnings)}</td></tr></table>
    <h2>Potongan</h2><table>${rows('DEDUCTION')}<tr class="total"><td>Total potongan</td><td class="r">${rupiah(slip.totalDeductions)}</td></tr></table>
    <div class="net"><span>Gaji bersih</span><span>${rupiah(slip.netPay)}</span></div>
    ${slip.carriedOver > 0 ? `<p class="muted">${rupiah(slip.carriedOver)} potongan dibawa ke periode berikutnya.</p>` : ''}
    ${slip.bankAccount ? `<p class="muted">Rekening: ${escape(slip.bankName ?? '')} ${escape(slip.bankAccount)}${slip.bankAccountName ? ` a.n. ${escape(slip.bankAccountName)}` : ''}</p>` : ''}
  </body></html>`;
}

/** Same flow as receipt PDFs: render, give the file a readable name, open the share sheet. */
export async function sharePayslipPdf(slip: PayslipDetail) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Fitur bagikan tidak tersedia di perangkat ini.');
  const { uri } = await Print.printToFileAsync({ html: payslipHtml(slip) });
  const pdf = new File(uri);
  const target = new File(Paths.cache, `Slip-gaji-${slip.user.name.replace(/[^\w-]+/g, '_')}-${slip.period.periodEnd}.pdf`);
  if (target.exists) target.delete();
  pdf.move(target);
  await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', dialogTitle: 'Bagikan slip gaji', UTI: 'com.adobe.pdf' });
}
