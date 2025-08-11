# PDF Control Number Processor

A desktop application built with Electron, Vite, and React that processes PDF documents to extract control numbers using OCR, and automatically splits and renames PDFs based on those control numbers.

## Features

- **Multi-PDF Processing**: Handle multiple PDF files simultaneously
- **Automatic Orientation Correction**: Corrects image orientation using EXIF data and visual analysis
- **OCR Text Extraction**: Uses Tesseract.js for accurate text recognition
- **Control Number Detection**: Intelligent pattern matching to find control numbers
- **PDF Splitting**: Automatically splits multi-page PDFs based on control numbers
- **Smart Renaming**: Renames output files using extracted control numbers
- **Progress Tracking**: Real-time progress updates during processing
- **User-Friendly Interface**: Clean, intuitive React-based UI with Vite for fast development

## Control Number Patterns

The application can detect control numbers in various formats:
- `Control Number: 995760730030`
- `Control No.: 995760730031`
- `Controll Number: 995760730032` (handles typos)
- 12-15 digit numbers as fallback

## Installation

### Prerequisites

- Node.js (version 16 or higher)
- npm or yarn

### Setup

1. Clone or download the project files
2. Install dependencies:
   ```bash
   npm install
   ```

3. Install additional system dependencies (if needed):
   
   **On Ubuntu/Debian:**
   ```bash
   sudo apt-get install tesseract-ocr
   sudo apt-get install libtesseract-dev
   ```
   
   **On macOS:**
   ```bash
   brew install tesseract
   ```
   
   **On Windows:**
   Download and install Tesseract from the official repository

## Usage

### Development Mode

```bash
# Start Vite development server only
npm run dev

# Start both Vite and Electron together
npm run electron
```

### Building for Production

```bash
npm run build:electron
```

This creates a distributable version of the app in the `dist/` folder.

### Other Commands

```bash
npm run build        # Build React app only
npm run preview      # Preview built React app
npm run lint         # Run ESLint
```

## Tech Stack

- **Frontend**: React 18 with JSX
- **Build Tool**: Vite (fast HMR and building)
- **Desktop Framework**: Electron
- **OCR**: Tesseract.js
- **PDF Processing**: pdf-lib, pdf2pic
- **Image Processing**: Sharp
- **Styling**: CSS3 with modern features

## How It Works

1. **File Selection**: Choose one or more PDF files to process
2. **Processing Phase**:
   - Converts each PDF page to high-resolution images (300 DPI)
   - Corrects image orientation automatically
   - Performs OCR text extraction using Tesseract.js
   - Searches for control number patterns in extracted text
3. **Review Results**: View extracted control numbers and text previews
4. **Output Selection**: Choose where to save the processed files
5. **Splitting & Saving**: Creates separate PDF files for each unique control number

## File Structure

```
pdf-control-number-processor/
├── package.json                 # Dependencies and scripts
├── vite.config.js              # Vite configuration
├── index.html                  # Root HTML template
├── index.css                   # Global styles
├── .eslintrc.cjs              # ESLint configuration
├── .env.development           # Development environment
├── .gitignore                 # Git ignore rules
├── README.md                  # Documentation
├── public/
│   └── vite.svg               # Vite logo
└── src/
    ├── main.jsx               # React entry point
    ├── App.jsx                # Main React component
    ├── App.css                # Component styles
    └── electron/
        ├── main.js            # Electron main process
        └── preload.js         # Secure IPC bridge
```

## Key Dependencies

- **Electron**: Desktop application framework with secure preload script
- **React**: User interface library with JSX
- **Vite**: Next generation frontend tooling
- **pdf-lib**: PDF manipulation and creation
- **pdf2pic**: PDF to image conversion
- **tesseract.js**: OCR text recognition
- **sharp**: Image processing and orientation correction
- **fs-extra**: Enhanced file system operations

## Security Features

- **Context Isolation**: Enabled for security
- **Preload Script**: Secure IPC communication
- **Channel Whitelisting**: Only allowed IPC channels are exposed
- **No Node Integration**: Renderer process doesn't have direct Node.js access

## Output

The application creates separate PDF files for each control number found:
- `995760730030.pdf` - Contains all pages with control number 995760730030
- `995760730031.pdf` - Contains all pages with control number 995760730031
- `original_filename_unknown_pages_1_3.pdf` - Contains pages where no control number was found

## Error Handling

- Graceful handling of corrupted or unreadable PDF files
- OCR errors are logged and processing continues with remaining pages
- Clear error messages for common issues
- Automatic cleanup of temporary files

## Performance Considerations

- High-resolution image conversion (300 DPI) for better OCR accuracy
- Automatic cleanup of temporary files to save disk space
- Progress tracking for long-running operations
- Memory-efficient processing of large PDF files
- Fast development with Vite HMR

## Troubleshooting

### Common Issues

1. **OCR not working**: Ensure Tesseract is properly installed on your system
2. **Out of memory errors**: Try processing fewer files at once
3. **Slow processing**: Large PDFs with many pages will take longer to process
4. **Development server issues**: Make sure port 5173 is available

### Support

For issues or questions, please check:
- Ensure all dependencies are properly installed
- Verify PDF files are not corrupted or password-protected
- Check system requirements (sufficient RAM and disk space)
- Ensure Tesseract OCR is installed system-wide

## Contributing

Feel free to contribute by:
- Reporting bugs
- Suggesting new features
- Improving OCR accuracy
- Adding support for additional control number patterns
- Optimizing performance

## License

This project is provided as-is for educational and business use.