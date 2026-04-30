import EmployeeDocument from '../models/employeeDocument.model.js';
import Company from '../models/company.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';
import PDFDocument from 'pdfkit';
import mammoth from 'mammoth';
import { chromium } from 'playwright';

const fetchImageBuffer = async (url) => {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const arr = await response.arrayBuffer();
    return Buffer.from(arr);
  } catch {
    return null;
  }
};

const getDefaultTemplateText = (fallbackTitle) =>
  `${fallbackTitle}\n\nDear {{name}},\n\nWelcome to {{company_name}}.\n\nSincerely,\n{{issued_by}}`;

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const plainTextToHtml = (text = '') => {
  const safe = escapeHtml(String(text || ''));
  return safe
    .split(/\n{2,}/)
    .map((block) => block.replace(/\n/g, '<br/>').trim())
    .filter(Boolean)
    .map((block) => `<p>${block}</p>`)
    .join('\n');
};

const isLikelyTextBuffer = (buffer) => {
  if (!buffer || !buffer.length) return false;
  let controlChars = 0;
  const sampleSize = Math.min(buffer.length, 4096);
  for (let i = 0; i < sampleSize; i += 1) {
    const byte = buffer[i];
    const isWhitespace = byte === 9 || byte === 10 || byte === 13;
    const isPrintableAscii = byte >= 32 && byte <= 126;
    if (!isWhitespace && !isPrintableAscii) controlChars += 1;
  }
  const controlRatio = controlChars / sampleSize;
  return controlRatio < 0.2;
};

const extractTemplateContent = async (templateUrl, fallbackTitle, templateFileName = '') => {
  const defaultText = getDefaultTemplateText(fallbackTitle);
  const defaultHtml = plainTextToHtml(defaultText);

  if (!templateUrl) {
    return { templateText: defaultText, templateHtml: defaultHtml };
  }

  try {
    const response = await fetch(templateUrl);
    if (!response.ok) {
      return { templateText: defaultText, templateHtml: defaultHtml };
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    // First preference: attempt docx conversion regardless of URL/name shape.
    try {
      const htmlResult = await mammoth.convertToHtml({ buffer });
      const templateHtml = String(htmlResult.value || '').trim();
      const textResult = await mammoth.extractRawText({ buffer });
      const templateText = String(textResult.value || '').trim();
      if (templateHtml || templateText) {
        return {
          templateText: templateText || templateHtml.replace(/<[^>]+>/g, ' ').trim(),
          templateHtml: templateHtml || plainTextToHtml(templateText),
        };
      }
    } catch {
      // Continue to text fallback below.
    }

    // Fallback only for actual text-like files (never binary/docx buffers).
    const isDocxByName = String(templateFileName).toLowerCase().endsWith('.docx');
    const isDocxByUrl = String(templateUrl).toLowerCase().includes('.docx');
    const isZipHeader = buffer[0] === 0x50 && buffer[1] === 0x4b;
    if (!isDocxByName && !isDocxByUrl && !isZipHeader && isLikelyTextBuffer(buffer)) {
      const asText = buffer.toString('utf8').trim();
      if (asText && asText.length > 20) {
        return { templateText: asText, templateHtml: plainTextToHtml(asText) };
      }
    }

    // Last fallback
    if (String(templateFileName).toLowerCase().endsWith('.docx')) {
      // Keep docx failures small and readable, avoid binary noise in PDF.
      return { templateText: defaultText, templateHtml: defaultHtml };
    }
    if (isLikelyTextBuffer(buffer)) {
      const asText = buffer.toString('utf8').trim();
      if (asText && asText.length > 20) {
      return { templateText: asText, templateHtml: plainTextToHtml(asText) };
      }
    }
  } catch {
    return { templateText: defaultText, templateHtml: defaultHtml };
  }
  return { templateText: defaultText, templateHtml: defaultHtml };
};

const applyTemplateVariables = (templateText, variables) => {
  const normalizeKey = (key) =>
    String(key || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const map = new Map(
    Object.entries(variables || {}).map(([k, v]) => [normalizeKey(k), String(v ?? '')])
  );

  return templateText.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_match, rawKey) => {
    const value = map.get(normalizeKey(rawKey));
    return value != null ? value : '';
  });
};

