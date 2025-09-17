import formidable from 'formidable';
import fs from 'fs';
import path from 'path';

export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end('Method Not Allowed');

  const uploadDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const form = formidable({ uploadDir, keepExtensions: true, maxFileSize: 50 * 1024 * 1024 });

  form.parse(req, (err, fields, files) => {
    if (err) {
      console.error('Upload parse error:', err);
      return res.status(500).json({ error: err.message });
    }
    const file = files.file || files.upload;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    const savedPath = file.filepath || file.path || file.filePath;
    const filename = file.originalFilename || path.basename(savedPath);
    const dest = path.join(uploadDir, filename);

    try {
      fs.renameSync(savedPath, dest);
    } catch (e) {
      fs.copyFileSync(savedPath, dest);
      fs.unlinkSync(savedPath);
    }

    const mimetype = file.mimetype || file.type || 'application/pdf';
    return res.status(200).json({ ok: true, filename, mimetype, path: `/uploads/${filename}` });
  });
}