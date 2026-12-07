import mammoth from 'mammoth';

export interface ParsedDocument {
  fileName: string;
  mimeType: string;
  extractedText?: string;
  inlineBase64?: string;
  isMultimodalBinary: boolean;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export async function parseUploadedFile(file: Express.Multer.File): Promise<ParsedDocument> {
  const ext = file.originalname.split('.').pop()?.toLowerCase() ?? '';
  let mimeType = file.mimetype;

  if (ext === 'csv' && (mimeType === 'application/octet-stream' || mimeType === 'application/vnd.ms-excel')) {
    mimeType = 'text/csv';
  } else if (ext === 'txt' && mimeType === 'application/octet-stream') {
    mimeType = 'text/plain';
  } else if (ext === 'docx') {
    mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  } else if (ext === 'pdf') {
    mimeType = 'application/pdf';
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    const err = new Error('Unsupported file type. Upload PDF, DOCX, TXT, CSV, PNG, JPG, or WEBP.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  if (mimeType === 'text/plain' || mimeType === 'text/csv') {
    const text = file.buffer.toString('utf-8').slice(0, 60000);
    return {
      fileName: file.originalname,
      mimeType,
      extractedText: text,
      isMultimodalBinary: false,
    };
  }

  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = (result.value || '').slice(0, 60000);
    return {
      fileName: file.originalname,
      mimeType,
      extractedText: text,
      isMultimodalBinary: false,
    };
  }

  // PDF or Images -> send safely to Gemini as inlineData
  return {
    fileName: file.originalname,
    mimeType,
    inlineBase64: file.buffer.toString('base64'),
    isMultimodalBinary: true,
  };
}