const buildMergedTemplate = async ({
  templateUrl,
  templateFileName,
  fallbackTitle,
  employeeName,
  employeeEmail,
  companyName,
  document,
  variables,
}) => {
  const { templateText, templateHtml } = await extractTemplateContent(
    templateUrl,
    fallbackTitle,
    templateFileName
  );
  const mergedText = applyTemplateVariables(templateText, {
    name: employeeName,
    employee_name: employeeName,
    candidate_name: employeeName,
    employee_email: employeeEmail,
    company_name: companyName,
    companyName: companyName,
    companyLogo: '',
    document_title: document.title,
    document_type: document.documentType,
    issue_date: new Date(document.issueDate).toLocaleDateString(),
    issued_by: document.issuedBy,
    authorizedSignature: document.issuedBy,
    yourJobTitle: variables?.yourJobTitle || '',
    Address: variables?.Address || '',
    City: variables?.City || '',
    State: variables?.State || '',
    Zip: variables?.Zip || '',
    workplace_location: variables?.workplace_location || '',
    notes: document.notes || '',
    ...(variables || {}),
  });
  const mergedHtml = applyTemplateVariables(templateHtml, {
    name: employeeName,
    employee_name: employeeName,
    candidate_name: employeeName,
    employee_email: employeeEmail,
    company_name: companyName,
    companyName: companyName,
    companyLogo: '',
    document_title: document.title,
    document_type: document.documentType,
    issue_date: new Date(document.issueDate).toLocaleDateString(),
    issued_by: document.issuedBy,
    authorizedSignature: document.issuedBy,
    yourJobTitle: variables?.yourJobTitle || '',
    Address: variables?.Address || '',
    City: variables?.City || '',
    State: variables?.State || '',
    Zip: variables?.Zip || '',
    workplace_location: variables?.workplace_location || '',
    notes: document.notes || '',
    ...(variables || {}),
  });
  const placeholders = Array.from(
    new Set(
      (templateText.match(/\{\{\s*([^}]+)\s*\}\}/g) || []).map((m) =>
        m.replace(/\{\{|\}\}/g, '').trim()
      )
    )
  );
  return { templateText, mergedText, mergedHtml, placeholders };
};

const resolveCompanyTemplateForSchema = (documentTemplate = {}, schemaId = '') => {
  const schemas = Array.isArray(documentTemplate?.schemas) ? documentTemplate.schemas : [];
  const schema = schemaId ? schemas.find((item) => String(item?.id) === String(schemaId)) : null;
  const templateFileUrl = schema?.templateFileUrl || documentTemplate?.offerTemplateUrl || '';
  const templateFileName = schema?.templateFileName || documentTemplate?.offerTemplateName || '';
  return { schema, templateFileUrl, templateFileName };
};

