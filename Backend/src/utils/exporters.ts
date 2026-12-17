import PDFDocument from 'pdfkit';
import { formatLocal } from './time';

export interface ProofRow {
  scan_id: string;
  room_id: string;
  room_name: string;
  room_floor: number;
  staff_id: string;
  staff_name: string;
  scanned_at: string;
  synced_at: string;
  checklist: { item: string; done: boolean }[] | null;
  has_photo: boolean;
  audit_hash: string | null;
}

export interface ChainInfo {
  valid: boolean;
  checked: number;
  head_hash: string;
}

const checklistSummary = (c: ProofRow['checklist']): string =>
  c && c.length ? `${c.filter((i) => i.done).length}/${c.length}` : '-';

/** Neutralise spreadsheet formula injection and quote CSV fields. */
function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildProofCsv(rows: ProofRow[], tz: string): string {
  const header = [
    'scan_id',
    'room',
    'floor',
    'staff',
    'scanned_at_utc',
    `scanned_at_local_${tz}`,
    'synced_at_utc',
    'checklist_done',
    'photo',
    'audit_hash',
  ];
  const lines = rows.map((r) =>
    [
      r.scan_id,
      r.room_name,
      r.room_floor,
      r.staff_name,
      new Date(r.scanned_at).toISOString(),
      formatLocal(new Date(r.scanned_at), tz),
      new Date(r.synced_at).toISOString(),
      checklistSummary(r.checklist),
      r.has_photo ? 'yes' : 'no',
      r.audit_hash ?? '',
    ]
      .map(csvCell)
      .join(','),
  );
  return `\uFEFF${[header.map(csvCell).join(','), ...lines].join('\r\n')}\r\n`;
}

/** pdfkit's built-in fonts only cover Latin-1: replace anything else so the text stays readable. */
const latin1 = (s: string): string => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?');

export function buildProofPdf(opts: {
  tz: string;
  periodLabel: string;
  roomLabel: string;
  chain: ChainInfo;
  rows: ProofRow[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: 'Cleaning Proof Report' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const cols = [
      { title: 'Scanned at', width: 92 },
      { title: 'Room', width: 120 },
      { title: 'Staff', width: 100 },
      { title: 'Checklist', width: 52 },
      { title: 'Photo', width: 36 },
      { title: 'Audit hash', width: 115 },
    ];
    const left = doc.page.margins.left;
    const bottom = doc.page.height - doc.page.margins.bottom - 20;

    doc.font('Helvetica-Bold').fontSize(18).text('Cleaning Proof Report', left, 40);
    doc.font('Helvetica').fontSize(10).fillColor('#444444');
    doc.text(`Period: ${latin1(opts.periodLabel)}`);
    doc.text(`Room: ${latin1(opts.roomLabel)}`);
    doc.text(`Timezone: ${opts.tz}   |   Generated: ${formatLocal(new Date(), opts.tz)}   |   Records: ${opts.rows.length}`);
    doc.text(
      `Audit chain: ${opts.chain.valid ? 'VALID' : 'BROKEN'} (${opts.chain.checked} entries verified)`,
    );
    doc.fontSize(8).text(`Chain head: ${opts.chain.head_hash}`);
    doc.fillColor('#000000');

    let y = doc.y + 14;
    const drawHeader = () => {
      doc.font('Helvetica-Bold').fontSize(9);
      doc.rect(left, y - 3, 515, 16).fill('#E8EEF4').fillColor('#000000');
      let x = left + 4;
      for (const c of cols) {
        doc.text(c.title, x, y, { width: c.width - 6, lineBreak: false });
        x += c.width;
      }
      y += 18;
      doc.font('Helvetica').fontSize(8);
    };
    drawHeader();

    for (const r of opts.rows) {
      if (y > bottom) {
        doc.addPage();
        y = doc.page.margins.top;
        drawHeader();
      }
      const cells = [
        formatLocal(new Date(r.scanned_at), opts.tz),
        `${r.room_name} (F${r.room_floor})`,
        r.staff_name,
        checklistSummary(r.checklist),
        r.has_photo ? 'yes' : 'no',
        r.audit_hash ? r.audit_hash.slice(0, 20) : '-',
      ];
      let x = left + 4;
      cells.forEach((text, i) => {
        doc.text(latin1(text), x, y, { width: cols[i].width - 6, ellipsis: true, lineBreak: false });
        x += cols[i].width;
      });
      y += 15;
    }

    if (opts.rows.length === 0) doc.text('No cleanings were recorded for this selection.', left + 4, y);
    doc.end();
  });
}
