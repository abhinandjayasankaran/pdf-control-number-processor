const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const { PDFDocument } = require('pdf-lib');
const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  // Check if we're in development
  const isDev = !app.isPackaged || process.env.NODE_ENV === 'development';
  
  if (isDev) {
    // Try to load from dev server
    mainWindow.loadURL('http://localhost:5173').catch((err) => {
      console.error('Failed to load dev server, trying production build:', err);
      // Fallback to production build if dev server is not running
      mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
    });
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Remove existing handlers to prevent duplicate registration errors
try {
  ipcMain.removeHandler('select-pdf-files');
  ipcMain.removeHandler('select-output-directory');
  ipcMain.removeHandler('process-pdfs');
  ipcMain.removeHandler('split-and-save');
} catch (error) {
  // Handlers don't exist yet, ignore
}

// IPC Handlers
ipcMain.handle('select-pdf-files', async () => {
  console.log('select-pdf-files handler called');
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] }
      ]
    });
    
    console.log('Dialog result:', result);
    console.log('Selected files:', result.filePaths);
    return result.filePaths;
  } catch (error) {
    console.error('Error in select-pdf-files:', error);
    return [];
  }
});

ipcMain.handle('select-output-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  return result.filePaths[0];
});

// Get the path to bundled binaries
function getBinaryPath() {
  if (app.isPackaged) {
    // In production, binaries are in resources
    return path.join(process.resourcesPath, 'bin');
  } else {
    // In development, use system binaries or local bin folder
    return path.join(__dirname, '..', '..', 'bin');
  }
}

// Get the appropriate poppler binary path
function getPopplerBinary() {
  const binPath = getBinaryPath();
  const platform = process.platform;
  
  if (app.isPackaged) {
    // Use bundled binaries in production
    if (platform === 'win32') {
      return path.join(binPath, 'win', 'pdftoppm.exe');
    } else if (platform === 'darwin') {
      return path.join(binPath, 'mac', 'pdftoppm');
    } else {
      return path.join(binPath, 'linux', 'pdftoppm');
    }
  } else {
    // In development, use system binary
    return 'pdftoppm';
  }
}

// Convert PDF page to image using poppler's pdftoppm
async function pdfPageToImage(pdfPath, pageNumber, outputPath) {
  try {
    const popplerBinary = getPopplerBinary();
    const outputDir = path.dirname(outputPath);
    const baseName = path.basename(outputPath, '.png');
    
    await fs.ensureDir(outputDir);
    
    // pdftoppm command optimized for OCR
    const command = `"${popplerBinary}" -png -r 300 -f ${pageNumber} -l ${pageNumber} "${pdfPath}" "${path.join(outputDir, baseName)}"`;
    
    console.log('Executing pdftoppm:', command);
    
    await execAsync(command);
    
    // Find the generated file (pdftoppm naming can vary)
    const possibleFiles = [
      path.join(outputDir, `${baseName}-${pageNumber.toString().padStart(6, '0')}.png`),
      path.join(outputDir, `${baseName}-${pageNumber}.png`),
      path.join(outputDir, `${baseName}-1.png`)
    ];
    
    for (const possibleFile of possibleFiles) {
      if (await fs.pathExists(possibleFile)) {
        await fs.move(possibleFile, outputPath);
        console.log('✅ PDF page converted successfully');
        return outputPath;
      }
    }
    
    throw new Error(`Poppler generated file not found. Checked: ${possibleFiles.join(', ')}`);
    
  } catch (error) {
    console.error('❌ Poppler conversion failed:', error);
    
    // Create informative error image
    const { createCanvas } = require('canvas');
    const canvas = createCanvas(1200, 1600);
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = 'red';
    ctx.font = 'bold 32px Arial';
    ctx.fillText('PDF Conversion Failed', 50, 80);
    
    ctx.fillStyle = 'black';
    ctx.font = '20px Arial';
    ctx.fillText(`Page ${pageNumber}: ${path.basename(pdfPath)}`, 50, 140);
    
    ctx.font = '18px Arial';
    ctx.fillText('Poppler (pdftoppm) is required but not available.', 50, 200);
    
    ctx.fillText('To fix this, install Poppler:', 50, 270);
    ctx.font = 'bold 18px Arial';
    ctx.fillText('macOS:', 50, 320);
    ctx.font = '16px Arial';
    ctx.fillText('brew install poppler', 120, 320);
    
    ctx.font = 'bold 18px Arial';
    ctx.fillText('Linux:', 50, 360);
    ctx.font = '16px Arial';
    ctx.fillText('sudo apt install poppler-utils', 120, 360);
    
    ctx.font = 'bold 18px Arial';
    ctx.fillText('Windows:', 50, 400);
    ctx.font = '16px Arial';
    ctx.fillText('choco install poppler', 120, 400);
    
    // Error details
    ctx.font = '14px Arial';
    ctx.fillStyle = 'gray';
    ctx.fillText('Error details:', 50, 480);
    const errorLines = error.message.match(/.{1,80}/g) || [error.message];
    errorLines.slice(0, 8).forEach((line, index) => {
      ctx.fillText(line, 50, 510 + (index * 20));
    });
    
    const buffer = canvas.toBuffer('image/png');
    await fs.writeFile(outputPath, buffer);
    
    return outputPath;
  }
}