const renderPdf = async ({
  res,
  filename,
  mode = 'attachment',
  companyName,
  title,
  mergedText,
  mergedHtml = '',
  templateLogoUrl,
  templateSignatureUrl,
  templateStampUrl,
}) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${mode}; filename="${filename}"`);

  // Preferred renderer: HTML->PDF for better template style retention.
  if (mergedHtml) {
    try {
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      const htmlDoc = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: "Times New Roman", serif; color: #111; margin: 28px 32px; font-size: 12pt; line-height: 1.45; }
      .company-logo { max-height: 60px; max-width: 160px; margin-bottom: 8px; }
      .doc-title { margin: 0 0 12px; font-size: 14pt; font-weight: 600; text-align: center; text-decoration: underline; }
      .doc-body p { margin: 0 0 10px; }
      .doc-body table { border-collapse: collapse; width: 100%; }
      .doc-body td, .doc-body th { vertical-align: top; }
      .signatures { margin-top: 26px; display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; }
      .signatures img { object-fit: contain; }
      .sign-block img { max-height: 72px; max-width: 180px; display: block; }
      .stamp-block img { max-height: 120px; max-width: 140px; display: block; }
      .caption { font-size: 9pt; color: #333; margin-top: 4px; }
      .generated { margin-top: 10px; font-size: 9pt; color: #666; text-align: right; }
    </style>
  </head>
  <body>
    ${templateLogoUrl ? `<img class="company-logo" src="${templateLogoUrl}" alt="Company Logo" />` : ''}
    <h1 class="doc-title">${escapeHtml(title || companyName || 'Document')}</h1>
    <div class="doc-body">${mergedHtml}</div>
    <div class="signatures">
      <div class="sign-block">
        ${templateSignatureUrl ? `<img src="${templateSignatureUrl}" alt="Signature" />` : ''}
        <div class="caption">Authorized Signature</div>
      </div>
      <div class="stamp-block">
        ${templateStampUrl ? `<img src="${templateStampUrl}" alt="Stamp" />` : ''}
        <div class="caption">Company Stamp</div>
      </div>
    </div>
    <div class="generated">Generated on ${escapeHtml(new Date().toLocaleString())}</div>
  </body>
</html>`;
      await page.setContent(htmlDoc, { waitUntil: 'networkidle' });
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '16mm', right: '12mm', bottom: '16mm', left: '12mm' },
      });
      await browser.close();
      res.end(pdfBuffer);
      return;
    } catch {
      // If Playwright rendering is unavailable, fallback to PDFKit text renderer below.
    }
  }

  const pdf = new PDFDocument({ size: 'A4', margin: 50 });
  pdf.pipe(res);

  const logoBuffer = await fetchImageBuffer(templateLogoUrl);
  if (logoBuffer) {
    try {
      pdf.image(logoBuffer, 50, 40, { fit: [110, 70], align: 'left' });
    } catch {
      // Ignore invalid image formats and continue generating PDF.
    }
  }

  pdf.fontSize(20).text(companyName, 0, 50, { align: 'center' });
  pdf.moveDown(1);
  pdf.fontSize(16).text(title, { align: 'center', underline: true });
  pdf.moveDown(2);

  const paragraphs = mergedText
    .split(/\n{2,}/)
    .map((line) => line.trim())
    .filter(Boolean);
  pdf.fontSize(12).fillColor('#111');
  paragraphs.forEach((paragraph) => {
    pdf.text(paragraph, { align: 'left', lineGap: 2 });
    pdf.moveDown(0.6);
  });

  const signatureBuffer = await fetchImageBuffer(templateSignatureUrl);
  const stampBuffer = await fetchImageBuffer(templateStampUrl);
  const bottomY = Math.max(pdf.y + 30, 600);

  if (signatureBuffer) {
    try {
      pdf.image(signatureBuffer, 70, bottomY, { fit: [160, 80] });
    } catch {
      // Ignore image render failures.
    }
  }
  if (stampBuffer) {
    try {
      pdf.image(stampBuffer, 360, bottomY, { fit: [120, 120] });
    } catch {
      // Ignore image render failures.
    }
  }

  pdf.moveTo(70, bottomY + 85).lineTo(230, bottomY + 85).strokeColor('#333').stroke();
  pdf.fontSize(10).fillColor('#333').text('Authorized Signature', 70, bottomY + 90);
  pdf.fontSize(10).fillColor('#333').text('Company Stamp', 360, bottomY + 125);

  pdf.moveDown(2);
  pdf.fontSize(10).fillColor('#666').text(`Generated on ${new Date().toLocaleString()}`, {
    align: 'right',
  });

  pdf.end();
};

export const createEmployeeDocument = async (req, res) => {
  try {
    const {
      companyId,
      employeeId,
      documentType,
      title,
      issueDate,
      issuedBy,
      hasSignature = true,
      hasStamp = true,
      schemaId = '',
      variables = {},
      notes = '',
    } = req.body;

    if (!companyId || !employeeId || !documentType || !title || !issueDate || !issuedBy) {
      return res.status(400).json({
        success: false,
        message:
          'companyId, employeeId, documentType, title, issueDate, and issuedBy are required',
      });
    }

    const currentUser = await User.findById(req.user.userId).select('company role');
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Company can only create docs for its own employees.
    if (
      currentUser.role === ROLES.COMPANY &&
      String(currentUser.company || '') !== String(companyId)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const employee = await User.findById(employeeId).select('name email organizationalEmail company role');
    if (!employee || employee.role !== ROLES.EMPLOYEE) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found',
      });
    }

    if (String(employee.company || '') !== String(companyId)) {
      return res.status(400).json({
        success: false,
        message: 'Employee does not belong to this company',
      });
    }

    const company = await Company.findById(companyId).select('documentTemplate');
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    const signatureUrl = company.documentTemplate?.signatureUrl || '';
    const stampUrl = company.documentTemplate?.stampUrl || '';
    const logoUrl = company.documentTemplate?.logoUrl || '';
    const { templateFileUrl, templateFileName } = resolveCompanyTemplateForSchema(
      company.documentTemplate || {},
      schemaId
    );
    if (!signatureUrl || !stampUrl || !templateFileUrl) {
      return res.status(400).json({
        success: false,
        message:
          'Company document template is incomplete. Upload signature, stamp, and Word template before generating documents.',
      });
    }

    const existingActiveDoc = await EmployeeDocument.findOne({
      company: companyId,
      employee: employeeId,
      documentType,
      deletedAt: null,
    }).select('_id title');
    if (existingActiveDoc) {
      return res.status(409).json({
        success: false,
        message:
          'An active document of this type already exists for this employee. Delete it first to create a new one.',
      });
    }

    const document = await EmployeeDocument.create({
      company: companyId,
      employee: employeeId,
      documentType,
      title,
      issueDate: new Date(issueDate),
      issuedBy,
      hasSignature: true,
      hasStamp: true,
      templateLogoUrl: logoUrl,
      templateSignatureUrl: signatureUrl,
      templateStampUrl: stampUrl,
      templateFileUrl,
      templateFileName,
      schemaId,
      variables,
      notes,
      createdBy: req.user.userId,
    });

    const populated = await EmployeeDocument.findById(document._id)
      .populate('employee', 'name email organizationalEmail')
      .populate('company', 'name')
      .populate('createdBy', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Document created successfully',
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error creating employee document',
      error: error.message,
    });
  }
};

