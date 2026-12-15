import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const seed = await readFile(new URL('../db/seed.sql', import.meta.url), 'utf8');

/** Minimal valid one-page PDF that shows a line of text. */
function demoPdf(text) {
  const t = text.replace(/[()\\]/g, '');
  const stream = `BT /F1 18 Tf 72 720 Td (${t}) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

try {
  await pool.query(schema);
  await pool.query(seed);
  // Seed rows only hold file metadata: write a placeholder for every stored file so demo downloads work.
  const { rows } = await pool.query(
    `SELECT stored_name, original_name FROM lms_course_materials WHERE type = 'FILE'
     UNION ALL SELECT stored_name, original_name FROM lms_submissions`);
  await mkdir(config.uploadDir, { recursive: true });
  for (const r of rows) {
    await writeFile(path.join(config.uploadDir, path.basename(r.stored_name)), demoPdf(`Kronos demo file: ${r.original_name}`));
  }
  console.log(`Database reset complete. ${rows.length} placeholder files in ${config.uploadDir}.`);
} finally {
  await pool.end();
}