// Correct image orientation using EXIF data and visual analysis
async function correctImageOrientation(imagePath) {
  try {
    const image = sharp(imagePath);
    
    // Auto-rotate based on EXIF orientation
    const correctedImage = await image
      .rotate() // Auto-rotate based on EXIF
      .png()
      .toBuffer();
    
    // Save corrected image
    const correctedPath = imagePath.replace('.png', '_corrected.png');
    await fs.writeFile(correctedPath, correctedImage);
    
    return correctedPath;
  } catch (error) {
    console.error('Error correcting orientation:', error);
    return imagePath; // Return original if correction fails
  }
}

// Extract text using OCR
async function extractTextFromImage(imagePath) {
  try {
    const { data: { text } } = await Tesseract.recognize(imagePath, 'eng', {
      logger: m => console.log(m)
    });
    return text;
  } catch (error) {
    console.error('OCR Error:', error);
    return '';
  }
}

// Find control number in text
function findControlNumber(text) {
  // Look for patterns like "Control Number : 995760730030"
  const patterns = [
    /Control\s*Number\s*:?\s*(\d+)/i,
    /Control\s*No\.?\s*:?\s*(\d+)/i,
    /Controll\s*Number\s*:?\s*(\d+)/i, // Handle typos
    /(\d{12,15})/g // Fallback: look for 12-15 digit numbers
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  
  return null;
}

// Process single PDF file
async function processPdfFile(filePath, outputDir, onProgress) {
  try {
    const fileName = path.basename(filePath, '.pdf');
    const tempDir = path.join(__dirname, 'temp', fileName);
    await fs.ensureDir(tempDir);
    
    onProgress(`Loading PDF: ${fileName}...`);
    
    // Get PDF page count using pdf-lib (lighter than PDF.js for this)
    const pdfBuffer = await fs.readFile(filePath);
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pageCount = pdfDoc.getPageCount();
    
    const results = [];
    
    for (let i = 1; i <= pageCount; i++) {
      try {
        onProgress(`Processing page ${i} of ${pageCount} in ${fileName}...`);
        
        // Convert PDF page to image using PDF.js
        const imagePath = path.join(tempDir, `page.${i}.png`);
        await pdfPageToImage(filePath, i, imagePath);
        
        // Correct orientation
        const correctedImagePath = await correctImageOrientation(imagePath);
        
        // Extract text using OCR
        const extractedText = await extractTextFromImage(correctedImagePath);
        
        // Find control number
        const controlNumber = findControlNumber(extractedText);
        
        results.push({
          pageNumber: i,
          controlNumber,
          extractedText: extractedText.substring(0, 500), // First 500 chars for preview
          imagePath: correctedImagePath
        });
        
        // Clean up temporary image files
        try {
          await fs.unlink(imagePath);
          if (imagePath !== correctedImagePath) {
            await fs.unlink(correctedImagePath);
          }
        } catch (cleanupError) {
          console.warn('Cleanup error:', cleanupError);
        }
        
      } catch (pageError) {
        console.error(`Error processing page ${i}:`, pageError);
        results.push({
          pageNumber: i,
          controlNumber: null,
          extractedText: '',
          error: pageError.message
        });
      }
    }
    
    // Clean up temp directory
    await fs.remove(tempDir);
    
    return {
      fileName,
      filePath,
      results,
      pageCount
    };
    
  } catch (error) {
    console.error('Error processing PDF:', error);
    throw error;
  }
}

// Split and save PDFs based on control numbers
async function splitAndSavePdfs(fileResults, outputDir, onProgress) {
  try {
    for (const fileResult of fileResults) {
      const { filePath, results, fileName } = fileResult;
      
      onProgress(`Splitting ${fileName}...`);
      
      const pdfBuffer = await fs.readFile(filePath);
      const sourcePdf = await PDFDocument.load(pdfBuffer);
      
      // Group pages by control number
      const pageGroups = {};
      
      results.forEach((result, index) => {
        const controlNumber = result.controlNumber || 'unknown';
        if (!pageGroups[controlNumber]) {
          pageGroups[controlNumber] = [];
        }
        pageGroups[controlNumber].push(index);
      });
      
      // Create separate PDFs for each control number
      for (const [controlNumber, pageIndices] of Object.entries(pageGroups)) {
        try {
          const newPdf = await PDFDocument.create();
          
          for (const pageIndex of pageIndices) {
            const [copiedPage] = await newPdf.copyPages(sourcePdf, [pageIndex]);
            newPdf.addPage(copiedPage);
          }
          
          const pdfBytes = await newPdf.save();
          
          // Generate filename
          const outputFileName = controlNumber === 'unknown' 
            ? `${fileName}_unknown_pages_${pageIndices.join('_')}.pdf`
            : `${controlNumber}.pdf`;
          
          const outputPath = path.join(outputDir, outputFileName);
          await fs.writeFile(outputPath, pdfBytes);
          
          onProgress(`Saved: ${outputFileName}`);
          
        } catch (error) {
          console.error(`Error creating PDF for control number ${controlNumber}:`, error);
        }
      }
    }
  } catch (error) {
    console.error('Error splitting PDFs:', error);
    throw error;
  }
}

ipcMain.handle('process-pdfs', async (event, filePaths) => {
  const results = [];
  
  for (let i = 0; i < filePaths.length; i++) {
    try {
      const filePath = filePaths[i];
      
      const result = await processPdfFile(filePath, null, (progress) => {
        event.sender.send('processing-progress', {
          fileIndex: i,
          totalFiles: filePaths.length,
          message: progress
        });
      });
      
      results.push(result);
      
    } catch (error) {
      console.error('Error processing file:', error);
      results.push({
        fileName: path.basename(filePaths[i]),
        filePath: filePaths[i],
        error: error.message,
        results: []
      });
    }
  }
  
  return results;
});

ipcMain.handle('split-and-save', async (event, { fileResults, outputDir }) => {
  try {
    await splitAndSavePdfs(fileResults, outputDir, (progress) => {
      event.sender.send('splitting-progress', progress);
    });
    return { success: true };
  } catch (error) {
    console.error('Error in split-and-save:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-output-folder', async (event, folderPath) => {
  try {
    const { shell } = require('electron');
    await shell.openPath(folderPath);
    return { success: true };
  } catch (error) {
    console.error('Error opening folder:', error);
    return { success: false, error: error.message };
  }
});