export const getCompanyEmployeeDocuments = async (req, res) => {
  try {
    const currentUser = await User.findById(req.user.userId).select('company role');
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const targetCompanyId =
      currentUser.role === ROLES.COMPANY ? currentUser.company : req.query.companyId;

    if (!targetCompanyId) {
      return res.status(400).json({
        success: false,
        message: 'Company ID is required',
      });
    }

    const documents = await EmployeeDocument.find({ company: targetCompanyId, deletedAt: null })
      .populate('employee', 'name email organizationalEmail')
      .populate('company', 'name')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: documents,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error fetching company documents',
      error: error.message,
    });
  }
};

export const getMyEmployeeDocuments = async (req, res) => {
  try {
    const documents = await EmployeeDocument.find({ employee: req.user.userId, deletedAt: null })
      .populate('employee', 'name email organizationalEmail')
      .populate('company', 'name')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: documents,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error fetching employee documents',
      error: error.message,
    });
  }
};

export const downloadEmployeeDocumentPdf = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUser = await User.findById(req.user.userId).select('company role');
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const document = await EmployeeDocument.findOne({ _id: id, deletedAt: null })
      .populate('employee', 'name email organizationalEmail')
      .populate('company', 'name');

    if (!document) {
      return res.status(404).json({
        success: false,
        message: 'Document not found',
      });
    }

    const isOwnerEmployee =
      currentUser.role === ROLES.EMPLOYEE &&
      String(document.employee?._id || document.employee) === String(req.user.userId);
    const isCompanyAdmin =
      currentUser.role === ROLES.COMPANY &&
      String(currentUser.company || '') === String(document.company?._id || document.company);
    const isSuperAdmin = currentUser.role === ROLES.SUPERADMIN;

    if (!isOwnerEmployee && !isCompanyAdmin && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const employeeName = document.employee?.name || 'Employee';
    const employeeEmail =
      document.employee?.organizationalEmail || document.employee?.email || 'N/A';
    const companyName = document.company?.name || 'Company';
    const safeTitle = String(document.title || 'employee-document').replace(/[^\w-]+/g, '_');
    const filename = `${safeTitle}.pdf`;
    const templateLogoUrl = document.templateLogoUrl || '';
    const templateSignatureUrl = document.templateSignatureUrl || '';
    const templateStampUrl = document.templateStampUrl || '';
    const templateFileUrl = document.templateFileUrl || '';
    const { mergedText, mergedHtml } = await buildMergedTemplate({
      templateUrl: templateFileUrl,
      templateFileName: document.templateFileName || '',
      fallbackTitle: document.title,
      employeeName,
      employeeEmail,
      companyName,
      document,
      variables: document.variables || {},
    });
    await renderPdf({
      res,
      filename,
      mode: 'attachment',
      companyName,
      title: document.title,
      mergedText,
      mergedHtml,
      templateLogoUrl,
      templateSignatureUrl,
      templateStampUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error generating document PDF',
      error: error.message,
    });
  }
};

export const previewEmployeeDocumentPdf = async (req, res) => {
  try {
    const {
      companyId,
      employeeId,
      documentType,
      title,
      issueDate,
      issuedBy,
      variables = {},
      schemaId = '',
      notes = '',
    } = req.body;

    if (!companyId || !employeeId || !documentType || !title || !issueDate || !issuedBy) {
      return res.status(400).json({
        success: false,
        message:
          'companyId, employeeId, documentType, title, issueDate, and issuedBy are required',
      });
    }

    const employee = await User.findById(employeeId).select('name email organizationalEmail company role');
    if (!employee || employee.role !== ROLES.EMPLOYEE) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const company = await Company.findById(companyId).select('name documentTemplate');
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }
    const signatureUrl = company.documentTemplate?.signatureUrl || '';
    const stampUrl = company.documentTemplate?.stampUrl || '';
    const logoUrl = company.documentTemplate?.logoUrl || '';
    const { templateFileUrl, templateFileName } = resolveCompanyTemplateForSchema(
      company.documentTemplate || {},
      schemaId
    );
    if (!signatureUrl || !stampUrl || !templateFileUrl) {
      return res.status(400).json({
        success: false,
        message:
          'Company document template is incomplete. Upload signature, stamp, and Word template before preview.',
      });
    }

    const employeeName = employee.name || 'Employee';
    const employeeEmail = employee.organizationalEmail || employee.email || 'N/A';
    const companyName = company.name || 'Company';
    const fakeDoc = { title, documentType, issueDate, issuedBy, notes };
    const { mergedText, mergedHtml } = await buildMergedTemplate({
      templateUrl: templateFileUrl,
      templateFileName,
      fallbackTitle: title,
      employeeName,
      employeeEmail,
      companyName,
      document: fakeDoc,
      variables,
    });

    const safeTitle = String(title || 'preview-document').replace(/[^\w-]+/g, '_');
    const filename = `${safeTitle}.pdf`;
    await renderPdf({
      res,
      filename,
      mode: 'inline',
      companyName,
      title,
      mergedText,
      mergedHtml,
      templateLogoUrl: logoUrl,
      templateSignatureUrl: signatureUrl,
      templateStampUrl: stampUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error generating preview PDF',
      error: error.message,
    });
  }
};

export const previewEmployeeDocument = async (req, res) => {
  try {
    const {
      companyId,
      employeeId,
      documentType,
      title,
      issueDate,
      issuedBy,
      variables = {},
      schemaId = '',
      notes = '',
    } = req.body;

    if (!companyId || !employeeId || !documentType || !title || !issueDate || !issuedBy) {
      return res.status(400).json({
        success: false,
        message:
          'companyId, employeeId, documentType, title, issueDate, and issuedBy are required',
      });
    }

    const employee = await User.findById(employeeId).select('name email organizationalEmail company role');
    if (!employee || employee.role !== ROLES.EMPLOYEE) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const company = await Company.findById(companyId).select('name documentTemplate');
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }
    const signatureUrl = company.documentTemplate?.signatureUrl || '';
    const stampUrl = company.documentTemplate?.stampUrl || '';
    const { templateFileUrl, templateFileName } = resolveCompanyTemplateForSchema(
      company.documentTemplate || {},
      schemaId
    );
    if (!signatureUrl || !stampUrl || !templateFileUrl) {
      return res.status(400).json({
        success: false,
        message:
          'Company document template is incomplete. Upload signature, stamp, and Word template before preview.',
      });
    }

    const employeeName = employee.name || 'Employee';
    const employeeEmail = employee.organizationalEmail || employee.email || 'N/A';
    const companyName = company.name || 'Company';
    const fakeDoc = { title, documentType, issueDate, issuedBy, notes };
    const { mergedText, placeholders } = await buildMergedTemplate({
      templateUrl: templateFileUrl,
      templateFileName,
      fallbackTitle: title,
      employeeName,
      employeeEmail,
      companyName,
      document: fakeDoc,
      variables,
    });

    return res.json({
      success: true,
      data: {
        mergedText,
        placeholders,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error generating preview',
      error: error.message,
    });
  }
};

export const deleteEmployeeDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUser = await User.findById(req.user.userId).select('company role');
    if (!currentUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const document = await EmployeeDocument.findOne({ _id: id, deletedAt: null });
    if (!document) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    const isCompanyAdmin =
      currentUser.role === ROLES.COMPANY &&
      String(currentUser.company || '') === String(document.company || '');
    const isSuperAdmin = currentUser.role === ROLES.SUPERADMIN;

    if (!isCompanyAdmin && !isSuperAdmin) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    document.deletedAt = new Date();
    document.deletedBy = req.user.userId;
    await document.save();

    return res.json({
      success: true,
      message: 'Document deleted successfully',
      data: { _id: document._id },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error deleting document',
      error: error.message,
    });
  }
};
